#define DT_DRV_COMPAT korobar_behavior_follow_layer

#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <zmk/keymap.h>

#include "behavior_common.h"
#include "korobar.h"

LOG_MODULE_REGISTER(korobar_follow_layer, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) <= 1,
             "korobar,behavior-follow-layer は 1 個だけ");

#if IS_ENABLED(CONFIG_KOROBAR_LINK)

#define NODE DT_DRV_INST(0)
#define NONE ZMK_KEYMAP_LAYER_ID_INVAL

static uint8_t wanted = NONE;
static zmk_keymap_layer_id_t followed = NONE;
static bool linked;
static bool link_layer_on;

static void apply_link_layer(void) {
    if (linked == link_layer_on) {
        return;
    }
    const zmk_keymap_layer_id_t id = DT_PROP(NODE, link_layer);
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
    zmk_keymap_layer_id_t want = NONE;
    if (wanted >= 1 && wanted <= DT_PROP(NODE, max_layer)) {
        want = (zmk_keymap_layer_id_t)(DT_PROP(NODE, first_layer) + wanted - 1);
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
    /* GATT の書き込みの中で呼ばれるので、層は作業列で変える */
    k_work_submit(&apply_work);
#endif
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api follow_api = {.binding_pressed = follow_pressed,
                                                      .binding_released = korobar_behavior_noop,
                                                      .locality = BEHAVIOR_LOCALITY_GLOBAL,
                                                      KOROBAR_BEHAVIOR_NO_METADATA};

#define FOLLOW_INST(n)                                                                             \
    BEHAVIOR_DT_INST_DEFINE(n, NULL, NULL, NULL, NULL, POST_KERNEL,                                \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &follow_api);

DT_INST_FOREACH_STATUS_OKAY(FOLLOW_INST)
