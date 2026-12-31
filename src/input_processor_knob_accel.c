/*
 * つまみの加速（dts/bindings/korobar,input-processor-knob-accel.yaml・korobar の policy.operation
 * 「長い送り」）。 &msc_input_listener に置き、つまみを速く回したときだけホイールの送りを大きくする。
 * 曲線は src/lib/knob_curve.h。 KOROBAR の設定の knob_accel が 0 なら何もしない。
 * 値は実機で詰める（未確認）。
 */
#define DT_DRV_COMPAT korobar_input_processor_knob_accel

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/kernel.h>

#include <drivers/input_processor.h>

#include <dt-bindings/korobar/settings.h>

#include "korobar.h"
#include "lib/knob_curve.h"

static int knob_accel_handle_event(const struct device *dev, struct input_event *event,
                                   uint32_t param1, uint32_t param2,
                                   struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_REL || event->code != INPUT_REL_WHEEL) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    event->value = knob_apply(dev->config, dev->data, event->value,
                              korobar_profile_get(KOROBAR_P_KNOB_ACCEL), k_uptime_get());
    return ZMK_INPUT_PROC_CONTINUE;
}

static const struct zmk_input_processor_driver_api knob_accel_api = {
    .handle_event = knob_accel_handle_event,
};

#define KNOB_ACCEL_INST(n)                                                                         \
    BUILD_ASSERT(DT_INST_PROP(n, slow_count) < DT_INST_PROP(n, fast_count),                        \
                 "slow-count は fast-count より小さくする");                                       \
    BUILD_ASSERT(DT_INST_PROP(n, fast_count) <= KNOB_HISTORY, "fast-count は KNOB_HISTORY まで");  \
    static const struct knob_curve knob_curve_##n = {                                              \
        .window_ms = DT_INST_PROP(n, window_ms),                                                   \
        .slow_count = DT_INST_PROP(n, slow_count),                                                 \
        .fast_count = DT_INST_PROP(n, fast_count),                                                 \
        .max_factor = DT_INST_PROP(n, max_factor),                                                 \
    };                                                                                             \
    static struct knob_state knob_state_##n;                                                       \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, &knob_state_##n, &knob_curve_##n, POST_KERNEL,            \
                          CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &knob_accel_api);

DT_INST_FOREACH_STATUS_OKAY(KNOB_ACCEL_INST)
