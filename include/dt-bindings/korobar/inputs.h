/*
 * 連携のとき、KOROBAR がキーボードへ送る入力の事象の約束事。
 * KOROBAR（src/hid_forward.c・src/split_link.c）とキーボード（src/input_processor_hid_forward.c）で
 * 同じ値を使う。
 *
 *   マウスのボタン    INPUT_EV_KEY  INPUT_BTN_0 + n                1 押す・0 離す
 *   移動・スクロール  INPUT_EV_REL  REL_X・REL_Y・REL_WHEEL・REL_HWHEEL
 *   キー              INPUT_EV_KEY  KOROBAR_CODE_KEYBOARD | 用途   用途 0x00〜0xFF（修飾キー 0xE0〜0xE7 を含む）
 *                                   KOROBAR_CODE_CONSUMER | 用途   用途 0x000〜0xFFF
 *   いる印            INPUT_EV_KEY  KOROBAR_CODE_PRESENT           つながっている間 1。 離れると ZMK が 0 を出す
 */
#pragma once

#include <zephyr/dt-bindings/input/input-event-codes.h>

/* input-split の reg。 使い手のキーボードの他の input-split と重ならない大きめの番号にする。
   全部を 1 つの reg（GATT の特性 1 つ）で送る。 ZMK の中央は周辺の入力の特性の CCC を Read By Type
   で探すので、1 つの周辺に特性が 2 つ以上あると 2 つ目の CCC を CPF と読み違え、1 つ目しか
   購読しない（BabbleSim で確かめた） */
#define KOROBAR_SPLIT_INPUT 20

/* キーの番号の範囲。 Linux の入力の番号（〜0x2FF）と重ならない上の方を使う。 KEY の事象にするのは、
   KOROBAR が離れたとき ZMK の input-split が押したままの KEY を離すから */
#define KOROBAR_CODE_KEYBOARD 0xE000
#define KOROBAR_CODE_CONSUMER 0xC000
#define KOROBAR_CODE_PAGE_MASK 0xF000
#define KOROBAR_CODE_PRESENT 0xFFF0

/* 番号の中の用途の幅 */
#define KOROBAR_KEYBOARD_USAGE_MASK 0x00FF
#define KOROBAR_CONSUMER_USAGE_MASK 0x0FFF
/* HID の修飾キーの用途（左 Ctrl）。 報告の修飾のビット b は用途 0xE0 + b */
#define KOROBAR_HID_MODIFIER_FIRST 0xE0
