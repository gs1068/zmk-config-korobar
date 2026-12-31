/*
 * KOROBAR だけの設定（include/dt-bindings/korobar/settings.h）。
 *
 * ZMK の派生版の custom settings に「korobar」の名前で登録し、専用の設定ページ（web/）と DYA Studio
 * の設定の欄から USB か Bluetooth で変える。 値は KOROBAR の中に残る。
 *
 * 読む側は手元の写し（cache）を読む。 本体の操作（設定の層のつまみ・置き方）で変えた値は、
 * 写しをすぐ変え、フラッシュへは KOROBAR_SETTINGS_SAVE_DELAY_MS 後にまとめて書く
 * （つまみを回すたびに書かない・Bluetooth の受信の中で書かない）。 寝る前に書き切る。
 */
#include <errno.h>

#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>
#include <zephyr/sys/atomic.h>
#include <zephyr/sys/util.h>

#include <dt-bindings/korobar/orient.h>
#include <dt-bindings/korobar/settings.h>

#include "korobar.h"

#if IS_ENABLED(CONFIG_ZMK_BLE)
#include <zmk/ble.h>
#endif

LOG_MODULE_REGISTER(korobar_settings, CONFIG_ZMK_LOG_LEVEL);

/*
 * 番号・鍵（専用ページの web/src/korobar/settings.ts と同じ）・最小・最大・既定。
 * つなぎ方ごとの設定は、接続先 1 は鍵そのまま、接続先 2・3 は h2_・h3_、キーボードの子機は kb_ を
 * 付けて残す
 */
#define HOST_1(p) KOROBAR_SET_HOST(0, p)
#define HOST_2(p) KOROBAR_SET_HOST(1, p)
#define HOST_3(p) KOROBAR_SET_HOST(2, p)
BUILD_ASSERT(KOROBAR_HOST_COUNT == 3, "KOROBAR_SETTINGS_LIST の接続先の数と合わせる");

