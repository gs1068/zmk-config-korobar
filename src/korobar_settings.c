/*
 * KOROBAR だけの設定（include/dt-bindings/korobar/settings.h）。
 *
 * ZMK の派生版の custom settings に「korobar」の名前で登録し、専用の設定ページ（web/）と DYA Studio
 * の 設定の欄から USB か Bluetooth で変える。 値は KOROBAR の中に残る。 読む側は
 * korobar_setting_get で 手元の写しを読む（入力の事象ごとに呼んでも軽い）。
 */
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>
#include <zephyr/sys/util.h>

#include <dt-bindings/korobar/orient.h>
#include <dt-bindings/korobar/settings.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_settings, CONFIG_ZMK_LOG_LEVEL);

/*
 * 番号・鍵（専用ページの web/src/korobar/settings.ts と同じ）・最小・最大・既定。
 * つなぎ方ごとの設定は、直接は鍵そのまま、キーボードの子機は鍵に kb_ を付けて残す
 */
#define KOROBAR_PROFILE_LIST(X, SLOT, PRE)                                                         \
    X(SLOT(KOROBAR_P_SPEED), PRE##speed, 25, 400, 100)                                             \
    X(SLOT(KOROBAR_P_ACCEL), PRE##accel, 0, 100, 50)                                               \
    X(SLOT(KOROBAR_P_PRECISION), PRE##precision, 10, 100, 33)                                      \
    X(SLOT(KOROBAR_P_KNOB_ACCEL), PRE##knob_accel, 0, 100, 50)                                     \
    X(SLOT(KOROBAR_P_DRAG_MS), PRE##drag_ms, 200, 1000, 400)

#define KOROBAR_SETTINGS_LIST(X)                                                                   \
    X(KOROBAR_SET_ORIENT, orient, KOROBAR_ORIENT_RIGHT, KOROBAR_ORIENT_COUNT - 1,                  \
      KOROBAR_ORIENT_RIGHT)                                                                        \
    X(KOROBAR_SET_LED, led, KOROBAR_LED_STATE_OFF, KOROBAR_LED_STATE_ON, KOROBAR_LED_STATE_PULSE)  \
    KOROBAR_PROFILE_LIST(X, KOROBAR_SET_DIRECT, )                                                  \
    KOROBAR_PROFILE_LIST(X, KOROBAR_SET_LINKED, kb_)

struct korobar_setting_range {
    int32_t min;
    int32_t max;
};

#define RANGE_ENTRY(_id, _key, _min, _max, _def) [_id] = {_min, _max},
#define CACHE_ENTRY(_id, _key, _min, _max, _def) [_id] = _def,
static const struct korobar_setting_range ranges[KOROBAR_SET_COUNT] = {
    KOROBAR_SETTINGS_LIST(RANGE_ENTRY)};
static int32_t cache[KOROBAR_SET_COUNT] = {KOROBAR_SETTINGS_LIST(CACHE_ENTRY)};

static int32_t clamp_value(uint8_t id, int32_t v) {
    return CLAMP(v, ranges[id].min, ranges[id].max);
}

int32_t korobar_setting_get(uint8_t id) { return id < KOROBAR_SET_COUNT ? cache[id] : 0; }

/* キーボードとのつながりが無いファーム（連携の中央）ではいつも直接 */
__weak bool korobar_link_active(void) { return false; }

static uint8_t profile_slot(uint8_t p) {
    return korobar_link_active() ? KOROBAR_SET_LINKED(p) : KOROBAR_SET_DIRECT(p);
}

int32_t korobar_profile_get(uint8_t p) { return p < KOROBAR_P_COUNT ? cache[profile_slot(p)] : 0; }

/* LED が無いとき（数で示さないとき）の受け口 */
__weak void korobar_led_orient(uint8_t v) {}
__weak void korobar_led_count(uint8_t n) {}
__weak void korobar_led_refresh(void) {}

/* 値が変わったときに目に見える知らせ。 置き方と加速の段は、その番号の数だけ LED を点滅させる */
static void on_changed(uint8_t id, int32_t v) {
    switch (id) {
    case KOROBAR_SET_ORIENT:
        LOG_INF("置き方 %d", v);
        korobar_led_orient((uint8_t)v);
        break;
    case KOROBAR_SET_DIRECT(KOROBAR_P_ACCEL):
    case KOROBAR_SET_LINKED(KOROBAR_P_ACCEL):
        /* 0〜100 % を 1〜5 回の点滅で示す（設定の層でつまみを回したときの手応え） */
        LOG_INF("加速 %d%%", v);
        korobar_led_count((uint8_t)(1 + v / 25));
        break;
    case KOROBAR_SET_LED:
        /* 点けたまま・消すは次の決め直しを予約しないので、すぐ決め直す */
        korobar_led_refresh();
        break;
    default:
        break;
    }
}

static void update_cache(uint8_t id, int32_t v, bool notify) {
    v = clamp_value(id, v);
    if (cache[id] == v) {
        return;
    }
    cache[id] = v;
    if (notify) {
        on_changed(id, v);
    }
}

#if IS_ENABLED(CONFIG_ZMK_CUSTOM_SETTINGS)

#include <zmk/event_manager.h>
#include <cormoran/zmk/custom_settings.h>

#if IS_ENABLED(CONFIG_ZMK_STUDIO_RPC)
#include <zmk/studio/custom.h>

/* 専用の設定ページ。 DYA Studio はこの URL を「開く」として出す。 localhost は web/
 * を手元で動かすとき */
static struct zmk_rpc_custom_subsystem_meta korobar_meta = {
    ZMK_RPC_CUSTOM_SUBSYSTEM_UI_URLS("https://gs1068.github.io/zmk-config-korobar/",
                                     "http://localhost:5173"),
    .security = ZMK_STUDIO_RPC_HANDLER_UNSECURED,
};

/* 読み書きは custom settings の RPC が受ける。 ここに自分の要求は無い */
static bool korobar_handle_request(const zmk_custom_CallRequest *req, pb_callback_t *res) {
    ARG_UNUSED(req);
    ARG_UNUSED(res);
    return false;
}

ZMK_RPC_CUSTOM_SUBSYSTEM(korobar, &korobar_meta, korobar_handle_request);
#endif

#define SETTING_DEFINE(_id, _key, _min, _max, _def)                                                \
    ZMK_CUSTOM_SETTING_DEFINE(                                                                     \
        korobar_setting_##_key, "korobar", #_key, ZMK_CUSTOM_SETTING_VALUE_TYPE_INT32,             \
        ZMK_CUSTOM_SETTING_VALUE_INT32(_def), ZMK_CUSTOM_SETTING_CONFIDENTIALITY_RPC_PUBLIC,       \
        ZMK_CUSTOM_SETTING_PERMISSION_UNSECURE, ZMK_CUSTOM_SETTING_PERMISSION_UNSECURE,            \
        ZMK_CUSTOM_SETTING_RANGE_INT32(_min, _max));
KOROBAR_SETTINGS_LIST(SETTING_DEFINE)

#define SETTING_PTR(_id, _key, _min, _max, _def) [_id] = &korobar_setting_##_key,
static const struct zmk_custom_setting *const settings[KOROBAR_SET_COUNT] = {
    KOROBAR_SETTINGS_LIST(SETTING_PTR)};

static void reload(uint8_t id, bool notify) {
    int32_t v;
    if (zmk_custom_setting_get_int32(settings[id], &v) == 0) {
        update_cache(id, v, notify);
    }
}

int korobar_setting_set(uint8_t id, int32_t value) {
    if (id >= KOROBAR_SET_COUNT) {
        return -EINVAL;
    }
    value = clamp_value(id, value);
    if (value == cache[id]) {
        return 1;
    }
    int err =
        zmk_custom_setting_set_int32(settings[id], value, ZMK_CUSTOM_SETTING_WRITE_MODE_PERSIST);
    if (err < 0) {
        LOG_WRN("設定 %d を残せなかった (%d)", id, err);
        return err;
    }
    /* 書いた知らせ（zmk_custom_setting_changed）でも写すが、すぐ読む側のために先に写す */
    update_cache(id, value, true);
    return 0;
}

static int settings_listener(const zmk_event_t *eh) {
    const struct zmk_custom_setting_changed *ev = as_zmk_custom_setting_changed(eh);
    if (ev) {
        for (uint8_t id = 0; id < KOROBAR_SET_COUNT; id++) {
            if (ev->setting == settings[id]) {
                reload(id, true);
            }
        }
        return ZMK_EV_EVENT_BUBBLE;
    }
    if (as_zmk_custom_settings_initialized(eh)) {
        /* 立ち上げで残っていた値を読む。 知らせ（LED）は出さない */
        for (uint8_t id = 0; id < KOROBAR_SET_COUNT; id++) {
            reload(id, false);
        }
    }
    return ZMK_EV_EVENT_BUBBLE;
}

ZMK_LISTENER(korobar_settings, settings_listener);
ZMK_SUBSCRIPTION(korobar_settings, zmk_custom_setting_changed);
ZMK_SUBSCRIPTION(korobar_settings, zmk_custom_settings_initialized);

#else /* 設定の仕組みが無いファーム: 手元だけで持ち、残さない */

int korobar_setting_set(uint8_t id, int32_t value) {
    if (id >= KOROBAR_SET_COUNT) {
        return -EINVAL;
    }
    value = clamp_value(id, value);
    if (value == cache[id]) {
        return 1;
    }
    update_cache(id, value, true);
    return 0;
}

#endif

int32_t korobar_profile_step(uint8_t p, int32_t step) {
    if (p >= KOROBAR_P_COUNT) {
        return 0;
    }
    const uint8_t id = profile_slot(p);
    korobar_setting_set(id, cache[id] + step);
    return cache[id];
}
