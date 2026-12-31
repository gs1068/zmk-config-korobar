#define DT_DRV_COMPAT korobar_status_led

#include <zephyr/device.h>
#include <zephyr/drivers/gpio.h>
#include <zephyr/drivers/led.h>
#include <zephyr/kernel.h>
#include <zephyr/sys/atomic.h>

#include <zmk/battery.h>
#include <zmk/event_manager.h>
#include <zmk/events/activity_state_changed.h>
#include <zmk/events/layer_state_changed.h>
#include <zmk/keymap.h>
#if IS_ENABLED(CONFIG_ZMK_BLE)
#include <zmk/events/ble_active_profile_changed.h>
#endif

#include <dt-bindings/korobar/led.h>
#include <dt-bindings/korobar/settings.h>

#include "korobar.h"

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) == 1, "korobar,status-led は 1 個だけ");

#define NODE DT_INST(0, DT_DRV_COMPAT)
#define HAS_CHARGING DT_NODE_HAS_PROP(NODE, charging_gpios)

#define COUNT_LEAD_MS 300 /* 点けたままと見分ける */
#define COUNT_ON_MS 150
#define COUNT_OFF_MS 250
#define COUNT_TAIL_MS 600
#define SLOW_MS 500
#define PULSE_ON_MS 100
#define PULSE_OFF_MS 1900
#define LOW_EVERY_MS 10000

static const struct device *const leds = DEVICE_DT_GET(DT_PHANDLE(NODE, leds));
#if HAS_CHARGING
static const struct gpio_dt_spec charging_pin = GPIO_DT_SPEC_GET(NODE, charging_gpios);
#endif

static atomic_t drag_locked;
static atomic_t awake = ATOMIC_INIT(1);
static atomic_t charging;
static atomic_t pending_count;
static atomic_t stopped;

/* step と kick だけが触る（どちらもシステムの作業列なので重ならない） */
static uint8_t count_left;
static bool count_lit;
static bool base_lit;

static void light(bool on) {
    if (atomic_get(&stopped)) {
        on = false;
    }
    if (on) {
        led_on(leds, 0);
    } else {
        led_off(leds, 0);
    }
}

static bool layer_on(int layer) {
    return layer >= 0 && zmk_keymap_layer_active((zmk_keymap_layer_id_t)layer);
}

static int state_style(void) {
    switch (korobar_setting_get(KOROBAR_SET_LED)) {
    case KOROBAR_LED_STATE_OFF:
        return KOROBAR_LED_STYLE_OFF;
    case KOROBAR_LED_STATE_ON:
        return KOROBAR_LED_STYLE_ON;
    default:
        return KOROBAR_LED_STYLE_PULSE;
    }
}

static int base_style(void) {
    if (atomic_get(&awake)) {
        if (atomic_get(&drag_locked)) {
            return state_style();
        }
        if (layer_on(DT_PROP(NODE, settings_layer))) {
            return DT_PROP(NODE, settings_style);
        }
        if (layer_on(DT_PROP(NODE, scroll_layer)) || layer_on(DT_PROP(NODE, precision_layer))) {
            return state_style();
        }
    }
    if (atomic_get(&charging)) {
        return DT_PROP(NODE, charging_style);
    }
    return KOROBAR_LED_STYLE_OFF;
}

static void step(struct k_work *work);
static K_WORK_DELAYABLE_DEFINE(step_work, step);

static void step(struct k_work *work) {
    if (count_left > 0) {
        count_lit = !count_lit;
        light(count_lit);
        if (count_lit) {
            k_work_reschedule(&step_work, K_MSEC(COUNT_ON_MS));
        } else {
            count_left--;
            k_work_reschedule(&step_work, K_MSEC(count_left > 0 ? COUNT_OFF_MS : COUNT_TAIL_MS));
        }
        return;
    }
    switch (base_style()) {
    case KOROBAR_LED_STYLE_ON:
        light(true);
        break;
    case KOROBAR_LED_STYLE_SLOW:
        base_lit = !base_lit;
        light(base_lit);
        k_work_reschedule(&step_work, K_MSEC(SLOW_MS));
        break;
    case KOROBAR_LED_STYLE_PULSE:
        base_lit = !base_lit;
        light(base_lit);
        k_work_reschedule(&step_work, K_MSEC(base_lit ? PULSE_ON_MS : PULSE_OFF_MS));
        break;
    default:
        light(false);
        break;
    }
}

