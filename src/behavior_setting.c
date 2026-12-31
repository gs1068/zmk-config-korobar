/*
 * いまのつなぎ方の KOROBAR の設定を少しずつ変える（&korobar_set KOROBAR_P_ACCEL KOROBAR_SET_UP
 * など）。 設定の層でつまみを回して加速を変えるのに使う（config/korobar.keymap）。
 * 加速は強さに応じて LED が 1〜5 回点滅する。
 */
#define DT_DRV_COMPAT korobar_behavior_setting

#include <zephyr/device.h>
#include <zephyr/kernel.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>

#include <dt-bindings/korobar/settings.h>

#include "korobar.h"

static int setting_pressed(struct zmk_behavior_binding *binding,
                           struct zmk_behavior_binding_event event) {
    korobar_profile_step((uint8_t)binding->param1, (int32_t)binding->param2);
    return ZMK_BEHAVIOR_OPAQUE;
}

static int setting_released(struct zmk_behavior_binding *binding,
                            struct zmk_behavior_binding_event event) {
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api setting_api = {
    .binding_pressed = setting_pressed,
    .binding_released = setting_released,
#if IS_ENABLED(CONFIG_ZMK_BEHAVIOR_METADATA)
    .get_parameter_metadata = zmk_behavior_get_empty_param_metadata,
#endif
};

#define SETTING_INST(n)                                                                            \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &setting_api);

DT_INST_FOREACH_STATUS_OKAY(SETTING_INST)
