#include <zephyr/ztest.h>

#include "lib/fixed.h"

ZTEST_SUITE(fixed, NULL, NULL, NULL, NULL, NULL);

ZTEST(fixed, test_lerp_clamps_and_interpolates) {
    zassert_equal(fx_lerp(-5, 0, 100, 10, 20), 10);
    zassert_equal(fx_lerp(0, 0, 100, 10, 20), 10);
    zassert_equal(fx_lerp(50, 0, 100, 10, 20), 15);
    zassert_equal(fx_lerp(100, 0, 100, 10, 20), 20);
    zassert_equal(fx_lerp(1000, 0, 100, 10, 20), 20);
}

ZTEST(fixed, test_lerp_large_values_do_not_overflow) {
    zassert_equal(fx_lerp(1500000, 1000000, 2000000, 0, 2000000), 1000000);
}

ZTEST(fixed, test_boost_half_is_identity) {
    zassert_equal(fx_boost(330, 570, 50), 570);
    zassert_equal(fx_boost(330, 570, 0), 330);
    zassert_equal(fx_boost(330, 570, 100), 810);
}

ZTEST(fixed, test_scale_carries_remainder) {
    int32_t rem = 0;
    int32_t sum = 0;
    /* 0.33 倍を 100 回 → 33（端数を捨てない） */
    for (int i = 0; i < 100; i++) {
        sum += fx_scale_rem(1, 330, 1, &rem);
    }
    zassert_equal(sum, 33);
}

ZTEST(fixed, test_scale_negative_is_symmetric) {
    int32_t rp = 0, rn = 0, sp = 0, sn = 0;
    for (int i = 0; i < 10; i++) {
        sp += fx_scale_rem(3, 500, 1, &rp);
        sn += fx_scale_rem(-3, 500, 1, &rn);
    }
    zassert_equal(sp, -sn);
}

ZTEST(fixed, test_scale_divisor) {
    int32_t rem = 0;
    zassert_equal(fx_scale_rem(20, 1000, 2, &rem), 10);
    zassert_equal(rem, 0);
}
