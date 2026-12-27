/*
 * KOROBAR の部品どうしで状態を知らせ合う（src/ の中だけで使う）。
 */
#pragma once

#include <stdbool.h>

/* ドラッグロックの左ボタンを押したままにしているか（LED 橙）。 長押しで「離せばロック」になった時点から真 */
void korobar_led_drag_lock(bool on);

/* 今の置き方（include/dt-bindings/korobar/orient.h の KOROBAR_ORIENT_*）。 src/behavior_orient.c */
#include <stdint.h>
uint8_t korobar_orient_get(void);
