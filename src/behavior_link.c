/*
 * キーボードとのつながりを操作する（dts/bindings/korobar,behavior-link.yaml）。
 * &korobar_link KOROBAR_LINK_PAIR / OFF / ON。 中身は src/split_link.c。
 * キーボードのキーマップ（dts/korobar/central.dtsi）で押すと、キーボードでは何もせず KOROBAR へ
 * behavior の実行で届く。
 */
#define DT_DRV_COMPAT korobar_behavior_link

#include <zephyr/device.h>
#include <zephyr/logging/log.h>

#include <dt-bindings/korobar/link.h>

#include "behavior_common.h"
#include "korobar.h"

LOG_MODULE_REGISTER(korobar_behavior_link, CONFIG_ZMK_LOG_LEVEL);

static int link_pressed(struct zmk_behavior_binding *binding,
                        struct zmk_behavior_binding_event event) {
#if IS_ENABLED(CONFIG_KOROBAR_LINK)
    switch (binding->param1) {
    case KOROBAR_LINK_PAIR:
        korobar_link_pair();
        break;
    case KOROBAR_LINK_OFF:
        korobar_link_off();
        break;
    case KOROBAR_LINK_ON:
        korobar_link_on();
        break;
    default:
        LOG_WRN("知らない引数 %d", binding->param1);
        break;
    }
#endif
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api link_api = {
    .binding_pressed = link_pressed,
    .binding_released = korobar_behavior_noop,
    /* キーボード（中央）のキーマップで押すと、KOROBAR（周辺）にも届く */
    .locality = BEHAVIOR_LOCALITY_GLOBAL,
    KOROBAR_BEHAVIOR_NO_METADATA};

#define LINK_INST(n)                                                                               \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &link_api);

DT_INST_FOREACH_STATUS_OKAY(LINK_INST)
