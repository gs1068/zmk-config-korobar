/*
 * いくつかの入力の装置の事象を、この装置の事象として出し直す（dts/bindings/korobar,input-merge.yaml）。
 * 連携の周辺で、玉・ボタン・つまみを 1 つの input-split（GATT の特性 1 つ）で送るため
 * （include/dt-bindings/korobar/inputs.h の KOROBAR_SPLIT_INPUT）。
 */
#define DT_DRV_COMPAT korobar_input_merge

#include <zephyr/device.h>
#include <zephyr/input/input.h>

static void merge_cb(struct input_event *evt, void *user_data);

#define MERGE_CB(node, prop, idx, n)                                                               \
    INPUT_CALLBACK_DEFINE_NAMED(DEVICE_DT_GET(DT_PHANDLE_BY_IDX(node, prop, idx)), merge_cb,         \
                                (void *)DEVICE_DT_INST_GET(n), merge_##n##_##idx);

static void merge_cb(struct input_event *evt, void *user_data) {
    input_report((const struct device *)user_data, evt->type, evt->code, evt->value, evt->sync, K_NO_WAIT);
}

#define MERGE_INST(n)                                                                              \
    DT_INST_FOREACH_PROP_ELEM_VARGS(n, devices, MERGE_CB, n)                                       \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL, CONFIG_INPUT_INIT_PRIORITY,     \
                          NULL);

DT_INST_FOREACH_STATUS_OKAY(MERGE_INST)
