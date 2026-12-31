#include <string.h>

#include <zephyr/ztest.h>

#include "lib/knob_curve.h"

static const struct knob_curve curve = {
    .window_ms = 200, .slow_count = 4, .fast_count = 12, .max_factor = 3000};

ZTEST_SUITE(knob, NULL, NULL, NULL, NULL, NULL);

ZTEST(knob, test_factor_by_count_and_strength) {
    zassert_equal(knob_factor(&curve, 1, 50), 1000);
    zassert_equal(knob_factor(&curve, 4, 50), 1000);
    zassert_equal(knob_factor(&curve, 8, 50), 2000);
    zassert_equal(knob_factor(&curve, 12, 50), 3000);
    zassert_equal(knob_factor(&curve, 30, 100), 5000);
    zassert_equal(knob_factor(&curve, 30, 0), 1000);
}

ZTEST(knob, test_recent_counts_window) {
    struct knob_state st;
    memset(&st, 0, sizeof(st));
    zassert_equal(knob_recent(&curve, &st, 1000), 1);
    zassert_equal(knob_recent(&curve, &st, 1100), 2);
    zassert_equal(knob_recent(&curve, &st, 1300), 2); /* 1000 は窓の外 */
}

ZTEST(knob, test_recent_counts_at_time_zero) {
    struct knob_state st;
    memset(&st, 0, sizeof(st));
    zassert_equal(knob_recent(&curve, &st, 0), 1);
}

ZTEST(knob, test_slow_turn_is_one_to_one) {
    struct knob_state st;
    memset(&st, 0, sizeof(st));
    int32_t sum = 0;
    for (int i = 0; i < 10; i++) {
        sum += knob_apply(&curve, &st, 1, 50, i * 500);
    }
    zassert_equal(sum, 10);
}

ZTEST(knob, test_strength_zero_passes_through) {
    struct knob_state st;
    memset(&st, 0, sizeof(st));
    for (int i = 0; i < 20; i++) {
        zassert_equal(knob_apply(&curve, &st, 1, 0, i), 1);
    }
}
