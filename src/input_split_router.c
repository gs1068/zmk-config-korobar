/*
 * 玉の道（dts/bindings/korobar,input-split-router.yaml）。
 *
 * device の入力の事象に input-processors（置き方の回転）を掛け、キーボードとつながっていれば
 * キーボードへ送り、つながっていなければこの装置の事象として出し直す。 手元の zmk,input-listener は
 * この装置を聞く（キーボードへ送った分はパソコンへ出ない）。
 *
 * zmk,input-listener の層ごとの input-processors で止める（STOP）と、層の上書きでは止まらない
 * （ZMK の input_listener.c は層の上書きの結果を 0 に戻す）ので、聞く前に分ける。
 */
#define DT_DRV_COMPAT korobar_input_split_router

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/logging/log.h>

#include <drivers/input_processor.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_input_split_router, CONFIG_ZMK_LOG_LEVEL);

#define ROUTER_INST(n)                                                                             \
    static const struct zmk_input_processor_entry processors_##n[] =                               \
        COND_CODE_1(DT_INST_NODE_HAS_PROP(n, input_processors),                                    \
                    ({LISTIFY(DT_INST_PROP_LEN(n, input_processors),                               \
                              ZMK_INPUT_PROCESSOR_ENTRY_AT_IDX, (, ), DT_DRV_INST(n))}),           \
                    ({}));                                                                         \
    static void router_handler_##n(struct input_event *evt, void *user_data) {                     \
        struct input_event ev = *evt;                                                              \
        for (size_t i = 0; i < ARRAY_SIZE(processors_##n); i++) {                                  \
            if (zmk_input_processor_handle_event(processors_##n[i].dev, &ev,                       \
                                                 processors_##n[i].param1,                         \
                                                 processors_##n[i].param2,                         \
                                                 NULL) != ZMK_INPUT_PROC_CONTINUE) {               \
                return;                                                                            \
            }                                                                                      \
        }                                                                                          \
        if (korobar_link_report(DT_INST_PROP(n, split_reg), ev.type, ev.code, ev.value, ev.sync) == 0) { \
            return;                                                                                \
        }                                                                                          \
        input_report(DEVICE_DT_INST_GET(n), ev.type, ev.code, ev.value, ev.sync, K_NO_WAIT);       \
    }                                                                                              \
    INPUT_CALLBACK_DEFINE(DEVICE_DT_GET(DT_INST_PHANDLE(n, device)), router_handler_##n, NULL);    \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL, CONFIG_INPUT_INIT_PRIORITY,     \
                          NULL);

DT_INST_FOREACH_STATUS_OKAY(ROUTER_INST)
