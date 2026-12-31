#pragma once

#include <stdint.h>

#define FX_ONE 1000

static inline int32_t fx_lerp(int32_t x, int32_t x0, int32_t x1, int32_t y0, int32_t y1) {
    if (x <= x0) {
        return y0;
    }
    if (x >= x1) {
        return y1;
    }
    return y0 + (int32_t)((int64_t)(y1 - y0) * (x - x0) / (x1 - x0));
}

static inline int32_t fx_boost(int32_t base, int32_t top, int32_t strength) {
    return base + (top - base) * strength / 50;
}

static inline int32_t fx_scale_rem(int32_t value, int32_t factor, int32_t div, int32_t *rem) {
    const int64_t unit = (int64_t)FX_ONE * div;
    const int64_t milli = (int64_t)value * factor + *rem;
    const int64_t out = milli / unit;
    *rem = (int32_t)(milli - out * unit);
    return (int32_t)out;
}
