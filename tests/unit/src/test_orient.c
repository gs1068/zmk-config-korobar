#include <zephyr/dt-bindings/input/input-event-codes.h>
#include <zephyr/ztest.h>

#include <dt-bindings/korobar/orient.h>

#include "lib/orient.h"

ZTEST_SUITE(orient, NULL, NULL, NULL, NULL, NULL);

static void rel(uint8_t o, uint16_t code, int32_t value, uint16_t want_code, int32_t want_value) {
    orient_rel(o, INPUT_REL_X, INPUT_REL_Y, &code, &value);
    zassert_equal(code, want_code);
    zassert_equal(value, want_value);
}

ZTEST(orient, test_ball_right_hand_is_identity) {
    rel(KOROBAR_ORIENT_RIGHT, INPUT_REL_X, 4, INPUT_REL_X, 4);
    rel(KOROBAR_ORIENT_RIGHT, INPUT_REL_Y, -2, INPUT_REL_Y, -2);
}

ZTEST(orient, test_ball_left_hand_rotates_180) {
    rel(KOROBAR_ORIENT_LEFT, INPUT_REL_X, 4, INPUT_REL_X, -4);
    rel(KOROBAR_ORIENT_LEFT, INPUT_REL_Y, -2, INPUT_REL_Y, 2);
}

ZTEST(orient, test_ball_vertical_rotates_90) {
    rel(KOROBAR_ORIENT_VERTICAL, INPUT_REL_X, 4, INPUT_REL_Y, 4);
    rel(KOROBAR_ORIENT_VERTICAL, INPUT_REL_Y, 1, INPUT_REL_X, -1);
}

/* boards/shields/korobar/korobar.dtsi と同じ表 */
static const uint8_t left[] = {1, 0, 4, 5, 2, 3, 7, 6};
static const uint8_t vert[] = {0, 1, 2, 3, 2, 3, 6, 7};

ZTEST(orient, test_role_tables) {
    for (uint8_t pos = 0; pos < 8; pos++) {
        zassert_equal(orient_role(KOROBAR_ORIENT_RIGHT, pos, left, vert), pos);
        zassert_equal(orient_role(KOROBAR_ORIENT_LEFT, pos, left, vert), left[pos]);
        zassert_equal(orient_role(KOROBAR_ORIENT_VERTICAL, pos, left, vert), vert[pos]);
    }
}

ZTEST(orient, test_shared_role_emits_first_press_and_last_release) {
    uint8_t count[8] = {0};
    zassert_true(orient_role_count(count, 2, true));
    zassert_false(orient_role_count(count, 2, true));
    zassert_false(orient_role_count(count, 2, false));
    zassert_true(orient_role_count(count, 2, false));
}

ZTEST(orient, test_stray_release_is_ignored) {
    uint8_t count[8] = {0};
    zassert_false(orient_role_count(count, 5, false));
    zassert_equal(count[5], 0);
    zassert_true(orient_role_count(count, 5, true));
}
