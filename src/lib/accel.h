/*
 * 玉の加速の曲線（src/input_processor_accel.c）。 機器に頼らない純粋な関数（tests/unit で試す）。
 *
 * 倍率は 1 つ前のレポートの速さで決める。 X と Y に同じ倍率を掛けないと向きが曲がる。
 */
#pragma once

#include <stdbool.h>
#include <stdint.h>

/* これより長く止まったら、動き始めとして速さと履歴を消す */
#define ACCEL_IDLE_MS 60
/* ならすレポートの数の上限 */
#define ACCEL_SMOOTH_MAX 4

/* 倍率は 1000 分率、速さはカウント毎秒 */
struct accel_curve {
    int32_t min_factor;
    int32_t max_factor;
    int32_t speed_low;
    int32_t speed_high;
    /* 直前の何回分のレポートをならすか。 1 でならさない */
    int32_t smooth;
};

struct accel_state {
    int64_t last_sync_ms;
    int32_t dx;
    int32_t dy;
    int32_t speed;
    int32_t factor;
    int32_t rem_x;
    int32_t rem_y;
    int32_t hist_x[ACCEL_SMOOTH_MAX];
    int32_t hist_y[ACCEL_SMOOTH_MAX];
    int32_t sum_x;
    int32_t sum_y;
    uint8_t head;
};

/* 速さと履歴を消す。 now_ms は止まった扱いの起点 */
void accel_init(const struct accel_curve *curve, struct accel_state *state, int64_t now_ms);

/* 速さに対する倍率。 speed_low 以下は min_factor、speed_high 以上は max_factor、間は比例 */
int32_t accel_factor(const struct accel_curve *curve, int32_t speed);

/* 1 つの軸の値に倍率を掛ける。 sync（X と Y の組の終わり）で次の倍率を決める */
int32_t accel_apply(const struct accel_curve *curve, struct accel_state *state, bool is_x,
                    int32_t value, bool sync, int64_t now_ms);
