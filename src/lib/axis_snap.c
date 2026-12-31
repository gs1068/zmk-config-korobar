/*
 * 玉スクロールの軸の固定（src/lib/axis_snap.h）。
 */
#include "axis_snap.h"

#include <stdlib.h>

int32_t axis_snap_step(const struct axis_snap_config *cfg, struct axis_snap_state *state, bool is_x,
                       int32_t value, int64_t now) {
    if (now - state->last > cfg->idle_ms) {
        state->axis = AXIS_SNAP_NONE;
        state->acc_x = 0;
        state->acc_y = 0;
    }
    state->last = now;

    if (state->axis == AXIS_SNAP_NONE) {
        *(is_x ? &state->acc_x : &state->acc_y) += abs(value);
        if (state->acc_x + state->acc_y >= cfg->threshold) {
            state->axis = state->acc_x * 100 > state->acc_y * cfg->horizontal_ratio ? AXIS_SNAP_X
                                                                                    : AXIS_SNAP_Y;
        }
        return 0;
    }
    return (state->axis == AXIS_SNAP_X) == is_x ? value : 0;
}
