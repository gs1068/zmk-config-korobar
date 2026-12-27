/*
 * 玉スクロールの軸の固定（dts/bindings/korobar,input-processor-axis-snap.yaml）。
 * 縦に送りたいのに横にもずれる、を消す。 値は実機で詰める（未確認）。
 */
#define DT_DRV_COMPAT korobar_input_processor_axis_snap

#include <stdlib.h>

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/kernel.h>

#include <drivers/input_processor.h>

enum snap_axis { SNAP_NONE, SNAP_X, SNAP_Y };

struct axis_snap_config {
    int32_t threshold;
    int32_t horizontal_ratio;
    int64_t idle_ms;
};

struct axis_snap_data {
    enum snap_axis axis;
    int32_t acc_x;
    int32_t acc_y;
    int64_t last;
};

static int axis_snap_handle_event(const struct device *dev, struct input_event *event,
                                  uint32_t param1, uint32_t param2,
                                  struct zmk_input_processor_state *state) {
    const struct axis_snap_config *cfg = dev->config;
    struct axis_snap_data *data = dev->data;

    if (event->type != INPUT_EV_REL || (event->code != INPUT_REL_X && event->code != INPUT_REL_Y)) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    const bool is_x = event->code == INPUT_REL_X;
    const int64_t now = k_uptime_get();
    if (now - data->last > cfg->idle_ms) {
        data->axis = SNAP_NONE;
        data->acc_x = 0;
        data->acc_y = 0;
    }
    data->last = now;

    if (data->axis == SNAP_NONE) {
        *(is_x ? &data->acc_x : &data->acc_y) += abs(event->value);
        if (data->acc_x + data->acc_y >= cfg->threshold) {
            data->axis = data->acc_x * 100 > data->acc_y * cfg->horizontal_ratio ? SNAP_X : SNAP_Y;
        }
        event->value = 0;
    } else if ((data->axis == SNAP_X) != is_x) {
        event->value = 0;
    }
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
    static struct axis_snap_data axis_snap_data_##n;                                               \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, &axis_snap_data_##n, &axis_snap_config_##n, POST_KERNEL,  \
                          CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &axis_snap_api);

DT_INST_FOREACH_STATUS_OKAY(AXIS_SNAP_INST)
