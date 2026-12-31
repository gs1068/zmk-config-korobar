/*
 * 玉スクロールの軸の固定（src/input_processor_axis_snap.c）。 機器に頼らない純粋な関数
 * （tests/unit で試す）。
 *
 * 止まってから動き始めた量が threshold に届くまでは送らずに貯め、届いたら多い方の軸に固定する。
 * 横は horizontal_ratio %（100 で縦と同じ）の重みで比べるので、100 より大きいと縦に寄る。
 * idle_ms 止まったら固定を外す。
 */
#pragma once

#include <stdbool.h>
#include <stdint.h>

enum axis_snap_axis { AXIS_SNAP_NONE, AXIS_SNAP_X, AXIS_SNAP_Y };

struct axis_snap_config {
    int32_t threshold;
    int32_t horizontal_ratio;
    int64_t idle_ms;
};

struct axis_snap_state {
    enum axis_snap_axis axis;
    int32_t acc_x;
    int32_t acc_y;
    int64_t last;
};

/* 1 つの軸の値を受け、送る値を返す（固定していない軸と、貯めている間は 0） */
int32_t axis_snap_step(const struct axis_snap_config *cfg, struct axis_snap_state *state, bool is_x,
                       int32_t value, int64_t now);
