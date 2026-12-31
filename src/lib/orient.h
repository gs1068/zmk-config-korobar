/*
 * 置き方の変換。 機器に頼らない純粋な関数（tests/unit で試す）。
 *
 *   玉（src/input_processor_orient.c）
 *     横置き・左手: 本体を 180° 回すので X・Y とも符号を返す
 *     縦置き: 本体を時計回りに 90° 回したとみて、画面の X = −本体の Y、画面の Y = 本体の X
 *   ボタン（src/kscan_filter.c）
 *     スイッチの位置 → 役割の位置。 横置き右手はそのまま、左手と縦置きは表で移す。
 *     縦置きで 2 つのスイッチが同じ役割を受け持つときは、数を数えて最初の押すと最後の離すだけ出す
 */
#pragma once

#include <stdbool.h>
#include <stdint.h>

/* 玉の相対移動の軸（INPUT_REL_X / INPUT_REL_Y）と値を、置き方に合わせて書き換える */
void orient_rel(uint8_t orient, uint16_t rel_x, uint16_t rel_y, uint16_t *code, int32_t *value);

/* スイッチの位置 pos の役割の位置 */
uint8_t orient_role(uint8_t orient, uint8_t pos, const uint8_t *left_hand, const uint8_t *vertical);

/* 役割の押す・離すを数える。 その役割の最初の押す・最後の離すなら真（出す） */
bool orient_role_count(uint8_t *count, uint8_t role, bool pressed);
