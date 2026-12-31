/*
 * キーボードの層に合わせる（dts/bindings/korobar,behavior-follow-layer.yaml）。 &korobar_klayer
 * <層>。
 *
 * キーボード（中央）の src/layer_sync.c が、いちばん上の層が変わるたびに押す。 ふるまいの場所は
 * GLOBAL なので、 キーボードでは何もせず、KOROBAR へ behavior の実行で届く。 KOROBAR
 * は同じ番号の自分の層を効かせる （1〜max-layer の間だけ。 0 や範囲の外なら合わせた層を外す）。
 * KOROBAR の自分の層（玉スクロール・精密・ 設定）は max-layer
 * より上の番号に置くので、合わせた層の上に重なる。 離れたら合わせた層を外す。
 */
#define DT_DRV_COMPAT korobar_behavior_follow_layer

#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>
#include <zmk/keymap.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_follow_layer, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) <= 1,
             "korobar,behavior-follow-layer は 1 個だけ");

#if IS_ENABLED(CONFIG_KOROBAR_LINK)

#define NODE DT_DRV_INST(0)
#define NONE 0xFF

static uint8_t wanted = NONE;   /* キーボードの層（合わせる番号） */
static uint8_t followed = NONE; /* 効かせている KOROBAR の層の id */
static bool linked; /* キーボードとつながっている（キーボード接続時の層を効かせる） */
static bool link_layer_on;

static void apply_link_layer(void) {
    if (linked == link_layer_on) {
        return;
    }
    zmk_keymap_layer_id_t id = zmk_keymap_layer_index_to_id(DT_PROP(NODE, link_layer));
    if (id == ZMK_KEYMAP_LAYER_ID_INVAL) {
        return;
    }
    link_layer_on = linked;
    if (linked) {
        zmk_keymap_layer_activate(id, false);
    } else {
        zmk_keymap_layer_deactivate(id, false);
    }
    LOG_INF("キーボード接続時の層を%s", linked ? "効かせる" : "外す");
}

static void apply_cb(struct k_work *work) {
    apply_link_layer();
    uint8_t want = NONE;
    if (wanted >= 1 && wanted <= DT_PROP(NODE, max_layer)) {
        zmk_keymap_layer_id_t id =
            zmk_keymap_layer_index_to_id(DT_PROP(NODE, first_layer) + wanted - 1);
        if (id != ZMK_KEYMAP_LAYER_ID_INVAL) {
            want = id;
        }
    }
    if (want == followed) {
        return;
    }
    if (followed != NONE) {
        zmk_keymap_layer_deactivate(followed, false);
    }
    followed = want;
    if (followed != NONE) {
        zmk_keymap_layer_activate(followed, false);
    }
    LOG_INF("キーボードの層 %d に合わせる", wanted == NONE ? 0 : wanted);
}

static K_WORK_DEFINE(apply_work, apply_cb);

void korobar_follow_layer_link(bool now) {
    linked = now;
    if (!now) {
        wanted = NONE;
    }
    k_work_submit(&apply_work);
}

#endif

static int follow_pressed(struct zmk_behavior_binding *binding,
                          struct zmk_behavior_binding_event event) {
#if IS_ENABLED(CONFIG_KOROBAR_LINK)
    wanted = (uint8_t)MIN(binding->param1, NONE - 1);
    /* GATT の書き込みの中で呼ばれるので、層を変えるのは後で */
    k_work_submit(&apply_work);
#endif
    return ZMK_BEHAVIOR_OPAQUE;
}

static int follow_released(struct zmk_behavior_binding *binding,
                           struct zmk_behavior_binding_event event) {
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api follow_api = {
    .binding_pressed = follow_pressed,
    .binding_released = follow_released,
    /* キーボード（中央）で押すと KOROBAR（周辺）にも届く */
    .locality = BEHAVIOR_LOCALITY_GLOBAL,
#if IS_ENABLED(CONFIG_ZMK_BEHAVIOR_METADATA)
    .get_parameter_metadata = zmk_behavior_get_empty_param_metadata,
#endif
};

#define FOLLOW_INST(n)                                                                             \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &follow_api);

DT_INST_FOREACH_STATUS_OKAY(FOLLOW_INST)
