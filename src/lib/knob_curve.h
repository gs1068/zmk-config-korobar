/*
 * つまみの加速（src/input_processor_knob_accel.c）。 機器に頼らない純粋な関数（tests/unit で試す）。
 *
 * つまみの 1 クリックは &msc の短い押しになり、WHEEL の事象が数個続く。 window_ms の間に来た
 * 事象の数で回す速さを見て、slow_count 以下なら 1 倍、fast_count 以上なら最大、その間は比例。
 */
#pragma once

#include <stdint.h>

#define KNOB_HISTORY 32

struct knob_curve {
    int32_t window_ms;
    int32_t slow_count;
    int32_t fast_count;
    /* 強さ 50 % のときの最大の倍率（1000 分率） */
    int32_t max_factor;
};

struct knob_state {
    int64_t times[KNOB_HISTORY];
    uint8_t head;
    uint8_t filled;
    int32_t rem;
};

/* 事象を 1 つ数え、now から window_ms の間に来た事象の数を返す（今の 1 つを含む） */
int32_t knob_recent(const struct knob_curve *curve, struct knob_state *state, int64_t now);

/* 事象の数 n と強さ（0〜100 %）に対する倍率（1000 分率） */
int32_t knob_factor(const struct knob_curve *curve, int32_t n, int32_t strength);

/* 送りの値に倍率を掛ける。 強さ 0 なら値はそのままで、端数を捨てる */
int32_t knob_apply(const struct knob_curve *curve, struct knob_state *state, int32_t value,
                   int32_t strength, int64_t now);
