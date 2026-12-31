/*
 * キーボードとつながっている間、KOROBAR の HID の報告をキーボードへ回す（KOROBAR の側）。
 *
 * KOROBAR は連携中も自分のキーマップ・コンボ・behavior・玉の設定で解決する。 ZMK が HID の報告を
 * 送るところ（zmk_endpoint_send_report・zmk_endpoint_send_mouse_report）をリンカの --wrap で包み、
 * つながっている間はパソコンへ送らず、報告の差分を入力の事象にしてキーボードへ送る。 どのキー・
 * どの behavior でも、HID の報告になったものはそのまま届く。 事象の形は
 * include/dt-bindings/korobar/inputs.h、受けるのはキーボードの側の src/input_processor_hid_forward.c。
 *
 * KEY の事象にするのは、KOROBAR が離れたとき ZMK の input-split が押したままの KEY を離してくれる
 * から（CONFIG_ZMK_INPUT_SPLIT_MAX_TRACKED_KEYS 個まで）。
 */
#include <string.h>

#include <zephyr/input/input.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <zmk/endpoints.h>
#include <zmk/hid.h>

#include <dt-bindings/korobar/inputs.h>

#include "korobar.h"
#include "lib/key_set.h"

LOG_MODULE_REGISTER(korobar_hid_forward, CONFIG_ZMK_LOG_LEVEL);

/* 同時に押したまま送れるキーの数。 超えた分は送らない（ログを出す） */
#define MAX_KEYS 24
#define MODIFIER_BITS 8
#define MOUSE_BUTTONS 8

static K_MUTEX_DEFINE(lock);
static uint16_t sent_keys[MAX_KEYS];
static size_t sent_count;
static uint8_t sent_buttons;

static void report_key(uint16_t code, bool pressed, void *ctx) {
    ARG_UNUSED(ctx);
    korobar_link_report(KOROBAR_SPLIT_INPUT, INPUT_EV_KEY, code, pressed ? 1 : 0, true);
}

static void add(uint16_t *set, size_t *n, uint16_t code) {
    if (!key_set_add(set, n, MAX_KEYS, code)) {
        LOG_WRN("同時に押したキーが %d を超えた。 0x%04x を送らない", MAX_KEYS, code);
    }
}

/* 今の HID の報告で押されているキーを、送る番号の集まりにする */
static size_t current_keys(uint16_t *set) {
    size_t n = 0;
    const struct zmk_hid_keyboard_report_body *kb = &zmk_hid_get_keyboard_report()->body;
    for (int b = 0; b < MODIFIER_BITS; b++) {
        if (kb->modifiers & BIT(b)) {
            add(set, &n, KOROBAR_CODE_KEYBOARD | (KOROBAR_HID_MODIFIER_FIRST + b));
        }
    }
#if IS_ENABLED(CONFIG_ZMK_HID_REPORT_TYPE_NKRO)
    for (size_t i = 0; i < sizeof(kb->keys) * 8; i++) {
        if (kb->keys[i / 8] & BIT(i % 8)) {
            add(set, &n, KOROBAR_CODE_KEYBOARD | (i & KOROBAR_KEYBOARD_USAGE_MASK));
        }
    }
#else
    for (size_t i = 0; i < ARRAY_SIZE(kb->keys); i++) {
        if (kb->keys[i] != 0) {
            add(set, &n, KOROBAR_CODE_KEYBOARD | kb->keys[i]);
        }
    }
#endif
    const struct zmk_hid_consumer_report_body *cs = &zmk_hid_get_consumer_report()->body;
    for (size_t i = 0; i < ARRAY_SIZE(cs->keys); i++) {
        if (cs->keys[i] != 0) {
            add(set, &n, KOROBAR_CODE_CONSUMER | (cs->keys[i] & KOROBAR_CONSUMER_USAGE_MASK));
        }
    }
    return n;
}

static void forward_keys(void) {
    uint16_t now[MAX_KEYS];
    const size_t n = current_keys(now);
    key_set_diff(sent_keys, sent_count, now, n, report_key, NULL);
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
    /* 最後に送る軸に sync を付ける */
    int last = -1;
    for (int i = 0; i < (int)ARRAY_SIZE(rel); i++) {
        if (rel[i].value != 0) {
            last = i;
        }
    }
    const uint8_t changed = m->buttons ^ sent_buttons;
    for (int b = 0; b < MOUSE_BUTTONS; b++) {
        if (changed & BIT(b)) {
            report_key(INPUT_BTN_0 + b, m->buttons & BIT(b), NULL);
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

/* リンカの --wrap で ZMK の送り口と差し替える（CMakeLists.txt） */
int __real_zmk_endpoint_send_report(uint16_t usage_page);
int __real_zmk_endpoint_send_mouse_report(void);
int __wrap_zmk_endpoint_send_report(uint16_t usage_page);
int __wrap_zmk_endpoint_send_mouse_report(void);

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

void korobar_hid_forward_reset(void) {
    k_mutex_lock(&lock, K_FOREVER);
    /* 手元の HID の状態を消してパソコンへも離し、送った記録を空にする */
    zmk_endpoint_clear_reports();
    zmk_hid_mouse_clear();
    __real_zmk_endpoint_send_mouse_report();
    sent_count = 0;
    sent_buttons = 0;
    k_mutex_unlock(&lock);
    korobar_drag_lock_reset();
}
