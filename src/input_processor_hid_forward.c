/*
 * KOROBAR から届いたキーを、キーボードの HID のキーにする（キーボードの側・
 * dts/bindings/korobar,input-processor-hid-forward.yaml）。
 *
 * KOROBAR の input-split（reg KOROBAR_SPLIT_INPUT）の listener に置く。 KOROBAR_CODE_KEYBOARD /
 * CONSUMER の KEY の事象をキーボードの HID の用途に戻して、ZMK の keycode の事象として流す。
 * いる印（KOROBAR_CODE_PRESENT）は src/layer_sync.c に渡す。 マウスのボタンと移動はそのまま通す。
 */
#define DT_DRV_COMPAT korobar_input_processor_hid_forward

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/kernel.h>

#include <drivers/input_processor.h>
#include <zmk/events/keycode_state_changed.h>
#include <dt-bindings/zmk/hid_usage_pages.h>

#include <dt-bindings/korobar/inputs.h>

#include "korobar.h"

/* ZMK_HID_USAGE と同じ値。 マクロは引数を括弧で包まないので、式を渡すと -Wparentheses が出る */
static inline uint32_t usage(uint16_t page, uint16_t id) { return ((uint32_t)page << 16) | id; }

static int hid_forward_handle_event(const struct device *dev, struct input_event *event,
                                    uint32_t param1, uint32_t param2,
                                    struct zmk_input_processor_state *state) {
    if (event->type != INPUT_EV_KEY) {
        return ZMK_INPUT_PROC_CONTINUE;
    }
    if (event->code == KOROBAR_CODE_PRESENT) {
#if IS_ENABLED(CONFIG_ZMK_SPLIT_ROLE_CENTRAL)
        korobar_layer_sync_present(event->value != 0);
#endif
        return ZMK_INPUT_PROC_STOP;
    }
    uint32_t encoded;
    switch (event->code & KOROBAR_CODE_PAGE_MASK) {
    case KOROBAR_CODE_KEYBOARD:
        encoded = usage(HID_USAGE_KEY, event->code & KOROBAR_KEYBOARD_USAGE_MASK);
        break;
    case KOROBAR_CODE_CONSUMER:
        encoded = usage(HID_USAGE_CONSUMER, event->code & KOROBAR_CONSUMER_USAGE_MASK);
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
