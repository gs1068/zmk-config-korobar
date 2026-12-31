/*
 * 玉スクロールの軸の固定（dts/bindings/korobar,input-processor-axis-snap.yaml）。
 * 縦に送りたいのに横にもずれる、を消す。 中身は src/lib/axis_snap.h。 値は実機で詰める（未確認）。
 */
#define DT_DRV_COMPAT korobar_input_processor_axis_snap

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/kernel.h>

#include <drivers/input_processor.h>

#include "lib/axis_snap.h"

static int axis_snap_handle_event(const struct device *dev, struct input_event *event,
                                  uint32_t param1, uint32_t param2,
                                  struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_REL || (event->code != INPUT_REL_X && event->code != INPUT_REL_Y)) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    event->value = axis_snap_step(dev->config, dev->data, event->code == INPUT_REL_X, event->value,
                                  k_uptime_get());
    return ZMK_INPUT_PROC_CONTINUE;
}

static const struct zmk_input_processor_driver_api axis_snap_api = {
    .handle_event = axis_snap_handle_event,
};

#define AXIS_SNAP_INST(n)                                                                          \
    static const struct axis_snap_config axis_snap_config_##n = {                                  \
        .threshold = DT_INST_PROP(n, threshold),                                                   \
        .horizontal_ratio = DT_INST_PROP(n, horizontal_ratio),                                     \
        .idle_ms = DT_INST_PROP(n, idle_ms),                                                       \
    };                                                                                             \
    static struct axis_snap_state axis_snap_state_##n;                                             \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, &axis_snap_state_##n, &axis_snap_config_##n, POST_KERNEL, \
                          CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &axis_snap_api);

DT_INST_FOREACH_STATUS_OKAY(AXIS_SNAP_INST)
