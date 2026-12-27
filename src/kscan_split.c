/*
 * ボタンの道（dts/bindings/korobar,kscan-split.yaml）。 単体のファームの zmk,kscan に置く。
 *
 * キーボードとつながっていなければ、下のキースキャン（korobar,kscan-filter）の押す・離すをそのまま
 * ZMK（キーマップ）へ渡す。 つながっていれば、入力の KEY の事象（KOROBAR_* の番号）にしてキーボードへ送る。
 * 押したときの行き先を覚えて、離すときも同じ行き先へ出す（押している間につながる・離れても対になる）。
 *
 * キーボードへ送る分は、いったんこの装置の入力の事象にしてから送る。 ZMK の activity は入力の事象を
 * 操作とみなすので、キーボードを使っている間に KOROBAR が眠らない。
 */
#define DT_DRV_COMPAT korobar_kscan_split

#include <zephyr/device.h>
#include <zephyr/drivers/kscan.h>
#include <zephyr/input/input.h>
#include <zephyr/logging/log.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_kscan_split, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) == 1, "korobar,kscan-split は 1 個だけ");

#define NODE DT_DRV_INST(0)

static const uint16_t codes[] = DT_PROP(NODE, codes);
BUILD_ASSERT(ARRAY_SIZE(codes) <= 32, "codes は 32 個まで");

static const struct device *const inner = DEVICE_DT_GET(DT_PHANDLE(NODE, kscan));
static const struct device *const self = DEVICE_DT_GET(NODE);
static kscan_callback_t out;
static uint32_t to_link; /* キーボードへ押した位置 */

static void on_inner(const struct device *dev, uint32_t row, uint32_t column, bool pressed) {
    const size_t i = row * DT_PROP(NODE, columns) + column;
    const uint16_t code = i < ARRAY_SIZE(codes) ? codes[i] : 0;
    if (code != 0) {
        if (pressed && korobar_link_active()) {
            to_link |= BIT(i);
        }
        if (to_link & BIT(i)) {
            if (!pressed) {
                to_link &= ~BIT(i);
            }
            input_report_key(self, code, pressed ? 1 : 0, true, K_FOREVER);
            return;
        }
    }
    if (out != NULL) {
        out(self, row, column, pressed);
    }
}

static void to_keyboard(struct input_event *evt, void *user_data) {
    korobar_link_report(DT_PROP(NODE, split_reg), evt->type, evt->code, evt->value, evt->sync);
}

INPUT_CALLBACK_DEFINE(self, to_keyboard, NULL);

static int split_config(const struct device *dev, kscan_callback_t callback) {
    out = callback;
    return kscan_config(inner, on_inner);
}

static int split_enable(const struct device *dev) { return kscan_enable_callback(inner); }

static int split_disable(const struct device *dev) { return kscan_disable_callback(inner); }

static const struct kscan_driver_api split_api = {
    .config = split_config,
    .enable_callback = split_enable,
    .disable_callback = split_disable,
};

static int split_init(const struct device *dev) {
    if (!device_is_ready(inner)) {
        LOG_ERR("キースキャンの準備ができていない");
        return -ENODEV;
    }
    return 0;
}

DEVICE_DT_INST_DEFINE(0, split_init, NULL, NULL, NULL, POST_KERNEL, CONFIG_KSCAN_INIT_PRIORITY,
                      &split_api);
