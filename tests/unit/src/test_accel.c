#include <zephyr/ztest.h>

#include "lib/accel.h"

static const struct accel_curve curve = {
    .min_factor = 330, .max_factor = 570, .speed_low = 1000, .speed_high = 3000, .smooth = 1};

ZTEST_SUITE(accel, NULL, NULL, NULL, NULL, NULL);

ZTEST(accel, test_factor_curve) {
    zassert_equal(accel_factor(&curve, 0), 330);
    zassert_equal(accel_factor(&curve, 1000), 330);
    zassert_equal(accel_factor(&curve, 2000), 450);
    zassert_equal(accel_factor(&curve, 3000), 570);
    zassert_equal(accel_factor(&curve, 99999), 570);
}

/* 10 ms ごとに (dx, 0) を n 回送り、出た X の合計 */
static int32_t run(const struct accel_curve *c, int32_t dx, int n) {
    struct accel_state st;
    accel_init(c, &st, -ACCEL_IDLE_MS - 1);
    int32_t sum = 0;
    for (int i = 0; i < n; i++) {
        const int64_t t = i * 10;
        sum += accel_apply(c, &st, true, dx, false, t);
        sum += accel_apply(c, &st, false, 0, true, t);
    }
    return sum;
}

ZTEST(accel, test_slow_motion_uses_min_factor) {
    /* 3 カウント / 10 ms = 300 カウント毎秒 < speed_low → 0.33 倍 */
    zassert_equal(run(&curve, 3, 100), 99);
}

ZTEST(accel, test_fast_motion_is_amplified) {
    /* 50 カウント / 10 ms = 5000 カウント毎秒 → だんだん 0.57 倍に近づく */
    const int32_t out = run(&curve, 50, 100);
    zassert_true(out > 50 * 100 * 330 / 1000, "速いほど大きく: %d", out);
    zassert_true(out <= 50 * 100 * 570 / 1000, "max_factor を超えない: %d", out);
}

ZTEST(accel, test_idle_resets_speed) {
    struct accel_state st;
    accel_init(&curve, &st, 0);
    for (int i = 0; i < 20; i++) {
        accel_apply(&curve, &st, true, 50, false, i * 10);
        accel_apply(&curve, &st, false, 0, true, i * 10);
    }
    zassert_true(st.factor > curve.min_factor);
    /* ACCEL_IDLE_MS より長く止まってから動かすと、最初は min_factor */
    accel_apply(&curve, &st, true, 10, false, 1000);
    zassert_equal(st.factor, curve.min_factor);
}

ZTEST(accel, test_smooth_keeps_total) {
    struct accel_curve c = curve;
    c.smooth = 3;
    /* ならしても、ゆっくり動かしたときの合計は変わらない（端数を持ち越す） */
    zassert_within(run(&c, 3, 99), 99 * 3 * 330 / 1000, 3);
}
