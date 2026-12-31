/*
 * KOROBAR だけの設定の番号・範囲・既定（src/korobar_settings.c）。
 * 専用の設定ページ（web/）も同じ番号と範囲を持つ。 値はどれも korobar の policy.operation
 * の【暫定】に合わせた仮の値で、実機で詰める。
 *
 * 本体全体に効く設定と、つなぎ方ごとに持つ設定がある。 つなぎ方は、直接つないだ接続先 1〜3
 * （KOROBAR_HOST_COUNT）と、キーボードの子機の 4 組。 つなぎ方ごとの設定は KOROBAR_P_* の番号を
 * KOROBAR_SET_HOST() か KOROBAR_SET_LINKED() に通して引く。 読む側は korobar_profile_get(KOROBAR_P_*)
 * で、いまのつなぎ方の値を読む。 USB でつないでいる間は、選んでいる接続先の値を使う。
 */
#pragma once

/* ---- 本体全体 ---- */

/* 置き方（include/dt-bindings/korobar/orient.h の KOROBAR_ORIENT_*） */
#define KOROBAR_SET_ORIENT 0
/* 続く状態（ドラッグロック・玉スクロール・精密）の LED。
 * 0 消す・1 控えめ（2 秒ごとに 0.1 秒）・2 点けたまま */
#define KOROBAR_SET_LED 1

/* ---- つなぎ方ごと（どれも 1 刻みの無段階） ---- */

/* 玉の速さ（%・25〜400）。 加速の曲線ぜんたいと精密モードに掛かる */
#define KOROBAR_P_SPEED 0
/* 玉の加速の強さ（%・0〜100）。 0 で加速なし、50 で dtsi の曲線のまま、100 で上げ幅が 2 倍 */
#define KOROBAR_P_ACCEL 1
/* 精密モードの速さ（%・10〜100）。 加速を切り、玉の速さのこの割合で動く */
#define KOROBAR_P_PRECISION 2
/* つまみの加速の強さ（%・0〜100）。
 * 0 で加速なし、50 で dtsi の max-factor のまま、100 で上げ幅が 2 倍 */
#define KOROBAR_P_KNOB_ACCEL 3
/* ドラッグロックに入る長押しの時間（ms・200〜1000） */
#define KOROBAR_P_DRAG_MS 4
#define KOROBAR_P_COUNT 5

#define KOROBAR_SET_GLOBAL_COUNT 2
/* 設定を分けて覚える接続先の数（&korobar_host の count と同じ）。 4 つ目からは接続先 1 の値 */
#define KOROBAR_HOST_COUNT 3
/* 直接つないだ接続先 h（0 始まり）のとき */
#define KOROBAR_SET_HOST(h, p) (KOROBAR_SET_GLOBAL_COUNT + (h) * KOROBAR_P_COUNT + (p))
/* キーボードの子機のとき */
#define KOROBAR_SET_LINKED(p) KOROBAR_SET_HOST(KOROBAR_HOST_COUNT, p)
#define KOROBAR_SET_COUNT KOROBAR_SET_LINKED(KOROBAR_P_COUNT)

#define KOROBAR_LED_STATE_OFF 0
#define KOROBAR_LED_STATE_PULSE 1
#define KOROBAR_LED_STATE_ON 2

/* &korobar_set の 2 つ目の値: いまのつなぎ方の値を、この幅だけ上げる・下げる */
#define KOROBAR_SET_UP 10
#define KOROBAR_SET_DOWN (-10)

/* &zip_accel の値: ふつう（加速の曲線）・精密（加速を切って KOROBAR_P_PRECISION の割合） */
#define KOROBAR_ACCEL_MODE_NORMAL 0
#define KOROBAR_ACCEL_MODE_PRECISION 1
