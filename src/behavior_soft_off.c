/*
 * 切る（dts/bindings/korobar,behavior-soft-off.yaml）。 hold-time-ms
 * より長く押して離すと、起こし手の スイッチ（wait-release
 * の位置・上面の左右クリック）が離れるのを待ってから寝る（src/sleep.c）。
 *
 * ZMK の &soft_off をそのまま使わない理由:
 *   ・左右クリックの同時押しで切ると、片方を離した時点で切れ、もう片方が押されたままなので起こし手が
 *     すぐ起こしてしまう。 両方離れるまで待つ（キースキャンが動き続けるよう、別のスレッドで待つ）
 *   ・センサーを SPI より先に止める（src/sleep.c）
 */
#define DT_DRV_COMPAT korobar_behavior_soft_off

#include <zephyr/device.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_behavior_soft_off, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) <= 1, "korobar,behavior-soft-off は 1 個だけ");

#define NODE DT_DRV_INST(0)
#define WAIT_MAX_MS 10000

static const uint8_t wait_release[] = DT_PROP_OR(NODE, wait_release, {});
static int64_t press_start;

K_THREAD_STACK_DEFINE(off_stack, 1536);
static struct k_work_q off_q;

static bool any_waiting(void) {
    for (size_t i = 0; i < ARRAY_SIZE(wait_release); i++) {
        if (korobar_kscan_pressed(wait_release[i])) {
            return true;
        }
    }
    return false;
}

static void off_cb(struct k_work *work) {
    for (int ms = 0; any_waiting() && ms < WAIT_MAX_MS; ms += 10) {
        k_sleep(K_MSEC(10));
    }
    korobar_sleep_now();
}

static K_WORK_DEFINE(off_work, off_cb);

static int off_pressed(struct zmk_behavior_binding *binding,
                       struct zmk_behavior_binding_event event) {
    press_start = k_uptime_get();
    return ZMK_BEHAVIOR_OPAQUE;
}

static int off_released(struct zmk_behavior_binding *binding,
                        struct zmk_behavior_binding_event event) {
    int64_t held = k_uptime_get() - press_start;
    if (held < DT_PROP(NODE, hold_time_ms)) {
        LOG_INF("押す時間が短いので切らない（%d ms）", (int)held);
        return ZMK_BEHAVIOR_OPAQUE;
    }
    k_work_submit_to_queue(&off_q, &off_work);
    return ZMK_BEHAVIOR_OPAQUE;
}

static const struct behavior_driver_api off_api = {
    .binding_pressed = off_pressed,
    .binding_released = off_released,
    .locality = BEHAVIOR_LOCALITY_CENTRAL,
#if IS_ENABLED(CONFIG_ZMK_BEHAVIOR_METADATA)
    .get_parameter_metadata = zmk_behavior_get_empty_param_metadata,
#endif
};

static int off_init(const struct device *dev) {
    static const struct k_work_queue_config cfg = {.name = "korobar_off"};
    k_work_queue_start(&off_q, off_stack, K_THREAD_STACK_SIZEOF(off_stack),
                       K_LOWEST_APPLICATION_THREAD_PRIO, &cfg);
    return 0;
}

BEHAVIOR_DT_INST_DEFINE(0, off_init, NULL, NULL, NULL, POST_KERNEL,
                        CONFIG_KERNEL_INIT_PRIORITY_DEFAULT, &off_api);
