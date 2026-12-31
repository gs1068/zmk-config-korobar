/*
 * 置き方（dts/bindings/korobar,behavior-orient.yaml）。 値を KOROBAR の設定に書くだけで、
 * ボタンの役割の入れ替えは src/kscan_filter.c、玉の向きは src/input_processor_orient.c が読む。
 */
#define DT_DRV_COMPAT korobar_behavior_orient

#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>

#include <dt-bindings/korobar/orient.h>
#include <dt-bindings/korobar/settings.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_orient, CONFIG_ZMK_LOG_LEVEL);

/* 値は KOROBAR の設定（src/korobar_settings.c）に持たせ、そこで残す。 専用の設定ページからも変わる
 */
uint8_t korobar_orient_get(void) { return (uint8_t)korobar_setting_get(KOROBAR_SET_ORIENT); }

static int orient_pressed(struct zmk_behavior_binding *binding,
                          struct zmk_behavior_binding_event event) {
    const uint8_t orient = korobar_orient_get();
    uint8_t v = binding->param1 == KOROBAR_ORIENT_NEXT ? (orient + 1) % KOROBAR_ORIENT_COUNT
                                                       : binding->param1;
    if (v < KOROBAR_ORIENT_COUNT) {
        /* 変わったら設定の側が LED で番号を示す */
        korobar_setting_set(KOROBAR_SET_ORIENT, v);
    }
    return ZMK_BEHAVIOR_OPAQUE;
}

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
