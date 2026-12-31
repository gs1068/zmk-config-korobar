/*
 * KOROBAR の部品どうしの受け渡し（src/ の中だけで使う）。
 *
 * 部品は Kconfig で入れたり外したりする。 外した部品の関数は、ここで何もしない static inline に
 * 置き換わるので、呼ぶ側は部品の有無を気にしない。
 */
#pragma once

#include <stdbool.h>
#include <stdint.h>

#include <zephyr/sys/util.h>

/* ---- 状態の LED（src/status_led.c） ---- */

#if IS_ENABLED(CONFIG_KOROBAR_STATUS_LED)
/* ドラッグロックの左ボタンを押したままにしているか。 長押しで「離せばロック」になった時点から真 */
void korobar_led_drag_lock(bool on);
/* n 回点滅する（切り替えた番号を数で示す） */
void korobar_led_count(uint8_t n);
/* 続く状態の点け方を決め直す（LED の設定が変わったときなど） */
void korobar_led_refresh(void);
/* 置き方を切り替えた。 count-orient なら番号の数だけ点滅する（右手 1・左手 2・縦置き 3） */
void korobar_led_orient(uint8_t orient);
/* 寝る前に消し、もう点けない */
void korobar_led_off(void);
#else
static inline void korobar_led_drag_lock(bool on) {}
static inline void korobar_led_count(uint8_t n) {}
static inline void korobar_led_refresh(void) {}
static inline void korobar_led_orient(uint8_t orient) {}
static inline void korobar_led_off(void) {}
#endif

/* ---- スイッチ（src/kscan_filter.c） ---- */

/* スイッチの位置 pos（korobar.dtsi の KOROBAR_KEY_RCS の順）が押されているか */
bool korobar_kscan_pressed(uint8_t pos);

/* ---- 寝る（src/sleep.c） ---- */

/* ZMK の soft off で寝る。 先に止める装置を止め、設定を書き切ってから。 2 度目からは -EALREADY */
int korobar_sleep_now(void);

/* ---- KOROBAR だけの設定（src/korobar_settings.c） ---- */

/*
 * 値の番号・範囲・既定は include/dt-bindings/korobar/settings.h。 専用の設定ページと DYA Studio
 * から変え、KOROBAR の中に残る。 読むのは手元の写しなので、入力の事象ごとに呼んでも軽い。
 */
int32_t korobar_setting_get(uint8_t id);
/* 値を範囲に収めて写し、少し後でまとめて残す。 変わったら 0、同じなら 1、番号が違えば -EINVAL */
int korobar_setting_set(uint8_t id, int32_t value);
/* 残していない値を今すぐ残す（寝る前） */
#if IS_ENABLED(CONFIG_KOROBAR_SETTINGS)
void korobar_settings_flush(void);
#else
static inline void korobar_settings_flush(void) {}
#endif
/* いまのつなぎ方（直接 / キーボードの子機）の値。 p は KOROBAR_P_* */
int32_t korobar_profile_get(uint8_t p);
/* いまのつなぎ方の値を、範囲の中で step だけ進める（端で止まる）。 新しい値を返す */
int32_t korobar_profile_step(uint8_t p, int32_t step);
/* 今の置き方（include/dt-bindings/korobar/orient.h の KOROBAR_ORIENT_*） */
uint8_t korobar_orient_get(void);

/* ---- キーボードとのつながり（src/split_link.c・src/hid_forward.c） ---- */

/*
 * キーボード（ZMK の分割の中央）がつながって、入力の事象を受ける用意ができている間だけ真。
 * つながりの部品が無いファームでは偽。 試験（tests/behavior/linked）は差し替えて真にする。
 */
bool korobar_link_active(void);

/* 直接つないでいるときの接続先（0 始まり・KOROBAR_HOST_COUNT 未満）。 玉の設定の組を選ぶ。
 * 試験（tests/behavior/hosts）は差し替えて時間で切り替える */
uint8_t korobar_active_host(void);

#if IS_ENABLED(CONFIG_KOROBAR_LINK)
/* 入力の事象をキーボードへ送る。 reg は include/dt-bindings/korobar/inputs.h の
   KOROBAR_SPLIT_INPUT。 つながっていなければ -ENOTCONN（呼ぶ側は手元の HID に回す） */
int korobar_link_report(uint8_t reg, uint8_t type, uint16_t code, int32_t value, bool sync);
/* &korobar_link（src/behavior_link.c）から呼ぶ */
void korobar_link_pair(void);
void korobar_link_off(void);
void korobar_link_on(void);
#endif

#if IS_ENABLED(CONFIG_KOROBAR_HID_FORWARD)
/* つながった・離れたとき、手元の HID の状態と送った記録を消す */
void korobar_hid_forward_reset(void);
#else
static inline void korobar_hid_forward_reset(void) {}
#endif

/* ---- behavior（src/behavior_*.c） ---- */

#if IS_ENABLED(CONFIG_KOROBAR_BEHAVIOR_DRAG_LOCK)
/* つながりが変わって HID を消したとき、ドラッグロックも外す（LED も消す） */
void korobar_drag_lock_reset(void);
#else
static inline void korobar_drag_lock_reset(void) {}
#endif

#if IS_ENABLED(CONFIG_KOROBAR_BEHAVIOR_FOLLOW_LAYER) && IS_ENABLED(CONFIG_KOROBAR_LINK)
/* キーボードとつながった・離れた。 キーボード接続時の層を効かせる・外し、離れたら合わせた層も外す */
void korobar_follow_layer_link(bool now);
#else
static inline void korobar_follow_layer_link(bool now) {}
#endif

/* ---- キーボードの側（src/layer_sync.c） ---- */

/* KOROBAR がいる・いなくなった（src/input_processor_hid_forward.c が、いる印の KEY で呼ぶ） */
void korobar_layer_sync_present(bool now);
