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

int32_t knob_recent(const struct knob_curve *curve, struct knob_state *state, int64_t now);

int32_t knob_factor(const struct knob_curve *curve, int32_t n, int32_t strength);

int32_t knob_apply(const struct knob_curve *curve, struct knob_state *state, int32_t value,
                   int32_t strength, int64_t now);
