/*
 * つまみの加速（korobar の policy.operation「長い送り」）。 &msc_input_listener
 * に置き、つまみを速く回したときだけ ホイールの送りを大きくする。 KOROBAR の設定の knob_accel が 0
 * なら何もしない。
 *
 * つまみの 1 クリックは &msc の短い押し（tap-ms）になり、WHEEL の事象が数個続く。 window-ms
 * の間に来た WHEEL の事象の数で回す速さを見て、slow-count 以下なら 1 倍、fast-count 以上なら
 * max-factor 倍、その間は比例。 端数は持ち越す。 値は実機で詰める（未確認）。
 */
#define DT_DRV_COMPAT korobar_input_processor_knob_accel

#include <stdlib.h>

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/kernel.h>

#include <drivers/input_processor.h>

#include <dt-bindings/korobar/settings.h>

#include "korobar.h"

#define MILLI 1000
#define HISTORY 32

struct knob_accel_config {
    int32_t window_ms;
    int32_t slow_count;
    int32_t fast_count;
    int32_t max_factor;
};

struct knob_accel_data {
    int64_t times[HISTORY];
    uint8_t head;
    int32_t rem;
};

static int32_t recent(const struct knob_accel_config *cfg, struct knob_accel_data *data,
                      int64_t now) {
    data->times[data->head] = now;
    data->head = (data->head + 1) % HISTORY;
    int32_t n = 0;
    for (int i = 0; i < HISTORY; i++) {
        if (data->times[i] != 0 && now - data->times[i] <= cfg->window_ms) {
            n++;
        }
    }
    return n;
}

/* 加速の強さ（KOROBAR の設定・0〜100 %）で上げ幅を変える。 50 % で max-factor のまま */
static int32_t factor_of(const struct knob_accel_config *cfg, int32_t n, int32_t strength) {
    const int32_t top = MILLI + (cfg->max_factor - MILLI) * strength / 50;
    if (n <= cfg->slow_count) {
        return MILLI;
    }
    if (n >= cfg->fast_count) {
        return top;
    }
    return MILLI + (top - MILLI) * (n - cfg->slow_count) / (cfg->fast_count - cfg->slow_count);
}

static int knob_accel_handle_event(const struct device *dev, struct input_event *event,
                                   uint32_t param1, uint32_t param2,
                                   struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_REL || event->code != INPUT_REL_WHEEL) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    const struct knob_accel_config *cfg = dev->config;
    struct knob_accel_data *data = dev->data;
    const int32_t n = recent(cfg, data, k_uptime_get());
    const int32_t strength = korobar_profile_get(KOROBAR_P_KNOB_ACCEL);
    if (strength <= 0) {
        data->rem = 0;
        return ZMK_INPUT_PROC_CONTINUE;
    }
    const int32_t milli = event->value * factor_of(cfg, n, strength) + data->rem;
    event->value = milli / MILLI;
    data->rem = milli - event->value * MILLI;
    return ZMK_INPUT_PROC_CONTINUE;
}

static const struct zmk_input_processor_driver_api knob_accel_api = {
    .handle_event = knob_accel_handle_event,
};

#define KNOB_ACCEL_INST(n)                                                                         \
    BUILD_ASSERT(DT_INST_PROP(n, slow_count) < DT_INST_PROP(n, fast_count),                        \
                 "slow-count は fast-count より小さくする");                                       \
    BUILD_ASSERT(DT_INST_PROP(n, fast_count) <= HISTORY, "fast-count は 32 まで");                 \
    static const struct knob_accel_config knob_accel_config_##n = {                                \
        .window_ms = DT_INST_PROP(n, window_ms),                                                   \
        .slow_count = DT_INST_PROP(n, slow_count),                                                 \
        .fast_count = DT_INST_PROP(n, fast_count),                                                 \
        .max_factor = DT_INST_PROP(n, max_factor),                                                 \
    };                                                                                             \
    static struct knob_accel_data knob_accel_data_##n;                                             \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, &knob_accel_data_##n, &knob_accel_config_##n,             \
                          POST_KERNEL, CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &knob_accel_api);

DT_INST_FOREACH_STATUS_OKAY(KNOB_ACCEL_INST)
