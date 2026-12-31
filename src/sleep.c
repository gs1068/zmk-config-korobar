/*
 * 寝る手順を 1 つにする（dts/bindings/korobar,sleep.yaml）。
 *
 * KOROBAR には電源のスイッチが無い。 切る（&korobar_off）も、操作が無くて寝る
 * （CONFIG_ZMK_IDLE_SLEEP_TIMEOUT）も、ZMK の soft off（zmk_pm_soft_off）で System OFF にし、
 * zmk,soft-off-wakeup-sources の起こし手（korobar.dtsi の click_waker・上面の左右クリック）だけで起きる。
 *
 *   ・ZMK の寝る（activity.c）は起こし手を用意しないので、寝る前の知らせ（ZMK_ACTIVITY_SLEEP）で
 *     soft off に回す
 *   ・zmk_pm_soft_off は装置を初期化の順に止めるので、SPI がセンサーより先に止まり、センサーに
 *     Power down を書けない。 suspend-first の装置（センサー）を先に止める。 止めると MOT のピンも
 *     外れ、玉では起きない
 *   ・状態の LED は消してから寝る。 System OFF でもピンの出力は残るので、点いたまま寝ると点きっぱなし
 *   ・電池の電圧の分圧（XIAO の P0.14・VBAT_ENABLE）は、測る間だけ下げてつなぐ。 測っている途中で
 *     寝るとつないだままになるので、放して（オープンドレインの非アクティブ）切る
 *   ・本体の操作で変えて、まだ残していない設定を書き切る
 *
 * 無線（HID とキーボード向けの知らせ）は System OFF で止まる。 起きると最初から立ち上がる。
 */
#define DT_DRV_COMPAT korobar_sleep

#include <zephyr/device.h>
#include <zephyr/drivers/gpio.h>
#include <zephyr/kernel.h>
#include <zephyr/logging/log.h>
#include <zephyr/pm/device.h>
#include <zephyr/sys/atomic.h>

#include <zmk/event_manager.h>
#include <zmk/events/activity_state_changed.h>
#include <zmk/pm.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_sleep, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(DT_NUM_INST_STATUS_OKAY(DT_DRV_COMPAT) == 1, "korobar,sleep は 1 個だけ");

#define DEV_AND_COMMA(node, prop, idx) DEVICE_DT_GET(DT_PHANDLE_BY_IDX(node, prop, idx)),

static const struct device *const suspend_first[] = {
    DT_FOREACH_PROP_ELEM(DT_DRV_INST(0), suspend_first, DEV_AND_COMMA)};

#define BATTERY DT_CHOSEN(zmk_battery)
#if DT_NODE_EXISTS(BATTERY) && DT_NODE_HAS_PROP(BATTERY, power_gpios)
static const struct gpio_dt_spec battery_power = GPIO_DT_SPEC_GET(BATTERY, power_gpios);
#endif

int korobar_sleep_now(void) {
    /* 切る操作と、操作が無くて寝る知らせが重なっても 1 回だけ */
    static atomic_t started;
    if (atomic_set(&started, 1)) {
        return -EALREADY;
    }
    LOG_INF("寝る");
    korobar_led_off();
    korobar_settings_flush();
#if DT_NODE_EXISTS(BATTERY) && DT_NODE_HAS_PROP(BATTERY, power_gpios)
    if (gpio_pin_configure_dt(&battery_power, GPIO_OUTPUT_INACTIVE) < 0) {
        LOG_WRN("電池の電圧の分圧を切れない");
    }
#endif
    for (size_t i = 0; i < ARRAY_SIZE(suspend_first); i++) {
        int err = pm_device_action_run(suspend_first[i], PM_DEVICE_ACTION_SUSPEND);
        if (err < 0 && err != -EALREADY) {
            LOG_WRN("%s を止められない (%d)", suspend_first[i]->name, err);
        }
    }
    const int err = zmk_pm_soft_off();
    if (err < 0) {
        atomic_set(&started, 0);
    }
    return err;
}

static int on_activity(const zmk_event_t *eh) {
    const struct zmk_activity_state_changed *ev = as_zmk_activity_state_changed(eh);
    if (ev != NULL && ev->state == ZMK_ACTIVITY_SLEEP) {
        /* 戻ってくるのは soft off に失敗したときだけ。 そのときは ZMK の寝る手順が続く */
        korobar_sleep_now();
    }
    return ZMK_EV_EVENT_BUBBLE;
}

ZMK_LISTENER(korobar_sleep, on_activity);
ZMK_SUBSCRIPTION(korobar_sleep, zmk_activity_state_changed);
