/*
 * キーボードとつながっている間、KOROBAR の HID の報告をキーボードへ回す（KOROBAR の側）。
 *
 * KOROBAR は連携中も自分のキーマップ・コンボ・behavior・玉の設定（DYA Studio
 * で変えたもの）で解決する。 ZMK が HID
 * の報告を送るところ（zmk_endpoint_send_report・zmk_endpoint_send_mouse_report）をリンカの
 * --wrap で包み、つながっている間はパソコンへ送らず、報告の差分を入力の事象にしてキーボードへ送る。
 * どのキー・どの behavior でも、HID
 * の報告になったものはそのまま届く（使い手ごとの設定は要らない）。
 *
 *   マウス: ボタン → INPUT_EV_KEY の INPUT_BTN_0 + n（押す 1・離す 0）
 *           移動・スクロール → INPUT_EV_REL の REL_X・REL_Y・REL_WHEEL・REL_HWHEEL（最後に sync）
 *   キー:   キーボードのページ（0x07・修飾キー 0xE0〜0xE7 を含む）→ INPUT_EV_KEY の
 * KOROBAR_CODE_KEYBOARD | 用途 コンシューマーのページ（0x0C）→ INPUT_EV_KEY の
 * KOROBAR_CODE_CONSUMER | 用途（0x000〜0xFFF） （include/dt-bindings/korobar/inputs.h。
 * 受けるのはキーボードの側の src/input_processor_hid_forward.c）
 *
 * KEY の事象にするのは、KOROBAR が離れたとき ZMK の input-split が押したままの KEY
 * を離してくれるから （CONFIG_ZMK_INPUT_SPLIT_MAX_TRACKED_KEYS 個まで）。
 */
#include <zephyr/kernel.h>
#include <zephyr/input/input.h>
#include <zephyr/logging/log.h>

#include <zmk/endpoints.h>
#include <zmk/hid.h>
#include <dt-bindings/zmk/hid_usage_pages.h>

#include <dt-bindings/korobar/inputs.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_hid_forward, CONFIG_ZMK_LOG_LEVEL);

#define MAX_KEYS 24

static K_MUTEX_DEFINE(lock);
static uint16_t sent_keys[MAX_KEYS];
static size_t sent_count;
static uint8_t sent_buttons;

static void report_key(uint16_t code, bool pressed) {
    korobar_link_report(KOROBAR_SPLIT_INPUT, INPUT_EV_KEY, code, pressed ? 1 : 0, true);
}

static bool contains(const uint16_t *set, size_t n, uint16_t code) {
    for (size_t i = 0; i < n; i++) {
        if (set[i] == code) {
            return true;
        }
    }
    return false;
}

static void add(uint16_t *set, size_t *n, uint16_t code) {
    if (code != 0 && *n < MAX_KEYS && !contains(set, *n, code)) {
        set[(*n)++] = code;
    }
}

/* 今の HID の報告で押されているキーを、送る番号の集まりにする */
static size_t current_keys(uint16_t *set) {
    size_t n = 0;
    const struct zmk_hid_keyboard_report_body *kb = &zmk_hid_get_keyboard_report()->body;
    for (int b = 0; b < 8; b++) {
        if (kb->modifiers & BIT(b)) {
            add(set, &n, KOROBAR_CODE_KEYBOARD | (0xE0 + b));
        }
    }
#if IS_ENABLED(CONFIG_ZMK_HID_REPORT_TYPE_NKRO)
    for (size_t i = 0; i < sizeof(kb->keys) * 8; i++) {
        if (kb->keys[i / 8] & BIT(i % 8)) {
            add(set, &n, KOROBAR_CODE_KEYBOARD | (i & 0xFF));
        }
    }
#else
    for (size_t i = 0; i < ARRAY_SIZE(kb->keys); i++) {
        add(set, &n, kb->keys[i] ? (KOROBAR_CODE_KEYBOARD | kb->keys[i]) : 0);
    }
#endif
    const struct zmk_hid_consumer_report_body *cs = &zmk_hid_get_consumer_report()->body;
    for (size_t i = 0; i < ARRAY_SIZE(cs->keys); i++) {
        add(set, &n, cs->keys[i] ? (KOROBAR_CODE_CONSUMER | (cs->keys[i] & 0x0FFF)) : 0);
    }
    return n;
}

static void forward_keys(void) {
    uint16_t now[MAX_KEYS];
    size_t n = current_keys(now);
    for (size_t i = 0; i < sent_count; i++) {
        if (!contains(now, n, sent_keys[i])) {
            report_key(sent_keys[i], false);
        }
    }
    for (size_t i = 0; i < n; i++) {
        if (!contains(sent_keys, sent_count, now[i])) {
            report_key(now[i], true);
        }
    }
    memcpy(sent_keys, now, n * sizeof(now[0]));
    sent_count = n;
}

static void forward_mouse(void) {
    const struct zmk_hid_mouse_report_body *m = &zmk_hid_get_mouse_report()->body;
    const struct {
        uint16_t code;
        int16_t value;
    } rel[] = {
        {INPUT_REL_X, m->d_x},
        {INPUT_REL_Y, m->d_y},
        {INPUT_REL_WHEEL, m->d_scroll_y},
        {INPUT_REL_HWHEEL, m->d_scroll_x},
    };
    int last = -1;
    for (int i = 0; i < ARRAY_SIZE(rel); i++) {
        if (rel[i].value != 0) {
            last = i;
        }
    }
    uint8_t changed = m->buttons ^ sent_buttons;
    for (int b = 0; b < 8; b++) {
        if (changed & BIT(b)) {
            report_key(INPUT_BTN_0 + b, m->buttons & BIT(b));
        }
    }
    sent_buttons = m->buttons;
    for (int i = 0; i <= last; i++) {
        if (rel[i].value != 0) {
            korobar_link_report(KOROBAR_SPLIT_INPUT, INPUT_EV_REL, rel[i].code, rel[i].value,
                                i == last);
        }
    }
}

int __real_zmk_endpoint_send_report(uint16_t usage_page);
int __real_zmk_endpoint_send_mouse_report(void);

int __wrap_zmk_endpoint_send_report(uint16_t usage_page) {
    if (!korobar_link_active()) {
        return __real_zmk_endpoint_send_report(usage_page);
    }
    k_mutex_lock(&lock, K_FOREVER);
    forward_keys();
    k_mutex_unlock(&lock);
    return 0;
}

int __wrap_zmk_endpoint_send_mouse_report(void) {
    if (!korobar_link_active()) {
        return __real_zmk_endpoint_send_mouse_report();
    }
    k_mutex_lock(&lock, K_FOREVER);
    forward_mouse();
    k_mutex_unlock(&lock);
    return 0;
}

/* つながった・離れたとき（src/split_link.c）。 手元の HID
 * の状態を消してパソコンへも離し、送った記録を空にする */
void korobar_hid_forward_reset(void) {
    k_mutex_lock(&lock, K_FOREVER);
    zmk_endpoint_clear_reports();
    zmk_hid_mouse_clear();
    __real_zmk_endpoint_send_mouse_report();
    sent_count = 0;
    sent_buttons = 0;
    k_mutex_unlock(&lock);
    korobar_drag_lock_reset();
}

/* ドラッグロックが無いファームの代わり */
__weak void korobar_drag_lock_reset(void) {}
