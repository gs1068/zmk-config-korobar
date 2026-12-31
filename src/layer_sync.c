#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>
#include <zmk/event_manager.h>
#include <zmk/events/layer_state_changed.h>
#include <zmk/events/position_state_changed.h>
#include <zmk/keymap.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_layer_sync, CONFIG_ZMK_LOG_LEVEL);

#define FOLLOW_NODE DT_INST(0, korobar_behavior_follow_layer)
BUILD_ASSERT(DT_NODE_EXISTS(FOLLOW_NODE), "dts/korobar/central.dtsi の korobar_klayer が要る");

static bool present;
static bool force;
static int last_sent = -1;

static void sync_cb(struct k_work *work) {
    if (!present) {
        return;
    }
    int layer = zmk_keymap_highest_layer_active();
    if (!force && layer == last_sent) {
        return;
    }
    force = false;
    last_sent = layer;
    struct zmk_behavior_binding binding = {
        .behavior_dev = DEVICE_DT_NAME(FOLLOW_NODE),
        .param1 = layer,
    };
    struct zmk_behavior_binding_event event = {
        .position = 0,
        .timestamp = k_uptime_get(),
#if IS_ENABLED(CONFIG_ZMK_SPLIT)
        .source = ZMK_POSITION_STATE_CHANGE_SOURCE_LOCAL,
#endif
    };
    LOG_DBG("KOROBAR へ層 %d を送る", layer);
    zmk_behavior_invoke_binding(&binding, event, true);
    zmk_behavior_invoke_binding(&binding, event, false);
}

static K_WORK_DEFINE(sync_work, sync_cb);

void korobar_layer_sync_present(bool now) {
    present = now;
    if (now) {
        force = true;
        k_work_submit(&sync_work);
    }
}

static int on_layer(const zmk_event_t *eh) {
    k_work_submit(&sync_work);
    return ZMK_EV_EVENT_BUBBLE;
}

ZMK_LISTENER(korobar_layer_sync, on_layer);
ZMK_SUBSCRIPTION(korobar_layer_sync, zmk_layer_state_changed);
