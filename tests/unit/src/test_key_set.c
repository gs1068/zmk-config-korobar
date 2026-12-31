#include <zephyr/ztest.h>

#include "lib/key_set.h"

ZTEST_SUITE(key_set, NULL, NULL, NULL, NULL, NULL);

ZTEST(key_set, test_add_skips_zero_and_duplicates) {
    uint16_t set[4];
    size_t n = 0;
    zassert_true(key_set_add(set, &n, 4, 0));
    zassert_true(key_set_add(set, &n, 4, 7));
    zassert_true(key_set_add(set, &n, 4, 7));
    zassert_equal(n, 1);
}

ZTEST(key_set, test_add_reports_overflow) {
    uint16_t set[2];
    size_t n = 0;
    zassert_true(key_set_add(set, &n, 2, 1));
    zassert_true(key_set_add(set, &n, 2, 2));
    zassert_false(key_set_add(set, &n, 2, 3));
    zassert_equal(n, 2);
}

struct log {
    uint16_t code[8];
    bool pressed[8];
    size_t n;
};

static void record(uint16_t code, bool pressed, void *ctx) {
    struct log *l = ctx;
    l->code[l->n] = code;
    l->pressed[l->n] = pressed;
    l->n++;
}

ZTEST(key_set, test_diff_releases_before_presses) {
    const uint16_t prev[] = {1, 2, 3};
    const uint16_t now[] = {3, 4};
    struct log l = {0};
    key_set_diff(prev, 3, now, 2, record, &l);
    zassert_equal(l.n, 3);
    zassert_equal(l.code[0], 1);
    zassert_false(l.pressed[0]);
    zassert_equal(l.code[1], 2);
    zassert_false(l.pressed[1]);
    zassert_equal(l.code[2], 4);
    zassert_true(l.pressed[2]);
}
