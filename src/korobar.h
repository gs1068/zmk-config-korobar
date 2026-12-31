/*
 * KOROBAR の部品どうしで状態を知らせ合う（src/ の中だけで使う）。
 */
#pragma once

#include <stdbool.h>

#include <stdint.h>

/* 状態の LED（src/status_led.c）。 LED が無いファーム（連携の中央）では、呼ぶ側の __weak
 * の受け口が受ける */
/* ドラッグロックの左ボタンを押したままにしているか。 長押しで「離せばロック」になった時点から真 */
void korobar_led_drag_lock(bool on);
/* n 回点滅する（切り替えた番号を数で示す） */
void korobar_led_count(uint8_t n);
/* LED の点け方の設定が変わったら、すぐ決め直す */
void korobar_led_refresh(void);
/* 置き方を切り替えた（include/dt-bindings/korobar/orient.h の KOROBAR_ORIENT_*） */
void korobar_led_orient(uint8_t orient);
/* 寝る前に消し、もう点けない（src/sleep.c） */
void korobar_led_off(void);

/* スイッチの位置 pos（korobar.dtsi の KOROBAR_KEY_RCS の順）が押されているか。 src/kscan_filter.c
 */
bool korobar_kscan_pressed(uint8_t pos);

/* 寝る（ZMK の soft off）。 先に止める装置を止めてから zmk_pm_soft_off。 src/sleep.c */
int korobar_sleep_now(void);

/* 今の置き方（include/dt-bindings/korobar/orient.h の KOROBAR_ORIENT_*）。 src/behavior_orient.c */
uint8_t korobar_orient_get(void);

/*
 * 単体のファームのキーボードとのつながり（src/split_link.c）。
 * キーボード（ZMK の分割の中央）がつながって入力の事象を受ける用意ができている間だけ真。
 */
bool korobar_link_active(void);

/* 入力の事象をキーボードへ送る。 reg は include/dt-bindings/korobar/inputs.h の
   KOROBAR_SPLIT_INPUT。 つながっていなければ -ENOTCONN（呼ぶ側は手元の HID に回す） */
int korobar_link_report(uint8_t reg, uint8_t type, uint16_t code, int32_t value, bool sync);

/* つながった・離れたとき、手元の HID の状態と送った記録を消す（src/hid_forward.c） */
void korobar_hid_forward_reset(void);
/* つながりが変わって HID を消したとき、ドラッグロックも外す（LED も消す） */
void korobar_drag_lock_reset(void);

/* キーボードとつながった・離れた。 キーボード接続時の層を効かせる・外し、離れたら合わせた層も外す
   （src/behavior_follow_layer.c） */
void korobar_follow_layer_link(bool now);

/* キーボードの側: KOROBAR がいる・いなくなった（src/layer_sync.c） */
void korobar_layer_sync_present(bool now);

/* &korobar_link（src/behavior_link.c）から呼ぶ */
void korobar_link_pair(void);
void korobar_link_off(void);
void korobar_link_on(void);

/*
 * KOROBAR だけの設定（src/korobar_settings.c）。 専用の設定ページと DYA Studio から変え、KOROBAR
 * の中に残る。 値の範囲と既定は include/dt-bindings/korobar/settings.h。
 * 設定の仕組みが無いファーム（連携の中央）では既定を返す
 */
int32_t korobar_setting_get(uint8_t id);
/* 値を範囲に収めて書き、残す。 変わったら 0、同じなら 1、失敗は負 */
int korobar_setting_set(uint8_t id, int32_t value);
/* いまのつなぎ方（直接 / キーボードの子機）の値。 p は KOROBAR_P_* */
int32_t korobar_profile_get(uint8_t p);
/* いまのつなぎ方の値を、範囲の中で step だけ進める（端で止まる）。 新しい値を返す */
int32_t korobar_profile_step(uint8_t p, int32_t step);