/* clang-format off */
#define KOROBAR_PROFILE_LIST(X, SLOT, PRE)                                  \
    X(SLOT(KOROBAR_P_SPEED),      PRE##speed,      25,  400,  100)          \
    X(SLOT(KOROBAR_P_ACCEL),      PRE##accel,      0,   100,  50)           \
    X(SLOT(KOROBAR_P_PRECISION),  PRE##precision,  10,  100,  33)           \
    X(SLOT(KOROBAR_P_KNOB_ACCEL), PRE##knob_accel, 0,   100,  50)           \
    X(SLOT(KOROBAR_P_DRAG_MS),    PRE##drag_ms,    200, 1000, 400)

#define KOROBAR_SETTINGS_LIST(X)                                            \
    X(KOROBAR_SET_ORIENT, orient, KOROBAR_ORIENT_RIGHT, KOROBAR_ORIENT_COUNT - 1, \
      KOROBAR_ORIENT_RIGHT)                                                 \
    X(KOROBAR_SET_LED, led, KOROBAR_LED_STATE_OFF, KOROBAR_LED_STATE_ON,    \
      KOROBAR_LED_STATE_PULSE)                                              \
    KOROBAR_PROFILE_LIST(X, HOST_1, )                                       \
    KOROBAR_PROFILE_LIST(X, HOST_2, h2_)                                    \
    KOROBAR_PROFILE_LIST(X, HOST_3, h3_)                                    \
    KOROBAR_PROFILE_LIST(X, KOROBAR_SET_LINKED, kb_)
/* clang-format on */

struct setting_range {
    int32_t min;
    int32_t max;
};

#define RANGE_ENTRY(_id, _key, _min, _max, _def) [_id] = {_min, _max},
#define DEFAULT_ENTRY(_id, _key, _min, _max, _def) [_id] = _def,
static const struct setting_range ranges[KOROBAR_SET_COUNT] = {KOROBAR_SETTINGS_LIST(RANGE_ENTRY)};
static int32_t cache[KOROBAR_SET_COUNT] = {KOROBAR_SETTINGS_LIST(DEFAULT_ENTRY)};

/* 写しを変えたが、まだ残していない番号（ビット） */
static atomic_t dirty;
BUILD_ASSERT(KOROBAR_SET_COUNT <= sizeof(atomic_val_t) * 8, "dirty のビットが足りない");

static int32_t clamp_value(uint8_t id, int32_t v) {
    return CLAMP(v, ranges[id].min, ranges[id].max);
}

int32_t korobar_setting_get(uint8_t id) { return id < KOROBAR_SET_COUNT ? cache[id] : 0; }

uint8_t korobar_orient_get(void) { return (uint8_t)korobar_setting_get(KOROBAR_SET_ORIENT); }

/* つながりの部品が無いファームではいつも直接。 tests/behavior/linked が差し替える */
__weak bool korobar_link_active(void) { return false; }

/* いまの接続先（0 始まり）。 Bluetooth が無いファームと、4 つ目からの接続先は接続先 1。
 * tests/behavior/hosts が差し替える */
__weak uint8_t korobar_active_host(void) {
#if IS_ENABLED(CONFIG_ZMK_BLE)
    const int i = zmk_ble_active_profile_index();
    return i >= 0 && i < KOROBAR_HOST_COUNT ? (uint8_t)i : 0;
#else
    return 0;
#endif
}

static uint8_t profile_slot(uint8_t p) {
    return korobar_link_active() ? KOROBAR_SET_LINKED(p)
                                 : KOROBAR_SET_HOST(korobar_active_host(), p);
}

/* つなぎ方ごとの設定の番号なら、その KOROBAR_P_*。 本体全体の設定なら -1 */
static int param_of(uint8_t id) {
    return id < KOROBAR_SET_GLOBAL_COUNT ? -1 : (id - KOROBAR_SET_GLOBAL_COUNT) % KOROBAR_P_COUNT;
}

int32_t korobar_profile_get(uint8_t p) { return p < KOROBAR_P_COUNT ? cache[profile_slot(p)] : 0; }

/* 値が変わったときに目に見える知らせ */
static void on_changed(uint8_t id, int32_t v) {
    if (id == KOROBAR_SET_ORIENT) {
        LOG_INF("置き方 %d", v);
        korobar_led_orient((uint8_t)v);
    } else if (id == KOROBAR_SET_LED) {
        /* 点けたまま・消すは次の決め直しを予約しないので、すぐ決め直す */
        korobar_led_refresh();
    } else if (param_of(id) == KOROBAR_P_ACCEL) {
        /* 0〜100 % を 1〜5 回の点滅で示す（設定の層でつまみを回したときの手応え） */
        LOG_INF("加速 %d%%", v);
        korobar_led_count((uint8_t)(1 + v / 25));
    }
}

/* 写しを変える。 変わったら真 */
static bool update_cache(uint8_t id, int32_t v, bool notify) {
    v = clamp_value(id, v);
    if (cache[id] == v) {
        return false;
    }
    cache[id] = v;
    if (notify) {
        on_changed(id, v);
    }
    return true;
}

#if IS_ENABLED(CONFIG_ZMK_CUSTOM_SETTINGS)

#include <zmk/event_manager.h>
#include <cormoran/zmk/custom_settings.h>

#if IS_ENABLED(CONFIG_ZMK_STUDIO_RPC)
#include <zmk/studio/custom.h>

/* 専用の設定ページ。 DYA Studio はこの URL を「開く」として出す。 localhost は web/ を手元で動かすとき */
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

static void persist(uint8_t id) {
    const int err = zmk_custom_setting_set_int32(settings[id], cache[id],
                                                 ZMK_CUSTOM_SETTING_WRITE_MODE_PERSIST);
    if (err < 0) {
        LOG_WRN("設定 %d を残せなかった (%d)", id, err);
    }
}

/* 残っている値（ページ・DYA Studio が書いた値・立ち上げで読んだ値）を写しに読む */
static void reload(uint8_t id, bool notify) {
    int32_t v;
    if (zmk_custom_setting_get_int32(settings[id], &v) == 0) {
        /* 外から書かれた値が勝つ。 まだ残していない本体の値は捨てる */
        atomic_clear_bit(&dirty, id);
        update_cache(id, v, notify);
    }
}

static int settings_listener(const zmk_event_t *eh) {
    const struct zmk_custom_setting_changed *ev = as_zmk_custom_setting_changed(eh);
    if (ev != NULL) {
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

static void persist(uint8_t id) { ARG_UNUSED(id); }

#endif

void korobar_settings_flush(void) {
    const atomic_val_t bits = atomic_set(&dirty, 0);
    for (uint8_t id = 0; id < KOROBAR_SET_COUNT; id++) {
        if (bits & BIT(id)) {
            persist(id);
        }
    }
}

static void save_cb(struct k_work *work) { korobar_settings_flush(); }
static K_WORK_DELAYABLE_DEFINE(save_work, save_cb);

int korobar_setting_set(uint8_t id, int32_t value) {
    if (id >= KOROBAR_SET_COUNT) {
        return -EINVAL;
    }
    if (!update_cache(id, value, true)) {
        return 1;
    }
    atomic_set_bit(&dirty, id);
    k_work_reschedule(&save_work, K_MSEC(CONFIG_KOROBAR_SETTINGS_SAVE_DELAY_MS));
    return 0;
}

int32_t korobar_profile_step(uint8_t p, int32_t step) {
    if (p >= KOROBAR_P_COUNT) {
        return 0;
    }
    const uint8_t id = profile_slot(p);
    korobar_setting_set(id, cache[id] + step);
    return cache[id];
}
