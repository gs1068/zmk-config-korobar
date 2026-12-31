#define DT_DRV_COMPAT korobar_behavior_host_next

#include <zephyr/device.h>
#include <zephyr/logging/log.h>

#include <zmk/ble.h>
#include <zmk/keymap.h>

#include "behavior_common.h"
#include "lib/host.h"

LOG_MODULE_REGISTER(korobar_behavior_host_next, CONFIG_ZMK_LOG_LEVEL);

struct host_next_config {
    uint8_t count;
    int16_t exit_layer;
};

/* &bt BT_NXT は CONFIG_BT_MAX_PAIRED 個すべてを回すので使わない */
static int host_next_pressed(struct zmk_behavior_binding *binding,
                             struct zmk_behavior_binding_event event) {
    const struct device *dev = zmk_behavior_get_binding(binding->behavior_dev);
    const struct host_next_config *cfg = dev->config;
    const int now = zmk_ble_active_profile_index();
    const uint8_t next = host_next(now, cfg->count);
    LOG_INF("接続先 %d → %d", now + 1, next + 1);
    const int err = zmk_ble_prof_select(next);
    if (cfg->exit_layer >= 0) {
        zmk_keymap_layer_deactivate((zmk_keymap_layer_id_t)cfg->exit_layer, true);
    }
    return err < 0 ? err : ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api host_next_api = {.binding_pressed = host_next_pressed,
                                                         .binding_released = korobar_behavior_noop,
                                                         KOROBAR_BEHAVIOR_NO_METADATA};

#define HOST_NEXT_INST(n)                                                                          \
    BUILD_ASSERT(DT_INST_PROP(n, count) >= 1, "count は 1 以上");                                  \
    static const struct host_next_config host_next_config_##n = {                                  \
        .count = DT_INST_PROP(n, count),                                                           \
        .exit_layer = DT_INST_PROP(n, exit_layer),                                                 \
    };                                                                                             \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, &host_next_config_##n, POST_KERNEL,               \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &host_next_api);

DT_INST_FOREACH_STATUS_OKAY(HOST_NEXT_INST)
