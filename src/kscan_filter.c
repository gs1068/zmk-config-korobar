/*
 * スイッチのキースキャンを包む（dts/bindings/korobar,kscan-filter.yaml）。
 *
 *   置き方: スイッチの位置 → 役割の位置（横置き右手はそのまま・左手と縦置きは表で移す）。
 *           押したときの役割の位置を覚えて、離すときも同じ位置で出す（押している間に置き方を変えても対になる）。
 *           縦置きで 2
 * つのスイッチが同じ位置を受け持つときは、数を数えて最初の押すと最後の離すだけ出す。
 *   押されっぱなし: ignore-held の位置のスイッチが ignore-held-ms
 * 押されたままなら、離したことにして、
 *           指を離すまで無視する（握ったときや、キーボードの縁に当てて置いたときに押し続けないため）。
 *
 * キースキャンのコールバックは装置を渡さないので、1 個だけ持てる。
 */
#define DT_DRV_COMPAT korobar_kscan_filter

#include <zephyr/device.h>
#include <zephyr/drivers/kscan.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <dt-bindings/korobar/orient.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_kscan_filter, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) == 1, "korobar,kscan-filter は 1 個だけ");

#define NODE DT_DRV_INST(0)
#define N DT_PROP_LEN(NODE, positions)

BUILD_ASSERT(DT_PROP_LEN(NODE, left_hand) == N, "left-hand は positions と同じ数");
BUILD_ASSERT(DT_PROP_LEN(NODE, vertical) == N, "vertical は positions と同じ数");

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

/* __weak: 置き方の behavior が無いときは横置き右手 */
__weak uint8_t korobar_orient_get(void) { return KOROBAR_ORIENT_RIGHT; }

static uint8_t role_of(uint8_t pos) {
    switch (korobar_orient_get()) {
    case KOROBAR_ORIENT_LEFT:
        return left_hand[pos];
    case KOROBAR_ORIENT_VERTICAL:
        return vertical[pos];
    default:
        return pos;
    }
}

static void emit(uint8_t role, bool pressed) {
    if (pressed ? role_count[role]++ != 0 : --role_count[role] != 0) {
        return;
    }
    if (out != NULL) {
        out(self, positions[role] >> 8, positions[role] & 0xff, pressed);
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
    const uint16_t rc = (row << 8) | column;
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
            k->role = role_of(pos);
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
