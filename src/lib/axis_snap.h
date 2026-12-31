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

int32_t axis_snap_step(const struct axis_snap_config *cfg, struct axis_snap_state *state, bool is_x,
                       int32_t value, int64_t now);
