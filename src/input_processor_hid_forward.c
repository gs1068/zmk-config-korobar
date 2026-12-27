/*
 * KOROBAR から届いたキーを、キーボードの HID のキーとして押す（キーボード（中央）の側。
 * dts/bindings/korobar,input-processor-hid-forward.yaml）。
 *
 * KOROBAR は自分のキーマップで解決した HID の報告の差分を入力の事象で送る（src/hid_forward.c・
 * include/dt-bindings/korobar/inputs.h）。 キー（KOROBAR_CODE_KEYBOARD・KOROBAR_CODE_CONSUMER）は
 * ZMK のキーの事象（zmk_keycode_state_changed）にして、キーボードの HID の報告に混ぜる。 マウスのボタン・
 * 移動・スクロールはそのまま聞き手（zmk,input-listener）がマウスの報告にする。
 * いる印（KOROBAR_CODE_PRESENT）は層を送り直す合図（src/layer_sync.c）。
 */
#define DT_DRV_COMPAT korobar_input_processor_hid_forward

#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/input/input.h>

#include <drivers/input_processor.h>
#include <zmk/events/keycode_state_changed.h>
#include <zmk/keys.h>
#include <dt-bindings/zmk/hid_usage_pages.h>

#include <dt-bindings/korobar/inputs.h>

#include "korobar.h"

static int hid_forward_handle_event(const struct device *dev, struct input_event *event,
                                    uint32_t param1, uint32_t param2,
                                    struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_KEY) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    if (event->code == KOROBAR_CODE_PRESENT) {
        korobar_layer_sync_present(event->value != 0);
        return ZMK_INPUT_PROC_STOP;
    }
    uint32_t encoded;
    switch (event->code & KOROBAR_CODE_PAGE_MASK) {
    case KOROBAR_CODE_KEYBOARD:
        encoded = ZMK_HID_USAGE(HID_USAGE_KEY, event->code & 0xFF);
        break;
    case KOROBAR_CODE_CONSUMER:
        encoded = ZMK_HID_USAGE(HID_USAGE_CONSUMER, event->code & 0x0FFF);
        break;
    default:
        return ZMK_INPUT_PROC_CONTINUE;
    }
    raise_zmk_keycode_state_changed_from_encoded(encoded, event->value != 0, k_uptime_get());
    return ZMK_INPUT_PROC_STOP;
}

static const struct zmk_input_processor_driver_api hid_forward_api = {
    .handle_event = hid_forward_handle_event,
};

#define HID_FORWARD_INST(n)                                                                        \
    DEVICE_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                  \
                          CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &hid_forward_api);

DT_INST_FOREACH_STATUS_OKAY(HID_FORWARD_INST)
