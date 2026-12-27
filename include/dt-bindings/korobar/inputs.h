/*
 * 連携のとき、KOROBAR がキーボードへ送る入力の番号。
 * 周辺（KOROBAR）と中央（使い手のキーボード）で同じ値を使う。
 */
#pragma once

#include <zephyr/dt-bindings/input/input-event-codes.h>

/* input-split の reg。 使い手のキーボードの他の input-split と重ならない大きめの番号にする。
   玉・ボタン・つまみを 1 つの reg（GATT の特性 1 つ）にまとめて送る。 ZMK の中央は周辺の入力の特性の
   CCC を Read By Type で探すので、1 つの周辺に特性が 2 つ以上あると 2 つ目の CCC を CPF と読み違え、
   1 つ目しか購読しない（BabbleSim で確かめた） */
#define KOROBAR_SPLIT_INPUT 20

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
