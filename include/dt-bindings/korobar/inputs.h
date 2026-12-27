/*
 * 連携のとき、KOROBAR がキーボードへ送る入力の番号。
 * 周辺（KOROBAR）と中央（使い手のキーボード）で同じ値を使う。
 */
#pragma once

#include <zephyr/dt-bindings/input/input-event-codes.h>

/* input-split の reg。 使い手のキーボードの他の input-split と重ならない大きめの番号にする */
#define KOROBAR_SPLIT_BALL 20
#define KOROBAR_SPLIT_BUTTONS 21
#define KOROBAR_SPLIT_KNOB 22

/* ボタンの入力の番号。 左右クリックと戻る／進むは ZMK がそのままマウスのボタンとして扱う */
#define KOROBAR_LEFT INPUT_BTN_0
#define KOROBAR_RIGHT INPUT_BTN_1
#define KOROBAR_BACK INPUT_BTN_3
#define KOROBAR_FORWARD INPUT_BTN_4
#define KOROBAR_NEAR_L INPUT_BTN_5
#define KOROBAR_NEAR_R INPUT_BTN_6
#define KOROBAR_FAR_L INPUT_BTN_7
#define KOROBAR_FAR_R INPUT_BTN_8
#define KOROBAR_FAR_BACK INPUT_BTN_9
#define KOROBAR_FAR_FORWARD INPUT_BTN_A
