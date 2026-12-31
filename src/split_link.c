/*
 * 単体のファームを、使い手の ZMK キーボード（分割の中央）の周辺にもする。
 *
 * ZMK 本家の分割の周辺と同じ GATT のサービス（app/src/split/bluetooth/service.c と同じ
 * UUID・並び）を出し、 HID の知らせ（ZMK の ble.c・識別 0）とは別の広告のセットと別の識別（識別
 * 1）で知らせる。 キーボードは KOROBAR を分割の周辺と見てつなぎ、入力の事象（input-split の reg
 * 20）を受ける。 キーボードが入力の事象を受け始めたら、KOROBAR は自分のキーマップで解決した HID
 * の報告を パソコンへ送らずキーボードへ回す（src/hid_forward.c）。 離れたら手元の HID に戻る。
 * キーボードの層は behavior の実行で届き、同じ番号の KOROBAR
 * の層を効かせる（src/behavior_follow_layer.c）。
 *
 * 識別を分ける理由: ZMK の ble.c は周辺の役の接続をどれもパソコン（接続先）とみなし、
 *   ・接続先が埋まっていると組を断る（pairing_accept）→ この接続だけ認証のコールバックを差し替える
 *   ・接続先が空いているとキーボードを接続先に入れる（pairing_complete）→ 後で接続先から外す
 *   ・接続先が埋まっていると組を消す（bt_unpair(BT_ID_DEFAULT, …)）→ 識別 1 の組は消えない
 * 識別 0 の接続先（BT_SEL・BT_CLR）とキーボードの組が混ざらない。
 *
 * 送るのは入力の事象だけ。 キーの位置（position state）は空のまま、センサーの値は出さない。
 * 置き方（&korobar_orient）・つながり（&korobar_link）・層（&korobar_klayer）はキーボードから
 * behavior の実行（run behavior）で届く。
 */
#include <zephyr/kernel.h>
#include <zephyr/bluetooth/bluetooth.h>
#include <zephyr/bluetooth/conn.h>
#include <zephyr/bluetooth/gatt.h>
#include <zephyr/bluetooth/hci.h>
#include <zephyr/bluetooth/uuid.h>
#include <zephyr/settings/settings.h>
#include <zephyr/sys/byteorder.h>
#include <zephyr/logging/log.h>

#include <drivers/behavior.h>
#include <zmk/behavior.h>
#include <zmk/ble.h>
#include <zephyr/input/input.h>

/*
 * ZMK 本家の分割の周辺の約束事（app/include/zmk/split/bluetooth/uuid.h・service.h）の写し。
 * KOROBAR は DYA Studio に対応した ZMK の fork で組み、キーボードは本家の ZMK で組む。 fork
 * の見出しを 読むと fork
 * の変更が混ざるので、本家の値をここに持つ（変えるときは本家の版を見て合わせる）。
 */
#define KOROBAR_SPLIT_UUID(num) BT_UUID_128_ENCODE(num, 0x0096, 0x7107, 0xc967, 0xc5cfb1c2482a)
#define ZMK_SPLIT_BT_SERVICE_UUID KOROBAR_SPLIT_UUID(0x00000000)
#define ZMK_SPLIT_BT_CHAR_POSITION_STATE_UUID KOROBAR_SPLIT_UUID(0x00000001)
#define ZMK_SPLIT_BT_CHAR_RUN_BEHAVIOR_UUID KOROBAR_SPLIT_UUID(0x00000002)
#define ZMK_SPLIT_BT_SELECT_PHYS_LAYOUT_UUID KOROBAR_SPLIT_UUID(0x00000005)
#define ZMK_SPLIT_BT_INPUT_EVENT_UUID KOROBAR_SPLIT_UUID(0x00000006)
#define KOROBAR_UUID_NUM_OF_DIGITALS BT_UUID_DECLARE_16(0x2909)

