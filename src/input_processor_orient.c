/*
 * 置き方に合わせて玉の向きを回す（dts/bindings/korobar,input-processor-orient.yaml）。
 * 変換は src/lib/orient.h。 縦置きでどちら向きに立てるかは決まっていない
 * （korobar の policy.operation「縦置きの操作」・未確認）。
 */
#define DT_DRV_COMPAT korobar_input_processor_orient

#include <zephyr/device.h>
#include <zephyr/input/input.h>

#include <drivers/input_processor.h>

#include "korobar.h"
#include "lib/orient.h"

static int orient_handle_event(const struct device *dev, struct input_event *event, uint32_t param1,
                               uint32_t param2, struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_REL || (event->code != INPUT_REL_X && event->code != INPUT_REL_Y)) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    orient_rel(korobar_orient_get(), INPUT_REL_X, INPUT_REL_Y, &event->code, &event->value);
    return ZMK_INPUT_PROC_CONTINUE;
}

static const struct zmk_input_processor_driver_api orient_api = {
    .handle_event = orient_handle_event,
};

#define ORIENT_INST(n)                                                                             \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                  \
                          CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &orient_api);

DT_INST_FOREACH_STATUS_OKAY(ORIENT_INST)
