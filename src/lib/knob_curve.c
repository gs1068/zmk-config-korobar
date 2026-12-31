/*
 * つまみの加速（src/lib/knob_curve.h）。
 */
#include "knob_curve.h"

#include "fixed.h"

int32_t knob_recent(const struct knob_curve *curve, struct knob_state *state, int64_t now) {
    state->times[state->head] = now;
    state->head = (uint8_t)((state->head + 1) % KNOB_HISTORY);
    if (state->filled < KNOB_HISTORY) {
        state->filled++;
    }
    int32_t n = 0;
    for (uint8_t i = 0; i < state->filled; i++) {
        if (now - state->times[i] <= curve->window_ms) {
            n++;
        }
    }
    return n;
}

int32_t knob_factor(const struct knob_curve *curve, int32_t n, int32_t strength) {
    const int32_t top = fx_boost(FX_ONE, curve->max_factor, strength);
    return fx_lerp(n, curve->slow_count, curve->fast_count, FX_ONE, top);
}

int32_t knob_apply(const struct knob_curve *curve, struct knob_state *state, int32_t value,
                   int32_t strength, int64_t now) {
    const int32_t n = knob_recent(curve, state, now);
    if (strength <= 0) {
        state->rem = 0;
        return value;
    }
    return fx_scale_rem(value, knob_factor(curve, n, strength), 1, &state->rem);
}
