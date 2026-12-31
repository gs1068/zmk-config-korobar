/*
 * 玉の加速の曲線（src/lib/accel.h）。
 */
#include "accel.h"

#include <math.h>

#include "fixed.h"

void accel_init(const struct accel_curve *curve, struct accel_state *state, int64_t now_ms) {
    /* 始めた時刻を入れておく。 0 のままだと同じレポートの続き（Y）でもう一度初期化して、X
       の履歴を消す */
    *state = (struct accel_state){.factor = curve->min_factor, .last_sync_ms = now_ms};
}

int32_t accel_factor(const struct accel_curve *curve, int32_t speed) {
    return fx_lerp(speed, curve->speed_low, curve->speed_high, curve->min_factor,
                   curve->max_factor);
}

/* 直前 smooth 回の合計。 センサーは 1 回のレポートで X と Y を 1 つずつ出す。
   smooth で割るのは倍率を掛けるときに一緒に行い、端数を失わない */
static int32_t smooth_sum(int32_t *hist, int32_t *sum, uint8_t head, int32_t value) {
    *sum += value - hist[head];
    hist[head] = value;
    return *sum;
}

static void on_sync(const struct accel_curve *curve, struct accel_state *state, int64_t now_ms) {
    const int64_t dt = now_ms - state->last_sync_ms;
    state->last_sync_ms = now_ms;
    if (dt > ACCEL_IDLE_MS) {
        state->speed = 0;
    } else {
        const float length = sqrtf((float)state->dx * state->dx + (float)state->dy * state->dy);
        const int32_t speed = (int32_t)(length * FX_ONE / (float)(dt > 0 ? dt : 1));
        state->speed = (state->speed + speed) / 2;
    }
    state->factor = accel_factor(curve, state->speed);
    state->dx = 0;
    state->dy = 0;
}

int32_t accel_apply(const struct accel_curve *curve, struct accel_state *state, bool is_x,
                    int32_t value, bool sync, int64_t now_ms) {
    if (now_ms - state->last_sync_ms > ACCEL_IDLE_MS) {
        accel_init(curve, state, now_ms);
    }

    int32_t out;
    if (is_x) {
        state->dx += value;
        out = fx_scale_rem(smooth_sum(state->hist_x, &state->sum_x, state->head, value),
                           state->factor, curve->smooth, &state->rem_x);
    } else {
        state->dy += value;
        out = fx_scale_rem(smooth_sum(state->hist_y, &state->sum_y, state->head, value),
                           state->factor, curve->smooth, &state->rem_y);
    }

    if (sync) {
        state->head = (uint8_t)((state->head + 1) % curve->smooth);
        on_sync(curve, state, now_ms);
    }
    return out;
}
