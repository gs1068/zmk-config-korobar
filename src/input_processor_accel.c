#define DT_DRV_COMPAT korobar_input_processor_accel

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/kernel.h>

#include <drivers/input_processor.h>

#include "accel.h"
#include "korobar.h"

#include <dt-bindings/korobar/settings.h>

/* KOROBAR の設定（いまのつなぎ方）で曲線を変える。 速さは曲線ぜんたいに、加速の強さは上げ幅に掛ける
 */
static struct accel_curve curve_of(const struct accel_curve *c) {
    const int32_t speed = korobar_profile_get(KOROBAR_P_SPEED);
    const int32_t strength = korobar_profile_get(KOROBAR_P_ACCEL);
    struct accel_curve out = *c;
    out.min_factor = c->min_factor * speed / 100;
    out.max_factor =
        (c->min_factor + (c->max_factor - c->min_factor) * strength / 50) * speed / 100;
    return out;
}

static int accel_handle_event(const struct device *dev, struct input_event *event, uint32_t param1,
                              uint32_t param2, struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_REL || (event->code != INPUT_REL_X && event->code != INPUT_REL_Y)) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    const struct accel_curve *base = dev->config;
    struct accel_state *data = dev->data;
    if (param1 == KOROBAR_ACCEL_MODE_PRECISION) {
        /* 精密: 加速を切り、ゆっくり動かしたときの倍率（min-factor × 速さ）に精密の割合を掛ける
           （出荷時 0.33 × 33 % ≒ 0.11 倍）。 端数は持ち越す */
        const int32_t factor = base->min_factor * korobar_profile_get(KOROBAR_P_SPEED) / 100 *
                               korobar_profile_get(KOROBAR_P_PRECISION) / 100;
        event->value = accel_scale(event->value, factor,
                                   event->code == INPUT_REL_X ? &data->rem_x : &data->rem_y);
        return ZMK_INPUT_PROC_CONTINUE;
    }
    const struct accel_curve curve = curve_of(base);
    event->value = accel_apply(&curve, data, event->code == INPUT_REL_X, event->value, event->sync,
                               k_uptime_get());
    return ZMK_INPUT_PROC_CONTINUE;
}

static int accel_init_device(const struct device *dev) {
    accel_init(dev->config, dev->data, -ACCEL_IDLE_MS - 1);
    return 0;
}

static const struct zmk_input_processor_driver_api accel_driver_api = {
    .handle_event = accel_handle_event,
};

#define ACCEL_INST(n)                                                                              \
    BUILD_ASSERT(DT_INST_PROP(n, speed_low) < DT_INST_PROP(n, speed_high),                         \
                 "speed-low は speed-high より小さくする");                                        \
    BUILD_ASSERT(DT_INST_PROP(n, smooth) >= 1 && DT_INST_PROP(n, smooth) <= ACCEL_SMOOTH_MAX,      \
                 "smooth は 1 から ACCEL_SMOOTH_MAX");                                             \
    static const struct accel_curve accel_curve_##n = {                                            \
        .min_factor = DT_INST_PROP(n, min_factor),                                                 \
        .max_factor = DT_INST_PROP(n, max_factor),                                                 \
        .speed_low = DT_INST_PROP(n, speed_low),                                                   \
        .speed_high = DT_INST_PROP(n, speed_high),                                                 \
        .smooth = DT_INST_PROP(n, smooth),                                                         \
    };                                                                                             \
    static struct accel_state accel_state_##n;                                                     \
    DEVICE_DT_INST_DEFINE(n, accel_init_device, NULL, &accel_state_##n, &accel_curve_##n,          \
                          POST_KERNEL, CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &accel_driver_api);

DT_INST_FOREACH_STATUS_OKAY(ACCEL_INST)
