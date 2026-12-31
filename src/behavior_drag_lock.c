/*
 * ドラッグロック（dts/bindings/korobar,behavior-drag-lock.yaml）。
 *
 *   押す        → すぐ bindings を押す（ふつうのクリックとドラッグは遅れない）
 *   長押しの時間（KOROBAR の設定）経つ → 玉が動いていなければ「離せばロック」にする（LED 橙）
 *   離す        → ロックなら押したまま。 そうでなければ離す
 *   ロック中に押す → 離す（その次の離すは捨てる）
 *
 * 玉の動きは全部の入力装置の REL_X / REL_Y で見る（連携の中央では input-split の先の玉）。
 */
#define DT_DRV_COMPAT korobar_behavior_drag_lock

#include <stdlib.h>

#include <zephyr/device.h>
#include <zephyr/input/input.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>
#include <zmk/keymap.h>

#include "korobar.h"

#include <dt-bindings/korobar/settings.h>

LOG_MODULE_REGISTER(korobar_drag_lock, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) <= 1, "korobar,behavior-drag-lock は 1 個だけ");

enum drag_state {
    DRAG_IDLE,
    DRAG_HELD,   /* 押している。 長押しになっていない、または玉が動いた */
    DRAG_ARMED,  /* 押している。 離せばロック */
    DRAG_LOCKED, /* 離したが押したまま */
    DRAG_UNLOCKING, /* ロック中に押して離した。 次の離すを捨てる */
};

struct drag_lock_config {
    struct zmk_behavior_binding binding;
    int32_t move_threshold;
};

static const struct drag_lock_config *cfg;
static enum drag_state state;
static atomic_t moved;

/* 玉の動きを足す。 入力のスレッドで呼ばれる */
static void on_input(struct input_event *evt, void *user_data) {
    if (evt->type == INPUT_EV_REL && (evt->code == INPUT_REL_X || evt->code == INPUT_REL_Y)) {
        atomic_add(&moved, abs(evt->value));
    }
}
INPUT_CALLBACK_DEFINE(NULL, on_input, NULL);

static bool ball_moved(void) { return atomic_get(&moved) > cfg->move_threshold; }

static void arm(struct k_work *work) {
    if (state == DRAG_HELD && !ball_moved()) {
        state = DRAG_ARMED;
        korobar_led_drag_lock(true);
    }
}
static K_WORK_DELAYABLE_DEFINE(arm_work, arm);

static int drag_lock_pressed(struct zmk_behavior_binding *binding,
                             struct zmk_behavior_binding_event event) {
    if (state == DRAG_LOCKED) {
        state = DRAG_UNLOCKING;
        korobar_led_drag_lock(false);
        return zmk_behavior_invoke_binding(&cfg->binding, event, false);
    }
    atomic_set(&moved, 0);
    state = DRAG_HELD;
    k_work_reschedule(&arm_work, K_MSEC(korobar_profile_get(KOROBAR_P_DRAG_MS)));
    return zmk_behavior_invoke_binding(&cfg->binding, event, true);
}

static int drag_lock_released(struct zmk_behavior_binding *binding,
                              struct zmk_behavior_binding_event event) {
    k_work_cancel_delayable(&arm_work);
    switch (state) {
    case DRAG_ARMED:
        if (!ball_moved()) {
            state = DRAG_LOCKED;
            return ZMK_BEHAVIOR_OPAQUE;
        }
        korobar_led_drag_lock(false);
        break;
    case DRAG_HELD:
        break;
    default:
        state = DRAG_IDLE;
        return ZMK_BEHAVIOR_OPAQUE;
    }
    state = DRAG_IDLE;
    return zmk_behavior_invoke_binding(&cfg->binding, event, false);
}

static const struct behavior_driver_api drag_lock_api = {
    .binding_pressed = drag_lock_pressed,
    .binding_released = drag_lock_released,
#if IS_ENABLED(CONFIG_ZMK_BEHAVIOR_METADATA)
    .get_parameter_metadata = zmk_behavior_get_empty_param_metadata,
#endif
};

static int drag_lock_init(const struct device *dev) {
    cfg = dev->config;
    return 0;
}

void korobar_drag_lock_reset(void) {
    k_work_cancel_delayable(&arm_work);
    if (state == DRAG_ARMED || state == DRAG_LOCKED) {
        korobar_led_drag_lock(false);
    }
    /* 押したままなら、離したときは何も送らない（HID はもう消えている） */
    state = state == DRAG_HELD || state == DRAG_ARMED ? DRAG_UNLOCKING : DRAG_IDLE;
}

/* LED が無いとき（連携の中央）の受け口 */
__weak void korobar_led_drag_lock(bool on) {}

#define DRAG_LOCK_INST(n)                                                                          \
    static const struct drag_lock_config drag_lock_config_##n = {                                  \
        .binding = ZMK_KEYMAP_EXTRACT_BINDING(0, DT_DRV_INST(n)),                                  \
        .move_threshold = DT_INST_PROP(n, move_threshold),                                         \
    };                                                                                             \
    BEHAVIOR_DT_INST_DEFINE(n, drag_lock_init, NULL, NULL, &drag_lock_config_##n, POST_KERNEL,     \
                            CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &drag_lock_api);

DT_INST_FOREACH_STATUS_OKAY(DRAG_LOCK_INST)
