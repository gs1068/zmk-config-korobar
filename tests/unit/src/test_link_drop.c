#include <zephyr/ztest.h>

#include "lib/link_drop.h"

#define REL 2
#define KEY 1

static const struct link_event mv = {REL, 0, 5};
static const struct link_event press_a = {KEY, 4, 1};
static const struct link_event release_a = {KEY, 4, 0};
static const struct link_event press_b = {KEY, 5, 1};
static const struct link_event release_b = {KEY, 5, 0};
static const struct link_event other = {0, 0, 0};

static size_t drop[2];

ZTEST_SUITE(link_drop, NULL, NULL, NULL, NULL, NULL);

ZTEST(link_drop, test_incoming_move_is_dropped) {
    const struct link_event q[] = {press_a, release_a};
    zassert_equal(link_drop(q, 2, &mv, REL, KEY, drop), 1);
    zassert_equal(drop[0], LINK_DROP_INCOMING);
}

ZTEST(link_drop, test_queued_move_goes_first) {
    const struct link_event q[] = {press_a, mv, release_a};
    zassert_equal(link_drop(q, 3, &press_b, REL, KEY, drop), 1);
    zassert_equal(drop[0], 1);
}

ZTEST(link_drop, test_click_pair_is_dropped_together) {
    const struct link_event q[] = {press_b, press_a, release_a, release_b};
    zassert_equal(link_drop(q, 4, &press_a, REL, KEY, drop), 2);
    zassert_equal(drop[0], 0);
    zassert_equal(drop[1], 3);
}

ZTEST(link_drop, test_unpaired_press_drops_incoming_press) {
    const struct link_event q[] = {press_a, press_b};
    zassert_equal(link_drop(q, 2, &press_a, REL, KEY, drop), 1);
    zassert_equal(drop[0], LINK_DROP_INCOMING);
}

ZTEST(link_drop, test_release_is_never_dropped_while_others_remain) {
    const struct link_event q[] = {release_a, other, press_b};
    zassert_equal(link_drop(q, 3, &release_b, REL, KEY, drop), 1);
    zassert_equal(drop[0], 1);
    const struct link_event keys[] = {release_a, press_b};
    zassert_equal(link_drop(keys, 2, &release_b, REL, KEY, drop), 1);
    zassert_equal(drop[0], 1);
}
