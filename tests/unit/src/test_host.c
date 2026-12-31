#include <zephyr/ztest.h>

#include "lib/host.h"

ZTEST_SUITE(host, NULL, NULL, NULL, NULL, NULL);

ZTEST(host, test_cycles_through_count) {
    zassert_equal(host_next(0, 3), 1);
    zassert_equal(host_next(1, 3), 2);
    zassert_equal(host_next(2, 3), 0);
}

ZTEST(host, test_out_of_range_goes_to_first) {
    zassert_equal(host_next(-1, 3), 0);
    zassert_equal(host_next(4, 3), 0);
    zassert_equal(host_next(0, 1), 0);
}
