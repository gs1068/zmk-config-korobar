/*
 * 倍率の計算（1000 分率の固定小数点）。 機器に頼らない純粋な関数（tests/unit で試す）。
 */
#pragma once

#include <stdint.h>

/* 倍率 1000 = 1 倍 */
#define FX_ONE 1000

/* x を [x0, x1] から [y0, y1] へ比例で移す。 端の外は端の値 */
static inline int32_t fx_lerp(int32_t x, int32_t x0, int32_t x1, int32_t y0, int32_t y1) {
    if (x <= x0) {
        return y0;
    }
    if (x >= x1) {
        return y1;
    }
    return y0 + (int32_t)((int64_t)(y1 - y0) * (x - x0) / (x1 - x0));
}

/* 強さ（0〜100 %）で上げ幅を変える。 50 % で top のまま、0 % で base、100 % で上げ幅が 2 倍 */
static inline int32_t fx_boost(int32_t base, int32_t top, int32_t strength) {
    return base + (top - base) * strength / 50;
}

/* value × factor / (FX_ONE × div)。 割り切れない分は *rem に持ち越し、次の値に足す */
static inline int32_t fx_scale_rem(int32_t value, int32_t factor, int32_t div, int32_t *rem) {
    const int64_t unit = (int64_t)FX_ONE * div;
    const int64_t milli = (int64_t)value * factor + *rem;
    const int64_t out = milli / unit;
    *rem = (int32_t)(milli - out * unit);
    return (int32_t)out;
}
