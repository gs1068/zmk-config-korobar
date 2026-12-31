/*
 * 切る（dts/bindings/korobar,behavior-soft-off.yaml）。 &korobar_off。
 * hold-time-ms より長く押して離すと、起こし手のスイッチ（wait-release の位置・上面の左右クリック）
 * が離れるのを待ってから寝る（src/sleep.c）。
 *
 * ZMK の &soft_off をそのまま使わない理由:
 *   ・左右クリックの同時押しで切ると、片方を離した時点で切れ、もう片方が押されたままなので起こし手が
 *     すぐ起こしてしまう。 両方離れるまで待つ（待つ間もキースキャンが動くよう、作業を予約し直して待つ）
 *   ・センサーを SPI より先に止める（src/sleep.c）
 */
#define DT_DRV_COMPAT korobar_behavior_soft_off

#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include "behavior_common.h"
#include "korobar.h"

LOG_MODULE_REGISTER(korobar_behavior_soft_off, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) <= 1, "korobar,behavior-soft-off は 1 個だけ");

#define NODE DT_DRV_INST(0)
#define POLL_MS 10
#define WAIT_MAX_MS 10000

static const uint8_t wait_release[] = DT_PROP_OR(NODE, wait_release, {});
static int64_t press_start;
static int64_t wait_start;

static bool any_waiting(void) {
    for (size_t i = 0; i < ARRAY_SIZE(wait_release); i++) {
        if (korobar_kscan_pressed(wait_release[i])) {
            return true;
        }
    }
    return false;
}

static void off_cb(struct k_work *work);
static K_WORK_DELAYABLE_DEFINE(off_work, off_cb);

static void off_cb(struct k_work *work) {
    if (any_waiting() && k_uptime_get() - wait_start < WAIT_MAX_MS) {
        k_work_reschedule(&off_work, K_MSEC(POLL_MS));
        return;
    }
    korobar_sleep_now();
}

static int off_pressed(struct zmk_behavior_binding *binding,
                       struct zmk_behavior_binding_event event) {
    press_start = k_uptime_get();
    return ZMK_BEHAVIOR_OPAQUE;
}

static int off_released(struct zmk_behavior_binding *binding,
                        struct zmk_behavior_binding_event event) {
    const int64_t held = k_uptime_get() - press_start;
    if (held < DT_PROP(NODE, hold_time_ms)) {
        LOG_INF("押す時間が短いので切らない（%d ms）", (int)held);
        return ZMK_BEHAVIOR_OPAQUE;
    }
    wait_start = k_uptime_get();
    k_work_reschedule(&off_work, K_NO_WAIT);
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api off_api = {.binding_pressed = off_pressed,
                                                   .binding_released = off_released,
                                                   .locality = BEHAVIOR_LOCALITY_CENTRAL,
                                                   KOROBAR_BEHAVIOR_NO_METADATA};

BEHAVIOR_DT_INST_DEFINE(0, NULL, NULL, NULL, NULL, POST_KERNEL, CONFIG_KERNEL_INIT_PRIORITY_DEFAULT,
                        &off_api);
