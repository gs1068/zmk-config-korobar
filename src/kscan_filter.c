/*
 * スイッチのキースキャンを包む（dts/bindings/korobar,kscan-filter.yaml）。
 *
 *   置き方: スイッチの位置 → 役割の位置（src/lib/orient.h）。 押したときの役割の位置を覚えて、
 *           離すときも同じ位置で出す（押している間に置き方を変えても対になる）。
 *   押されっぱなし: ignore-held の位置のスイッチが ignore-held-ms 押されたままなら、離したことにして、
 *           指を離すまで無視する（握ったときや、キーボードの縁に当てて置いたときに押し続けないため）。
 *
 * キースキャンのコールバックは装置を渡さないので、1 個だけ持てる。
 */
#define DT_DRV_COMPAT korobar_kscan_filter

#include <errno.h>

#include <zephyr/device.h>
#include <zephyr/drivers/kscan.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include "korobar.h"
#include "lib/orient.h"

LOG_MODULE_REGISTER(korobar_kscan_filter, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) == 1, "korobar,kscan-filter は 1 個だけ");

#define NODE DT_DRV_INST(0)
#define N DT_PROP_LEN(NODE, positions)

/* positions の値は ZMK の RC(行, 列) */
#define RC_ROW(rc) ((rc) >> 8)
#define RC_COL(rc) ((rc) & 0xFF)
#define RC_OF(row, col) ((uint16_t)(((row) << 8) | (col)))

BUILD_ASSERT(N <= UINT8_MAX, "positions は 255 個まで");
BUILD_ASSERT(DT_PROP_LEN(NODE, left_hand) == N, "left-hand は positions と同じ数");
BUILD_ASSERT(DT_PROP_LEN(NODE, vertical) == N, "vertical は positions と同じ数");
#define CHECK_POS(node, prop, i)                                                                   \
    BUILD_ASSERT(DT_PROP_BY_IDX(node, prop, i) < N, #prop " の値は positions の数より小さくする");
DT_FOREACH_PROP_ELEM(NODE, left_hand, CHECK_POS)
DT_FOREACH_PROP_ELEM(NODE, vertical, CHECK_POS)
DT_FOREACH_PROP_ELEM(NODE, ignore_held, CHECK_POS)

static const uint16_t positions[] = DT_PROP(NODE, positions);
static const uint8_t left_hand[] = DT_PROP(NODE, left_hand);
static const uint8_t vertical[] = DT_PROP(NODE, vertical);
static const uint8_t ignore_held[] = DT_PROP(NODE, ignore_held);

static const struct device *const inner = DEVICE_DT_GET(DT_PHANDLE(NODE, kscan));
static const struct device *self;
static kscan_callback_t out;

struct key {
    bool pressed;
    bool ignored;
    uint8_t role; /* 押したときの役割の位置 */
    struct k_work_delayable held_work;
};

static struct key keys[N];
static uint8_t role_count[N];

static void emit(uint8_t role, bool pressed) {
    if (orient_role_count(role_count, role, pressed) && out != NULL) {
        out(self, RC_ROW(positions[role]), RC_COL(positions[role]), pressed);
    }
}

static bool ignores_held(uint8_t pos) {
    for (size_t i = 0; i < ARRAY_SIZE(ignore_held); i++) {
        if (ignore_held[i] == pos) {
            return true;
        }
    }
    return false;
}

static void on_held(struct k_work *work) {
    struct k_work_delayable *dw = k_work_delayable_from_work(work);
    struct key *k = CONTAINER_OF(dw, struct key, held_work);
    if (k->pressed && !k->ignored) {
        LOG_INF("押されっぱなしの %d を無視する", (int)(k - keys));
        k->ignored = true;
        emit(k->role, false);
    }
}

static void on_inner(const struct device *dev, uint32_t row, uint32_t column, bool pressed) {
    const uint16_t rc = RC_OF(row, column);
    for (uint8_t pos = 0; pos < N; pos++) {
        if (positions[pos] != rc) {
            continue;
        }
        struct key *k = &keys[pos];
        if (pressed == k->pressed) {
            return;
        }
        k->pressed = pressed;
        if (pressed) {
            k->ignored = false;
            k->role = orient_role(korobar_orient_get(), pos, left_hand, vertical);
            emit(k->role, true);
            if (ignores_held(pos)) {
                k_work_reschedule(&k->held_work, K_MSEC(DT_PROP(NODE, ignore_held_ms)));
            }
        } else {
            k_work_cancel_delayable(&k->held_work);
            if (!k->ignored) {
                emit(k->role, false);
            }
            k->ignored = false;
        }
        return;
    }
    LOG_WRN("positions に無い (%d, %d)", row, column);
}

bool korobar_kscan_pressed(uint8_t pos) { return pos < N && keys[pos].pressed; }

static int filter_config(const struct device *dev, kscan_callback_t callback) {
    out = callback;
    return kscan_config(inner, on_inner);
}

static int filter_enable(const struct device *dev) { return kscan_enable_callback(inner); }

static int filter_disable(const struct device *dev) { return kscan_disable_callback(inner); }

static const struct kscan_driver_api filter_api = {
    .config = filter_config,
    .enable_callback = filter_enable,
    .disable_callback = filter_disable,
};

static int filter_init(const struct device *dev) {
    if (!device_is_ready(inner)) {
        LOG_ERR("キースキャンの準備ができていない");
        return -ENODEV;
    }
    self = dev;
    for (size_t i = 0; i < N; i++) {
        k_work_init_delayable(&keys[i].held_work, on_held);
    }
    return 0;
}

DEVICE_DT_INST_DEFINE(0, filter_init, NULL, NULL, NULL, POST_KERNEL, CONFIG_KSCAN_INIT_PRIORITY,
                      &filter_api);
