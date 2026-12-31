#include <string.h>

#include <zephyr/ztest.h>

#include "lib/axis_snap.h"

static const struct axis_snap_config cfg = {
    .threshold = 10, .horizontal_ratio = 150, .idle_ms = 100};

ZTEST_SUITE(axis_snap, NULL, NULL, NULL, NULL, NULL);

static struct axis_snap_state fresh(void) {
    struct axis_snap_state st;
    memset(&st, 0, sizeof(st));
    st.last = -1000;
    return st;
}

ZTEST(axis_snap, test_holds_until_threshold_then_locks_vertical) {
    struct axis_snap_state st = fresh();
    zassert_equal(axis_snap_step(&cfg, &st, false, 4, 0), 0);
    zassert_equal(axis_snap_step(&cfg, &st, true, 2, 1), 0);
    zassert_equal(axis_snap_step(&cfg, &st, false, 4, 2), 0); /* 合計 10 で固定 */
    zassert_equal(st.axis, AXIS_SNAP_Y);
    zassert_equal(axis_snap_step(&cfg, &st, false, 5, 3), 5);
    zassert_equal(axis_snap_step(&cfg, &st, true, 5, 4), 0);
}

ZTEST(axis_snap, test_horizontal_needs_ratio) {
    struct axis_snap_state st = fresh();
    /* 横 6・縦 4: 6×100 = 600 ≤ 4×150 = 600 → 縦（横は 1.5 倍を超えて初めて横） */
    axis_snap_step(&cfg, &st, true, 6, 0);
    axis_snap_step(&cfg, &st, false, 4, 1);
    zassert_equal(st.axis, AXIS_SNAP_Y);
    st = fresh();
    axis_snap_step(&cfg, &st, true, -7, 0);
    axis_snap_step(&cfg, &st, false, 3, 1);
    zassert_equal(st.axis, AXIS_SNAP_X);
    zassert_equal(axis_snap_step(&cfg, &st, true, -3, 2), -3);
}

ZTEST(axis_snap, test_idle_releases_lock) {
    struct axis_snap_state st = fresh();
    axis_snap_step(&cfg, &st, false, 10, 0);
    zassert_equal(st.axis, AXIS_SNAP_Y);
    zassert_equal(axis_snap_step(&cfg, &st, true, 3, 500), 0);
    zassert_equal(st.axis, AXIS_SNAP_NONE);
}
