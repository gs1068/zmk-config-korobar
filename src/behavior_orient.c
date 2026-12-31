/*
 * 置き方（dts/bindings/korobar,behavior-orient.yaml）。 値を持って settings に残すだけで、
 * ボタンの役割の入れ替えは src/kscan_filter.c、玉の向きは src/input_processor_orient.c が読む。
 */
#define DT_DRV_COMPAT korobar_behavior_orient

#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>
#include <zephyr/settings/settings.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>

#include <dt-bindings/korobar/orient.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_orient, CONFIG_ZMK_LOG_LEVEL);

#define SETTINGS_KEY "korobar/orient"

static uint8_t orient = KOROBAR_ORIENT_RIGHT;

uint8_t korobar_orient_get(void) { return orient; }

#if IS_ENABLED(CONFIG_SETTINGS)
/* settings の "korobar/orient" を読む */
static int orient_settings_set(const char *name, size_t len, settings_read_cb read_cb,
                               void *cb_arg) {
    const char *next;
    uint8_t v;
    if (!settings_name_steq(name, "orient", &next) || next != NULL) {
        return -ENOENT;
    }
    if (len != sizeof(v) || read_cb(cb_arg, &v, sizeof(v)) != sizeof(v)) {
        return -EINVAL;
    }
    if (v < KOROBAR_ORIENT_COUNT) {
        orient = v;
    }
    return 0;
}

SETTINGS_STATIC_HANDLER_DEFINE(korobar, "korobar", NULL, orient_settings_set, NULL, NULL);
#endif

static int orient_pressed(struct zmk_behavior_binding *binding,
                          struct zmk_behavior_binding_event event) {
    uint8_t v = binding->param1 == KOROBAR_ORIENT_NEXT ? (orient + 1) % KOROBAR_ORIENT_COUNT
                                                        : binding->param1;
    if (v >= KOROBAR_ORIENT_COUNT || v == orient) {
        return ZMK_BEHAVIOR_OPAQUE;
    }
    orient = v;
    LOG_INF("置き方 %d", v);
    korobar_led_orient(v);
#if IS_ENABLED(CONFIG_SETTINGS)
    int err = settings_save_one(SETTINGS_KEY, &orient, sizeof(orient));
    if (err < 0) {
        LOG_WRN("置き方を残せなかった (%d)", err);
    }
#endif
    return ZMK_BEHAVIOR_OPAQUE;
}

/* LED が無いとき（連携の中央・数で示さないとき）の受け口 */
__weak void korobar_led_orient(uint8_t v) {}

static int orient_released(struct zmk_behavior_binding *binding,
                           struct zmk_behavior_binding_event event) {
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api orient_api = {
    .binding_pressed = orient_pressed,
    .binding_released = orient_released,
    .locality = BEHAVIOR_LOCALITY_GLOBAL,
#if IS_ENABLED(CONFIG_ZMK_BEHAVIOR_METADATA)
    .get_parameter_metadata = zmk_behavior_get_empty_param_metadata,
#endif
};

#define ORIENT_INST(n)                                                                             \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &orient_api);

DT_INST_FOREACH_STATUS_OKAY(ORIENT_INST)
