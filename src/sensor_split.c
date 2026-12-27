/*
 * つまみの道（dts/bindings/korobar,sensor-split.yaml）。 zmk,keymap-sensors に置く。
 *
 * 下のセンサー（alps,ec11）を包む。 キーボードとつながっていなければ、ZMK（キーマップの
 * sensor-bindings）へそのまま渡す。 つながっていれば、回した角度を degrees-per-notch ごとに
 * 縦のホイールの事象（時計回りで下へ = 負）にしてキーボードへ送る。 時計回りを下へにするのは、
 * 単体のキーマップの &wheel（1 つ目 = 時計回り = SCRL_DOWN）に合わせるため。
 * キーボードへ送る分は、いったんこの装置の入力の事象にしてから送る（ZMK の activity が操作とみなす）。
 */
#define DT_DRV_COMPAT korobar_sensor_split

#include <zephyr/device.h>
#include <zephyr/drivers/sensor.h>
#include <zephyr/input/input.h>
#include <zephyr/logging/log.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_sensor_split, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) == 1, "korobar,sensor-split は 1 個だけ");

#define NODE DT_DRV_INST(0)
#define NOTCH_UDEG ((int32_t)DT_PROP(NODE, degrees_per_notch) * 1000000)

static const struct device *const inner = DEVICE_DT_GET(DT_PHANDLE(NODE, sensor));
static const struct device *const self = DEVICE_DT_GET(NODE);

static sensor_trigger_handler_t zmk_handler;
static const struct sensor_trigger *zmk_trigger;
static struct sensor_trigger inner_trigger;
static int32_t remainder_udeg;

static void on_inner(const struct device *dev, const struct sensor_trigger *trig) {
    if (!korobar_link_active()) {
        remainder_udeg = 0;
        if (zmk_handler != NULL) {
            zmk_handler(self, zmk_trigger);
        }
        return;
    }
    struct sensor_value v;
    if (sensor_sample_fetch(inner) < 0 || sensor_channel_get(inner, SENSOR_CHAN_ROTATION, &v) < 0) {
        return;
    }
    remainder_udeg += v.val1 * 1000000 + v.val2;
    while (remainder_udeg >= NOTCH_UDEG) {
        remainder_udeg -= NOTCH_UDEG;
        input_report_rel(self, INPUT_REL_WHEEL, -1, true, K_NO_WAIT);
    }
    while (remainder_udeg <= -NOTCH_UDEG) {
        remainder_udeg += NOTCH_UDEG;
        input_report_rel(self, INPUT_REL_WHEEL, 1, true, K_NO_WAIT);
    }
}

static void to_keyboard(struct input_event *evt, void *user_data) {
    korobar_link_report(DT_PROP(NODE, split_reg), evt->type, evt->code, evt->value, evt->sync);
}

INPUT_CALLBACK_DEFINE(self, to_keyboard, NULL);

static int split_trigger_set(const struct device *dev, const struct sensor_trigger *trig,
                             sensor_trigger_handler_t handler) {
    zmk_handler = handler;
    zmk_trigger = trig;
    inner_trigger = *trig;
    return sensor_trigger_set(inner, &inner_trigger, handler != NULL ? on_inner : NULL);
}

static int split_sample_fetch(const struct device *dev, enum sensor_channel chan) {
    return sensor_sample_fetch_chan(inner, chan);
}

static int split_channel_get(const struct device *dev, enum sensor_channel chan,
                             struct sensor_value *val) {
    return sensor_channel_get(inner, chan, val);
}

static const struct sensor_driver_api split_api = {
    .trigger_set = split_trigger_set,
    .sample_fetch = split_sample_fetch,
    .channel_get = split_channel_get,
};

static int split_init(const struct device *dev) {
    if (!device_is_ready(inner)) {
        LOG_ERR("つまみの準備ができていない");
        return -ENODEV;
    }
    return 0;
}

DEVICE_DT_INST_DEFINE(0, split_init, NULL, NULL, NULL, POST_KERNEL, CONFIG_SENSOR_INIT_PRIORITY,
                      &split_api);
