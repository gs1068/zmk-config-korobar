/*
 * 置き方に合わせて玉の向きを回す（dts/bindings/korobar,input-processor-orient.yaml）。
 *
 *   横置き・左手: 本体を 180° 回すので X・Y とも符号を返す
 *   縦置き: 本体を時計回りに 90° 回したとみて、画面の X = −本体の Y、画面の Y = 本体の X
 *           （どちら向きに立てるかは決まっていない・policy.operation「縦置きの操作」・未確認）
 */
#define DT_DRV_COMPAT korobar_input_processor_orient

#include <zephyr/device.h>
#include <zephyr/input/input.h>

#include <drivers/input_processor.h>

#include <dt-bindings/korobar/orient.h>

#include "korobar.h"

static int orient_handle_event(const struct device *dev, struct input_event *event,
                               uint32_t param1, uint32_t param2,
                               struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_REL || (event->code != INPUT_REL_X && event->code != INPUT_REL_Y)) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    switch (korobar_orient_get()) {
    case KOROBAR_ORIENT_LEFT:
        event->value = -event->value;
        break;
    case KOROBAR_ORIENT_VERTICAL:
        if (event->code == INPUT_REL_X) {
            event->code = INPUT_REL_Y;
        } else {
            event->code = INPUT_REL_X;
            event->value = -event->value;
        }
        break;
    default:
        break;
    }
    return ZMK_INPUT_PROC_CONTINUE;
}

static const struct zmk_input_processor_driver_api orient_api = {
    .handle_event = orient_handle_event,
};

#define ORIENT_INST(n)                                                                             \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                  \
                          CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &orient_api);

DT_INST_FOREACH_STATUS_OKAY(ORIENT_INST)