struct zmk_split_run_behavior_data {
    uint8_t position;
    uint8_t source;
    uint8_t state;
    uint32_t param1;
    uint32_t param2;
} __packed;

struct zmk_split_run_behavior_payload {
    struct zmk_split_run_behavior_data data;
    char behavior_dev[9];
} __packed;

struct zmk_split_input_event_payload {
    uint8_t type;
    uint16_t code;
    uint32_t value;
    uint8_t sync;
} __packed;

BUILD_ASSERT(sizeof(struct zmk_split_run_behavior_payload) == 20,
             "本家の run behavior と同じ大きさ");
BUILD_ASSERT(sizeof(struct zmk_split_input_event_payload) == 8, "本家の入力の事象と同じ大きさ");

#include <dt-bindings/korobar/inputs.h>

#include "korobar.h"

LOG_MODULE_REGISTER(korobar_link, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(CONFIG_BT_ID_MAX >= 2, "キーボード用の識別が要る（CONFIG_BT_ID_MAX=2）");
BUILD_ASSERT(CONFIG_BT_EXT_ADV_MAX_ADV_SET >= 2, "HID とキーボードで広告のセットが 2 つ要る");

/* 広告の間隔（0.625 ms 単位）。 500〜600 ms。 キーボードは 60 ms ごとに 30 ms
   聞くので数秒で見つかる見込み （推測）。 HID の知らせ（100〜150
   ms）より遅くして、キーボードが無いときの電池の減りを抑える */
#define LINK_ADV_INT_MIN 0x0320
#define LINK_ADV_INT_MAX 0x03C0

static uint8_t link_id = BT_ID_DEFAULT;
static bool id_ready;
static bool enabled = true;

static struct bt_le_ext_adv *adv;
static struct bt_conn *link_conn;
static K_MUTEX_DEFINE(conn_lock);
static atomic_t active;

static struct bt_conn *link_conn_get(void) {
    k_mutex_lock(&conn_lock, K_FOREVER);
    struct bt_conn *c = link_conn ? bt_conn_ref(link_conn) : NULL;
    k_mutex_unlock(&conn_lock);
    return c;
}

static bool is_link_conn(const struct bt_conn *conn) {
    k_mutex_lock(&conn_lock, K_FOREVER);
    bool r = link_conn != NULL && link_conn == conn;
    k_mutex_unlock(&conn_lock);
    return r;
}

static void update_active_cb(struct k_work *work);
static K_WORK_DEFINE(update_active_work, update_active_cb);
static void adv_cb(struct k_work *work);
static K_WORK_DEFINE(adv_work, adv_cb);

/* ---- GATT のサービス（ZMK の分割の周辺と同じ並び） ---- */

static uint8_t position_state[16];
static uint8_t num_of_positions;
static struct zmk_split_run_behavior_payload run_payload;

static ssize_t read_position_state(struct bt_conn *conn, const struct bt_gatt_attr *attr, void *buf,
                                   uint16_t len, uint16_t offset) {
    return bt_gatt_attr_read(conn, attr, buf, len, offset, position_state, sizeof(position_state));
}

static ssize_t read_num_of_positions(struct bt_conn *conn, const struct bt_gatt_attr *attr,
                                     void *buf, uint16_t len, uint16_t offset) {
    return bt_gatt_attr_read(conn, attr, buf, len, offset, &num_of_positions,
                             sizeof(num_of_positions));
}

static void ccc_changed(const struct bt_gatt_attr *attr, uint16_t value) {
    k_work_submit(&update_active_work);
}

/* キーボードの behavior の実行（置き方など）。 キーボードの接続からだけ受ける */
static ssize_t write_run_behavior(struct bt_conn *conn, const struct bt_gatt_attr *attr,
                                  const void *buf, uint16_t len, uint16_t offset, uint8_t flags) {
    if (!is_link_conn(conn)) {
        return BT_GATT_ERR(BT_ATT_ERR_WRITE_NOT_PERMITTED);
    }
    const size_t end = offset + len;
    if (end > sizeof(run_payload)) {
        return BT_GATT_ERR(BT_ATT_ERR_INVALID_OFFSET);
    }
    memcpy((uint8_t *)&run_payload + offset, buf, len);

    const size_t dev_offset = offsetof(struct zmk_split_run_behavior_payload, behavior_dev);
    if (end <= dev_offset || run_payload.behavior_dev[end - dev_offset - 1] != '\0') {
        return len; /* 続きを待つ */
    }
    struct zmk_behavior_binding binding = {
        .behavior_dev = run_payload.behavior_dev,
        .param1 = run_payload.data.param1,
        .param2 = run_payload.data.param2,
    };
    struct zmk_behavior_binding_event event = {.position = run_payload.data.position,
                                               .timestamp = k_uptime_get()};
    int err = run_payload.data.state ? behavior_keymap_binding_pressed(&binding, event)
                                     : behavior_keymap_binding_released(&binding, event);
    if (err < 0) {
        LOG_WRN("キーボードからの %s を実行できない (%d)", run_payload.behavior_dev, err);
    }
    return len;
}

/* 物理の配列の選択。 KOROBAR は 1 つだけなので受けて捨てる（キーボードは見つかるまで探すので置く）
 */
static ssize_t read_phys_layout(struct bt_conn *conn, const struct bt_gatt_attr *attr, void *buf,
                                uint16_t len, uint16_t offset) {
    uint8_t selected = 0;
    return bt_gatt_attr_read(conn, attr, buf, len, offset, &selected, sizeof(selected));
}

static ssize_t write_phys_layout(struct bt_conn *conn, const struct bt_gatt_attr *attr,
                                 const void *buf, uint16_t len, uint16_t offset, uint8_t flags) {
    if (offset + len > sizeof(uint8_t) || len == 0) {
        return BT_GATT_ERR(BT_ATT_ERR_INVALID_OFFSET);
    }
    return len;
}

/* Zephyr の中だけの型の写し（ZMK の service.c と同じ）。 入力の事象の特性の reg を description
 * に載せる */
struct gatt_cpf {
    uint8_t format;
    int8_t exponent;
    uint16_t unit;
    uint8_t name_space;
    uint16_t description;
} __packed;

static ssize_t read_input_cpf(struct bt_conn *conn, const struct bt_gatt_attr *attr, void *buf,
                              uint16_t len, uint16_t offset) {
    struct gatt_cpf value = {
        .format = 0x1B, /* Struct */
        .exponent = 0,
        .unit = sys_cpu_to_le16(0x2700), /* Unitless */
        .name_space = 0x01,              /* Bluetooth SIG */
        .description = sys_cpu_to_le16((uint16_t)(uintptr_t)attr->user_data),
    };
    return bt_gatt_attr_read(conn, attr, buf, len, offset, &value, sizeof(value));
}

#define INPUT_CHAR(reg)                                                                            \
    BT_GATT_CHARACTERISTIC(BT_UUID_DECLARE_128(ZMK_SPLIT_BT_INPUT_EVENT_UUID),                     \
                           BT_GATT_CHRC_NOTIFY, BT_GATT_PERM_READ_ENCRYPT, NULL, NULL, NULL),      \
        BT_GATT_CCC(ccc_changed, BT_GATT_PERM_READ_ENCRYPT | BT_GATT_PERM_WRITE_ENCRYPT),          \
        BT_GATT_DESCRIPTOR(BT_UUID_GATT_CPF, BT_GATT_PERM_READ, read_input_cpf, NULL,              \
                           (void *)(uintptr_t)(reg))

BT_GATT_SERVICE_DEFINE(
    link_svc, BT_GATT_PRIMARY_SERVICE(BT_UUID_DECLARE_128(ZMK_SPLIT_BT_SERVICE_UUID)),
    BT_GATT_CHARACTERISTIC(BT_UUID_DECLARE_128(ZMK_SPLIT_BT_CHAR_POSITION_STATE_UUID),
                           BT_GATT_CHRC_READ | BT_GATT_CHRC_NOTIFY, BT_GATT_PERM_READ_ENCRYPT,
                           read_position_state, NULL, position_state),
    BT_GATT_CCC(NULL, BT_GATT_PERM_READ_ENCRYPT | BT_GATT_PERM_WRITE_ENCRYPT),
    BT_GATT_CHARACTERISTIC(BT_UUID_DECLARE_128(ZMK_SPLIT_BT_CHAR_RUN_BEHAVIOR_UUID),
                           BT_GATT_CHRC_WRITE_WITHOUT_RESP, BT_GATT_PERM_WRITE_ENCRYPT, NULL,
                           write_run_behavior, &run_payload),
    BT_GATT_DESCRIPTOR(KOROBAR_UUID_NUM_OF_DIGITALS, BT_GATT_PERM_READ, read_num_of_positions, NULL,
                       &num_of_positions),
    INPUT_CHAR(KOROBAR_SPLIT_INPUT),
    BT_GATT_CHARACTERISTIC(BT_UUID_DECLARE_128(ZMK_SPLIT_BT_SELECT_PHYS_LAYOUT_UUID),
                           BT_GATT_CHRC_WRITE | BT_GATT_CHRC_READ,
                           BT_GATT_PERM_WRITE_ENCRYPT | BT_GATT_PERM_READ_ENCRYPT, read_phys_layout,
                           write_phys_layout, NULL), );

/* 玉・ボタン・つまみを 1 つの特性で送る（include/dt-bindings/korobar/inputs.h に理由） */
static const uint8_t input_regs[] = {KOROBAR_SPLIT_INPUT};
static const struct bt_gatt_attr *input_attrs[ARRAY_SIZE(input_regs)]; /* 値の属性 */

static void find_input_attrs(void) {
    for (size_t i = 0; i + 3 < link_svc.attr_count; i++) {
        const struct bt_gatt_attr *a = &link_svc.attrs[i];
        if (bt_uuid_cmp(a->uuid, BT_UUID_GATT_CHRC) != 0 ||
            bt_uuid_cmp(((struct bt_gatt_chrc *)a->user_data)->uuid,
                        BT_UUID_DECLARE_128(ZMK_SPLIT_BT_INPUT_EVENT_UUID)) != 0) {
            continue;
        }
        uint8_t reg = (uint8_t)(uintptr_t)link_svc.attrs[i + 3].user_data;
        for (size_t r = 0; r < ARRAY_SIZE(input_regs); r++) {
            if (input_regs[r] == reg) {
                input_attrs[r] = &link_svc.attrs[i + 1];
            }
        }
    }
}

/* ---- 入力の事象を送る ---- */

struct notify_item {
    const struct bt_gatt_attr *attr;
    struct zmk_split_input_event_payload payload;
};

K_MSGQ_DEFINE(notify_msgq, sizeof(struct notify_item), CONFIG_KOROBAR_LINK_QUEUE_SIZE, 4);
K_THREAD_STACK_DEFINE(notify_stack, CONFIG_KOROBAR_LINK_STACK_SIZE);
static struct k_work_q notify_q;

/* 列が溢れたとき。 捨てるのは移動（REL）を優先し、ボタンとキーの押す・離すを残す
   （離すを捨てると、キーボードの側で押されたままになる） */
static void queue_overflow(const struct notify_item *item) {
    if (item->payload.type == INPUT_EV_REL) {
        LOG_WRN("送る列が溢れた。 この移動を捨てる");
        return;
    }
    struct notify_item held[CONFIG_KOROBAR_LINK_QUEUE_SIZE];
    size_t n = 0;
    while (n < ARRAY_SIZE(held) && k_msgq_get(&notify_msgq, &held[n], K_NO_WAIT) == 0) {
        n++;
    }
    /* いちばん古い移動を捨てる。 移動が無ければいちばん古いもの */
    size_t drop = 0;
    for (size_t i = 0; i < n; i++) {
        if (held[i].payload.type == INPUT_EV_REL) {
            drop = i;
            break;
        }
    }
    LOG_WRN("送る列が溢れた。 古い事象を 1 つ捨てる（type %d）", held[drop].payload.type);
    for (size_t i = 0; i < n; i++) {
        if (i != drop) {
            k_msgq_put(&notify_msgq, &held[i], K_NO_WAIT);
        }
    }
    k_msgq_put(&notify_msgq, item, K_NO_WAIT);
}

static void notify_cb(struct k_work *work) {
    struct notify_item item;
    while (k_msgq_get(&notify_msgq, &item, K_NO_WAIT) == 0) {
        struct bt_conn *conn = link_conn_get();
        if (conn == NULL) {
            continue;
        }
        int err = bt_gatt_notify(conn, item.attr, &item.payload, sizeof(item.payload));
        if (err < 0) {
            LOG_WRN("キーボードへ送れない (%d)", err);
        }
        bt_conn_unref(conn);
    }
}

static K_WORK_DEFINE(notify_work, notify_cb);

bool korobar_link_active(void) { return atomic_get(&active) != 0; }

int korobar_link_report(uint8_t reg, uint8_t type, uint16_t code, int32_t value, bool sync) {
    if (!korobar_link_active()) {
        return -ENOTCONN;
    }
    for (size_t r = 0; r < ARRAY_SIZE(input_regs); r++) {
        if (input_regs[r] != reg || input_attrs[r] == NULL) {
            continue;
        }
        struct notify_item item = {
            .attr = input_attrs[r],
            .payload = {.type = type, .code = code, .value = value, .sync = sync ? 1 : 0},
        };
        if (k_msgq_put(&notify_msgq, &item, K_NO_WAIT) != 0) {
            queue_overflow(&item);
        }
        k_work_submit_to_queue(&notify_q, &notify_work);
        return 0;
    }
    return -ENODEV;
}

/* キーボードがつながり、暗号化され、入力の事象を購読したら真 */
/* 部品が無いとき（Kconfig で切ったとき）の代わり */
__weak void korobar_hid_forward_reset(void) {}
__weak void korobar_follow_layer_link(bool now) {}

static void update_active_cb(struct k_work *work) {
    bool now = false;
    struct bt_conn *conn = link_conn_get();
    if (conn != NULL) {
        now = bt_conn_get_security(conn) >= BT_SECURITY_L2;
        for (size_t r = 0; r < ARRAY_SIZE(input_attrs); r++) {
            now = now && input_attrs[r] != NULL &&
                  bt_gatt_is_subscribed(conn, input_attrs[r], BT_GATT_CCC_NOTIFY);
        }
        bt_conn_unref(conn);
    }
    bool was = atomic_set(&active, now) != 0;
    if (now == was) {
        return;
    }
    LOG_INF("キーボードと%s",
            now ? "つながった。 入力をキーボードへ回す" : "離れた。 手元の HID に戻す");
    /* 手元で押したままのボタン・キーをパソコンへ離し、キーボードへ送った記録を空にする */
    korobar_hid_forward_reset();
    if (now) {
        /* いる印（押したまま）。 キーボードはこれを見て今の層を送り直す。 離れると ZMK の
           input-split が 離すので、キーボードは KOROBAR がいなくなったと分かる */
        korobar_link_report(KOROBAR_SPLIT_INPUT, INPUT_EV_KEY, KOROBAR_CODE_PRESENT, 1, true);
    }
    korobar_follow_layer_link(now);
}

/* ---- 広告（キーボードに見つけてもらう） ---- */

static const struct bt_data link_ad[] = {
    BT_DATA_BYTES(BT_DATA_FLAGS, (BT_LE_AD_GENERAL | BT_LE_AD_NO_BREDR)),
    BT_DATA_BYTES(BT_DATA_UUID128_ALL, ZMK_SPLIT_BT_SERVICE_UUID),
};

static void first_bond(const struct bt_bond_info *info, void *user_data) {
    bt_addr_le_t *addr = user_data;
    if (bt_addr_le_cmp(addr, BT_ADDR_LE_NONE) == 0) {
        bt_addr_le_copy(addr, &info->addr);
    }
}

static void adv_stop(void) {
    if (adv != NULL) {
        bt_le_ext_adv_stop(adv);
        bt_le_ext_adv_delete(adv);
        adv = NULL;
    }
}

/* 組んだキーボードがあればそれだけに向けて（directed・低頻度）、無ければ誰にでも知らせる */
static void adv_cb(struct k_work *work) {
    adv_stop();
    if (!id_ready || !enabled) {
        return;
    }
    struct bt_conn *conn = link_conn_get();
    if (conn != NULL) {
        bt_conn_unref(conn);
        return;
    }

    bt_addr_le_t peer = *BT_ADDR_LE_NONE;
    bt_foreach_bond(link_id, first_bond, &peer);
    const bool bonded = bt_addr_le_cmp(&peer, BT_ADDR_LE_NONE) != 0;

    struct bt_le_adv_param param =
        BT_LE_ADV_PARAM_INIT(BT_LE_ADV_OPT_CONN, LINK_ADV_INT_MIN, LINK_ADV_INT_MAX, NULL);
    param.id = link_id;
    if (bonded) {
        param.peer = &peer;
        param.options |= BT_LE_ADV_OPT_DIR_MODE_LOW_DUTY;
    }

    int err = bt_le_ext_adv_create(&param, NULL, &adv);
    if (err < 0) {
        LOG_ERR("キーボード向けの広告のセットを作れない (%d)", err);
        return;
    }
    if (!bonded) {
        err = bt_le_ext_adv_set_data(adv, link_ad, ARRAY_SIZE(link_ad), NULL, 0);
        if (err < 0) {
            LOG_ERR("キーボード向けの広告を書けない (%d)", err);
            adv_stop();
            return;
        }
    }
    err = bt_le_ext_adv_start(adv, BT_LE_EXT_ADV_START_DEFAULT);
    if (err < 0) {
        LOG_ERR("キーボード向けの広告を始められない (%d)", err);
        adv_stop();
        return;
    }
    LOG_DBG("キーボード向けの広告を始めた（%s）", bonded ? "組んだキーボードだけ" : "誰にでも");
}

/* ---- 接続と組 ---- */

static enum bt_security_err link_pairing_accept(struct bt_conn *conn,
                                                const struct bt_conn_pairing_feat *const feat) {
    return BT_SECURITY_ERR_SUCCESS;
}

static void link_auth_cancel(struct bt_conn *conn) {}

/* ZMK の ble.c の「接続先が埋まっていれば断る」を、キーボードの接続だけ外す */
static const struct bt_conn_auth_cb link_auth_cb = {
    .pairing_accept = link_pairing_accept,
    .cancel = link_auth_cancel,
};

static bool is_link_identity(struct bt_conn *conn) {
    struct bt_conn_info info;
    if (!id_ready || bt_conn_get_info(conn, &info) < 0) {
        return false;
    }
    return info.role == BT_CONN_ROLE_PERIPHERAL && info.id == link_id;
}

static void on_connected(struct bt_conn *conn, uint8_t err) {
    if (!is_link_identity(conn)) {
        return;
    }
    if (err) {
        k_work_submit(&adv_work);
        return;
    }
    k_mutex_lock(&conn_lock, K_FOREVER);
    if (link_conn == NULL) {
        link_conn = bt_conn_ref(conn);
    }
    k_mutex_unlock(&conn_lock);
    int ret = bt_conn_auth_cb_overlay(conn, &link_auth_cb);
    if (ret < 0) {
        LOG_WRN("キーボードの接続の認証を差し替えられない (%d)", ret);
    }
    LOG_INF("キーボードがつながった");
    k_work_submit(&update_active_work);
}

static void on_disconnected(struct bt_conn *conn, uint8_t reason) {
    k_mutex_lock(&conn_lock, K_FOREVER);
    bool mine = link_conn != NULL && link_conn == conn;
    if (mine) {
        bt_conn_unref(link_conn);
        link_conn = NULL;
    }
    k_mutex_unlock(&conn_lock);
    if (mine) {
        LOG_INF("キーボードが離れた (0x%02x)", reason);
        k_work_submit(&update_active_work);
    }
}

static void on_security_changed(struct bt_conn *conn, bt_security_t level,
                                enum bt_security_err err) {
    if (is_link_conn(conn)) {
        k_work_submit(&update_active_work);
    }
}

/* 接続の入れ物が空いてから広告を始め直す */
static void on_recycled(void) { k_work_submit(&adv_work); }

BT_CONN_CB_DEFINE(link_conn_cb) = {
    .connected = on_connected,
    .disconnected = on_disconnected,
    .security_changed = on_security_changed,
    .recycled = on_recycled,
};

static bt_addr_le_t paired_addr;

static void drop_other_bond(const struct bt_bond_info *info, void *user_data) {
    if (bt_addr_le_cmp(&info->addr, &paired_addr) != 0) {
        bt_unpair(link_id, &info->addr);
    }
}

/* ZMK の ble.c がキーボードを接続先に入れていたら外す。 キーボードの組は 1 つだけ残す */
static void after_pairing_cb(struct k_work *work) {
    int idx = zmk_ble_profile_index(&paired_addr);
    if (idx >= 0) {
        if (idx == zmk_ble_active_profile_index()) {
            /* 識別 0 の組を消すだけなので、識別 1 のキーボードの組は残る */
            zmk_ble_clear_bonds();
            LOG_INF("キーボードを接続先 %d から外した", idx);
        } else {
            LOG_WRN("キーボードが接続先 %d に入った。 その接続先で BT_CLR すると外れる", idx);
        }
    }
    bt_foreach_bond(link_id, drop_other_bond, NULL);
}

static K_WORK_DEFINE(after_pairing_work, after_pairing_cb);

static void on_pairing_complete(struct bt_conn *conn, bool bonded) {
    if (!is_link_conn(conn)) {
        return;
    }
    bt_addr_le_copy(&paired_addr, bt_conn_get_dst(conn));
    LOG_INF("キーボードと組んだ");
    /* ble.c の pairing_complete が済んでから直す */
    k_work_submit(&after_pairing_work);
}

static struct bt_conn_auth_info_cb link_auth_info_cb = {
    .pairing_complete = on_pairing_complete,
};

/* ---- つなぎ直す・やめる（&korobar_link） ---- */

#define SETTINGS_KEY "korobar_link/enabled"

static void save_enabled(void) {
    if (!IS_ENABLED(CONFIG_SETTINGS)) {
        return;
    }
    int err = settings_save_one(SETTINGS_KEY, &enabled, sizeof(enabled));
    if (err < 0) {
        LOG_WRN("つながりの設定を残せない (%d)", err);
    }
}

static void forget_keyboard(void) {
    if (!id_ready) {
        return;
    }
    /* 組を消すと、つながっていれば切れる */
    int err = bt_unpair(link_id, NULL);
    if (err < 0) {
        LOG_WRN("キーボードとの組を消せない (%d)", err);
    }
}

void korobar_link_pair(void) {
    LOG_INF("キーボードとつなぎ直す");
    enabled = true;
    save_enabled();
    forget_keyboard();
    k_work_submit(&adv_work);
}

/* 離れて知らせるのをやめる。 組は残すので、ON で同じキーボードにまたつながる。
   キーボードのキーマップから押されると behavior の実行で届く（GATT
   の書き込みの中なので、切るのは後で） */
static void off_cb(struct k_work *work) {
    struct bt_conn *conn = link_conn_get();
    if (conn != NULL) {
        bt_conn_disconnect(conn, BT_HCI_ERR_REMOTE_USER_TERM_CONN);
        bt_conn_unref(conn);
    }
    adv_stop();
}

static K_WORK_DEFINE(off_work, off_cb);

void korobar_link_off(void) {
    LOG_INF("キーボードから離れる");
    enabled = false;
    save_enabled();
    k_work_submit(&off_work);
}

void korobar_link_on(void) {
    LOG_INF("キーボードとつなぐ");
    enabled = true;
    save_enabled();
    k_work_submit(&adv_work);
}

/* ---- 始め ---- */

#if IS_ENABLED(CONFIG_SETTINGS)
static int link_settings_set(const char *name, size_t len, settings_read_cb read_cb, void *cb_arg) {
    const char *next;
    if (settings_name_steq(name, "enabled", &next) && next == NULL) {
        bool v;
        if (len != sizeof(v) || read_cb(cb_arg, &v, sizeof(v)) != sizeof(v)) {
            return -EINVAL;
        }
        enabled = v;
        return 0;
    }
    return -ENOENT;
}

/* 識別 1 を用意する。 Bluetooth の settings（識別の一覧）を読んだ後に呼ばれる。
   アドレスは識別 0（nRF の工場で書かれた static random）の下位の 1 ビットを反転したもの。
   settings を消しても同じアドレスになり、キーボードの側の周辺のアドレスの枠が埋まらない */
#endif

static int link_settings_commit(void) {
    bt_addr_le_t addrs[CONFIG_BT_ID_MAX];
    size_t count = ARRAY_SIZE(addrs);
    bt_id_get(addrs, &count);
    if (count == 0) {
        LOG_ERR("識別 0 が無い");
        return 0;
    }
    if (count < 2) {
        bt_addr_le_t addr = addrs[0];
        addr.a.val[0] ^= 0x01;
        int id = bt_id_create(&addr, NULL);
        if (id < 0) {
            LOG_WRN("識別 0 から識別 1 のアドレスを作れない (%d)。 乱数で作る", id);
            id = bt_id_create(NULL, NULL);
        }
        if (id < 0) {
            LOG_ERR("キーボード用の識別を作れない (%d)", id);
            return 0;
        }
    }
    link_id = 1;
    id_ready = true;
    k_work_submit(&adv_work);
    return 0;
}

#if IS_ENABLED(CONFIG_SETTINGS)
static struct settings_handler link_settings = {
    .name = "korobar_link",
    .h_set = link_settings_set,
    .h_commit = link_settings_commit,
};
#else
/* settings が無いとき（BabbleSim の試験など）は、Bluetooth が始まった後に識別を用意する */
static void identity_cb(struct k_work *work) { link_settings_commit(); }
static K_WORK_DEFINE(identity_work, identity_cb);
#endif

static int link_init(void) {
    find_input_attrs();
    static const struct k_work_queue_config cfg = {.name = "korobar_link"};
    k_work_queue_start(&notify_q, notify_stack, K_THREAD_STACK_SIZEOF(notify_stack),
                       CONFIG_KOROBAR_LINK_PRIORITY, &cfg);
    bt_conn_auth_info_cb_register(&link_auth_info_cb);
#if IS_ENABLED(CONFIG_SETTINGS)
    /* 動的な settings の handler は、Bluetooth の静的な handler の後に commit される */
    return settings_register(&link_settings);
#else
    k_work_submit(&identity_work);
    return 0;
#endif
}

SYS_INIT(link_init, APPLICATION, CONFIG_APPLICATION_INIT_PRIORITY);
