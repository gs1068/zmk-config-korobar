#define DT_DRV_COMPAT korobar_sleep

#include <zephyr/device.h>
#include <zephyr/drivers/gpio.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>
#include <zephyr/pm/device.h>
#include <zephyr/sys/atomic.h>

#include <zmk/event_manager.h>
#include <zmk/events/activity_state_changed.h>
#include <zmk/pm.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_sleep, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) == 1, "korobar,sleep は 1 個だけ");

#define DEV_AND_COMMA(node, prop, idx) DEVICE_DT_GET(DT_PHANDLE_BY_IDX(node, prop, idx)),

static const struct device *const suspend_first[] = {
    DT_FOREACH_PROP_ELEM(DT_DRV_INST(0), suspend_first, DEV_AND_COMMA)};

#define BATTERY DT_CHOSEN(zmk_battery)
#if DT_NODE_EXISTS(BATTERY) && DT_NODE_HAS_PROP(BATTERY, power_gpios)
static const struct gpio_dt_spec battery_power = GPIO_DT_SPEC_GET(BATTERY, power_gpios);
#endif

int korobar_sleep_now(void) {
    static atomic_t started;
    if (atomic_set(&started, 1)) {
        return -EALREADY;
    }
    LOG_INF("寝る");
    korobar_led_off();
    korobar_settings_flush();
#if DT_NODE_EXISTS(BATTERY) && DT_NODE_HAS_PROP(BATTERY, power_gpios)
    /* 電圧を測る途中で寝ると分圧がつながったままになる */
    if (gpio_pin_configure_dt(&battery_power, GPIO_OUTPUT_INACTIVE) < 0) {
        LOG_WRN("電池の電圧の分圧を切れない");
    }
#endif
    /* zmk_pm_soft_off は初期化の順に止め、SPI がセンサーより先に止まるので、先に止める */
    for (size_t i = 0; i < ARRAY_SIZE(suspend_first); i++) {
        int err = pm_device_action_run(suspend_first[i], PM_DEVICE_ACTION_SUSPEND);
        if (err < 0 && err != -EALREADY) {
            LOG_WRN("%s を止められない (%d)", suspend_first[i]->name, err);
        }
    }
    const int err = zmk_pm_soft_off();
    if (err < 0) {
        LOG_ERR("寝られない (%d)", err);
        for (size_t i = 0; i < ARRAY_SIZE(suspend_first); i++) {
            pm_device_action_run(suspend_first[i], PM_DEVICE_ACTION_RESUME);
        }
        korobar_led_resume();
        atomic_set(&started, 0);
    }
    return err;
}

static int on_activity(const zmk_event_t *eh) {
    const struct zmk_activity_state_changed *ev = as_zmk_activity_state_changed(eh);
    if (ev != NULL && ev->state == ZMK_ACTIVITY_SLEEP) {
        korobar_sleep_now();
    }
    return ZMK_EV_EVENT_BUBBLE;
}

ZMK_LISTENER(korobar_sleep, on_activity);
ZMK_SUBSCRIPTION(korobar_sleep, zmk_activity_state_changed);
