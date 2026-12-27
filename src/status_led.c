/*
 * 状態の LED（dts/bindings/korobar,status-led.yaml）。
 *
 *   ドラッグロック 橙 ＞ 設定 紫 ＞ 玉スクロール 青 ＞ 精密 緑 ＞ 消す
 *   電池が LOW_PCT % を切ったら、LOW_EVERY_MS ごとに赤を LOW_BLINK_MS 点ける
 *   入力が止まって ZMK が休む（idle）と消し、動くと戻す
 *
 * 連携の周辺はレイヤーを持たない（キーマップは中央）ので、電池の点滅だけ。
 * 色の混ぜ方と明るさは LED と抵抗が決まってから実機で詰める（未確認）。
 */
#define DT_DRV_COMPAT korobar_status_led

#include <zephyr/device.h>
#include <zephyr/drivers/led.h>
#include <zephyr/kernel.h>

#include <zmk/battery.h>
#include <zmk/event_manager.h>
#include <zmk/events/activity_state_changed.h>
#if IS_ENABLED(CONFIG_ZMK_SPLIT_ROLE_CENTRAL) || !IS_ENABLED(CONFIG_ZMK_SPLIT)
#include <zmk/events/layer_state_changed.h>
#include <zmk/keymap.h>
#define HAS_LAYERS 1
#else
#define HAS_LAYERS 0
#endif

#include "korobar.h"

#define NODE DT_INST(0, DT_DRV_COMPAT)

#define LOW_PCT 10
#define LOW_EVERY_MS 10000
#define LOW_BLINK_MS 150

static const struct device *const leds = DEVICE_DT_GET(DT_PHANDLE(NODE, leds));

struct color {
    uint8_t r, g, b; /* 0〜100 */
};

static const struct color OFF = {0, 0, 0};
static const struct color RED = {100, 0, 0};
static const struct color ORANGE = {100, 25, 0};

static bool drag_locked;
static bool awake = true;
static bool blinking;

static void paint(struct color c) {
    const uint8_t k = DT_PROP(NODE, brightness);
    led_set_brightness(leds, 0, c.r * k / 100);
    led_set_brightness(leds, 1, c.g * k / 100);
    led_set_brightness(leds, 2, c.b * k / 100);
}

#if HAS_LAYERS
static const struct color GREEN = {0, 100, 0};
static const struct color BLUE = {0, 0, 100};
static const struct color PURPLE = {60, 0, 100};

static bool layer_on(int layer) { return layer >= 0 && zmk_keymap_layer_active(layer); }
#endif

static struct color steady(void) {
    if (drag_locked) {
        return ORANGE;
    }
#if HAS_LAYERS
    if (layer_on(DT_PROP(NODE, settings_layer))) {
        return PURPLE;
    }
    if (layer_on(DT_PROP(NODE, scroll_layer))) {
        return BLUE;
    }
    if (layer_on(DT_PROP(NODE, precision_layer))) {
        return GREEN;
    }
#endif
    return OFF;
}

static void render(struct k_work *work) {
    if (!awake) {
        paint(OFF);
    } else {
        paint(blinking ? RED : steady());
    }
}
static K_WORK_DEFINE(render_work, render);

static void blink_end(struct k_work *work) {
    blinking = false;
    render(NULL);
}
static K_WORK_DELAYABLE_DEFINE(blink_end_work, blink_end);

static void low_check(struct k_work *work);
static K_WORK_DELAYABLE_DEFINE(low_work, low_check);

static void low_check(struct k_work *work) {
    if (awake && zmk_battery_state_of_charge() < LOW_PCT) {
        blinking = true;
        render(NULL);
        k_work_reschedule(&blink_end_work, K_MSEC(LOW_BLINK_MS));
    }
    k_work_schedule(&low_work, K_MSEC(LOW_EVERY_MS));
}

void korobar_led_drag_lock(bool on) {
    drag_locked = on;
    k_work_submit(&render_work);
}

static int on_event(const zmk_event_t *eh) {
    const struct zmk_activity_state_changed *act = as_zmk_activity_state_changed(eh);
    if (act != NULL) {
        awake = act->state == ZMK_ACTIVITY_ACTIVE;
    }
    /* レイヤーの変化は中身を見ずに描き直す */
    k_work_submit(&render_work);
    return ZMK_EV_EVENT_BUBBLE;
}

ZMK_LISTENER(korobar_status_led, on_event);
ZMK_SUBSCRIPTION(korobar_status_led, zmk_activity_state_changed);
#if HAS_LAYERS
ZMK_SUBSCRIPTION(korobar_status_led, zmk_layer_state_changed);
#endif

static int status_led_init(void) {
    if (!device_is_ready(leds)) {
        return -ENODEV;
    }
    paint(OFF);
    k_work_schedule(&low_work, K_MSEC(LOW_EVERY_MS));
    return 0;
}

SYS_INIT(status_led_init, APPLICATION, CONFIG_APPLICATION_INIT_PRIORITY);