static void kick(struct k_work *work) {
    const atomic_val_t n = atomic_set(&pending_count, 0);
    if (n > 0) {
        count_left = (uint8_t)n;
        count_lit = false;
        light(false);
        k_work_reschedule(&step_work, K_MSEC(COUNT_LEAD_MS));
        return;
    }
    if (count_left == 0) {
        /* 点滅の型は点けるところから始める */
        base_lit = false;
        k_work_reschedule(&step_work, K_NO_WAIT);
    }
}
static K_WORK_DEFINE(kick_work, kick);

void korobar_led_count(uint8_t n) {
    if (n == 0) {
        return;
    }
    atomic_set(&pending_count, n);
    k_work_submit(&kick_work);
}

void korobar_led_refresh(void) { k_work_submit(&kick_work); }

void korobar_led_drag_lock(bool on) {
    atomic_set(&drag_locked, on);
    k_work_submit(&kick_work);
}

/* System OFF でもピンの出力は残るので、寝る前に消す */
void korobar_led_off(void) {
    atomic_set(&stopped, 1);
    k_work_cancel_delayable(&step_work);
    led_off(leds, 0);
}

void korobar_led_resume(void) {
    atomic_set(&stopped, 0);
    k_work_submit(&kick_work);
}

#if HAS_CHARGING
static void charging_poll(struct k_work *work);
static K_WORK_DELAYABLE_DEFINE(charging_work, charging_poll);

static void charging_poll(struct k_work *work) {
    const int v = gpio_pin_get_dt(&charging_pin);
    if (v >= 0 && atomic_set(&charging, v > 0) != (v > 0)) {
        k_work_submit(&kick_work);
    }
    k_work_schedule(&charging_work, K_MSEC(DT_PROP(NODE, charging_poll_ms)));
}
#endif

static void low_check(struct k_work *work);
static K_WORK_DELAYABLE_DEFINE(low_work, low_check);

static void low_check(struct k_work *work) {
    const int pct = DT_PROP(NODE, low_battery_pct);
    if (atomic_get(&awake) && !atomic_get(&charging) && zmk_battery_state_of_charge() < pct) {
        korobar_led_count(1);
    }
    k_work_schedule(&low_work, K_MSEC(LOW_EVERY_MS));
}

static int on_event(const zmk_event_t *eh) {
    const struct zmk_activity_state_changed *act = as_zmk_activity_state_changed(eh);
    if (act != NULL) {
        atomic_set(&awake, act->state == ZMK_ACTIVITY_ACTIVE);
    }
#if IS_ENABLED(CONFIG_ZMK_BLE) && DT_PROP(NODE, count_profile)
    const struct zmk_ble_active_profile_changed *prof = as_zmk_ble_active_profile_changed(eh);
    if (prof != NULL) {
        /* ZMK はいまの接続先がつながる・切れるときにも出す */
        static int shown = -1;
        const int last = shown;
        shown = (int)prof->index;
        if (last >= 0 && last != shown) {
            korobar_led_count(prof->index + 1);
        }
        return ZMK_EV_EVENT_BUBBLE;
    }
#endif
    k_work_submit(&kick_work);
    return ZMK_EV_EVENT_BUBBLE;
}

ZMK_LISTENER(korobar_status_led, on_event);
ZMK_SUBSCRIPTION(korobar_status_led, zmk_activity_state_changed);
ZMK_SUBSCRIPTION(korobar_status_led, zmk_layer_state_changed);
#if IS_ENABLED(CONFIG_ZMK_BLE) && DT_PROP(NODE, count_profile)
ZMK_SUBSCRIPTION(korobar_status_led, zmk_ble_active_profile_changed);
#endif

void korobar_led_orient(uint8_t orient) {
    if (DT_PROP(NODE, count_orient)) {
        korobar_led_count(orient + 1);
    }
}

static int status_led_init(void) {
    if (!device_is_ready(leds)) {
        return -ENODEV;
    }
    led_off(leds, 0);
#if HAS_CHARGING
    if (gpio_is_ready_dt(&charging_pin) && gpio_pin_configure_dt(&charging_pin, GPIO_INPUT) == 0) {
        k_work_schedule(&charging_work, K_NO_WAIT);
    }
#endif
    if (DT_PROP(NODE, low_battery_pct) > 0) {
        k_work_schedule(&low_work, K_MSEC(LOW_EVERY_MS));
    }
    return 0;
}

SYS_INIT(status_led_init, APPLICATION, CONFIG_APPLICATION_INIT_PRIORITY);
