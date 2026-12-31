/*
 * 置き方（dts/bindings/korobar,behavior-orient.yaml）。 &korobar_orient KOROBAR_ORIENT_*。
 * 値を KOROBAR の設定に書くだけで、ボタンの役割の入れ替えは src/kscan_filter.c、玉の向きは
 * src/input_processor_orient.c が読む。 変わると設定の側が LED で番号を示す。
 */
#define DT_DRV_COMPAT korobar_behavior_orient

#include <zephyr/device.h>

#include <dt-bindings/korobar/orient.h>
#include <dt-bindings/korobar/settings.h>

#include "behavior_common.h"
#include "korobar.h"

static int orient_pressed(struct zmk_behavior_binding *binding,
                          struct zmk_behavior_binding_event event) {
    const uint32_t v = binding->param1 == KOROBAR_ORIENT_NEXT
                           ? (korobar_orient_get() + 1U) % KOROBAR_ORIENT_COUNT
                           : binding->param1;
    if (v < KOROBAR_ORIENT_COUNT) {
        korobar_setting_set(KOROBAR_SET_ORIENT, (int32_t)v);
    }
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api orient_api = {
    .binding_pressed = orient_pressed,
    .binding_released = korobar_behavior_noop,
    /* キーボード（中央）のキーマップで押すと、KOROBAR（周辺）にも届く */
    .locality = BEHAVIOR_LOCALITY_GLOBAL,
    KOROBAR_BEHAVIOR_NO_METADATA};

#define ORIENT_INST(n)                                                                             \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &orient_api);

DT_INST_FOREACH_STATUS_OKAY(ORIENT_INST)
