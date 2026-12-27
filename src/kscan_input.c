/*
 * キースキャンの押す・離すを入力の KEY の事象にする（dts/bindings/korobar,kscan-input.yaml）。
 * キースキャンのコールバックは装置を渡さないので、1 個だけ持てる。
 */
#define DT_DRV_COMPAT korobar_kscan_input

#include <zephyr/device.h>
#include <zephyr/drivers/kscan.h>
#include <zephyr/input/input.h>
#include <zephyr/logging/log.h>

LOG_MODULE_REGISTER(korobar_kscan_input, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) <= 1, "korobar,kscan-input は 1 個だけ");

struct kscan_input_config {
    const struct device *kscan;
    uint32_t columns;
    const uint16_t *codes;
    size_t size;
};

static const struct device *self;

static void on_kscan(const struct device *kscan, uint32_t row, uint32_t column, bool pressed) {
    const struct kscan_input_config *cfg = self->config;
    size_t i = row * cfg->columns + column;
    if (i >= cfg->size || cfg->codes[i] == 0) {
        return;
    }
    input_report_key(self, cfg->codes[i], pressed ? 1 : 0, true, K_FOREVER);
}

static int kscan_input_init(const struct device *dev) {
    const struct kscan_input_config *cfg = dev->config;
    if (!device_is_ready(cfg->kscan)) {
        LOG_ERR("キースキャンの準備ができていない");
        return -ENODEV;
    }
    self = dev;
    kscan_config(cfg->kscan, on_kscan);
    kscan_enable_callback(cfg->kscan);
    return 0;
}

#define KSCAN_INPUT_INST(n)                                                                        \
    static const uint16_t kscan_input_codes_##n[] = DT_INST_PROP(n, codes);                        \
    static const struct kscan_input_config kscan_input_config_##n = {                              \
        .kscan = DEVICE_DT_GET(DT_INST_PHANDLE(n, kscan)),                                         \
        .columns = DT_INST_PROP(n, columns),                                                       \
        .codes = kscan_input_codes_##n,                                                            \
        .size = ARRAY_SIZE(kscan_input_codes_##n),                                                 \
    };                                                                                             \
    DEVICE_DT_INST_DEFINE(n, kscan_input_init, NULL, NULL, &kscan_input_config_##n, POST_KERNEL,  \
                          CONFIG_INPUT_INIT_PRIORITY, NULL);

DT_INST_FOREACH_STATUS_OKAY(KSCAN_INPUT_INST)
