#define DT_DRV_COMPAT korobar_behavior_setting

#include <zephyr/device.h>

#include "behavior_common.h"
#include "korobar.h"

static int setting_pressed(struct zmk_behavior_binding *binding,
                           struct zmk_behavior_binding_event event) {
    korobar_profile_step((uint8_t)binding->param1, (int32_t)binding->param2);
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api setting_api = {.binding_pressed = setting_pressed,
                                                       .binding_released = korobar_behavior_noop,
                                                       KOROBAR_BEHAVIOR_NO_METADATA};

#define SETTING_INST(n)                                                                            \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &setting_api);

DT_INST_FOREACH_STATUS_OKAY(SETTING_INST)
