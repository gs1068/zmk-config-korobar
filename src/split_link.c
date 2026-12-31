#include <stddef.h>
#include <string.h>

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

/* キーボードは本家の ZMK で組むので、fork の見出しでなく本家の split/bluetooth/uuid.h・service.h を写す */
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
#include "lib/link_drop.h"

LOG_MODULE_REGISTER(korobar_link, CONFIG_ZMK_LOG_LEVEL);

BUILD_ASSERT(CONFIG_BT_ID_MAX >= 2, "キーボード用の識別が要る（CONFIG_BT_ID_MAX=2）");
BUILD_ASSERT(CONFIG_BT_EXT_ADV_MAX_ADV_SET >= 2, "HID とキーボードで広告のセットが 2 つ要る");

/* 0.625 ms 単位で 500〜600 ms。 HID の広告より遅くして、キーボードが無いときの電池の減りを抑える */
#define LINK_ADV_INT_MIN 0x0320
#define LINK_ADV_INT_MAX 0x03C0

/* ZMK の ble.c は周辺の接続をどれもパソコンとみなすので、キーボードは識別 1 に分ける */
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

/* 本家の position state の大きさ */
#define POSITION_STATE_LEN 16
static uint8_t position_state[POSITION_STATE_LEN];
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
        return len;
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

/* 配列は 1 つだが、キーボードはこの特性を探すので置く */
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

/* Zephyr の中だけの型の写し（ZMK の service.c と同じ） */
#define CPF_FORMAT_STRUCT 0x1B
#define CPF_UNIT_UNITLESS 0x2700
#define CPF_NAMESPACE_BT_SIG 0x01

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
        .format = CPF_FORMAT_STRUCT,
        .exponent = 0,
        .unit = sys_cpu_to_le16(CPF_UNIT_UNITLESS),
        .name_space = CPF_NAMESPACE_BT_SIG,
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

static const struct bt_gatt_attr *input_attr;

static void find_input_attr(void) {
    input_attr = bt_gatt_find_by_uuid(link_svc.attrs, link_svc.attr_count,
                                      BT_UUID_DECLARE_128(ZMK_SPLIT_BT_INPUT_EVENT_UUID));
    if (input_attr == NULL) {
        LOG_ERR("入力の事象の特性が無い");
    }
}

struct notify_item {
    struct zmk_split_input_event_payload payload;
};

K_MSGQ_DEFINE(notify_msgq, sizeof(struct notify_item), CONFIG_KOROBAR_LINK_QUEUE_SIZE, 4);
K_THREAD_STACK_DEFINE(notify_stack, CONFIG_KOROBAR_LINK_STACK_SIZE);
static struct k_work_q notify_q;
/* 溢れたときの入れ直しに、ほかの出し入れが混ざって順番が変わらないよう 1 本にする */
static K_MUTEX_DEFINE(queue_lock);

static struct link_event event_of(const struct notify_item *item) {
    return (struct link_event){item->payload.type, item->payload.code, item->payload.value};
}

static void queue_overflow(const struct notify_item *item) {
    struct notify_item held[CONFIG_KOROBAR_LINK_QUEUE_SIZE];
    struct link_event events[CONFIG_KOROBAR_LINK_QUEUE_SIZE];
    size_t n = 0;
    while (n < ARRAY_SIZE(held) && k_msgq_get(&notify_msgq, &held[n], K_NO_WAIT) == 0) {
        events[n] = event_of(&held[n]);
        n++;
    }
    const struct link_event incoming = event_of(item);
    size_t drop[2];
    const size_t drops = link_drop(events, n, &incoming, INPUT_EV_REL, INPUT_EV_KEY, drop);
    LOG_WRN("送る列が溢れた。 %d 個捨てる", (int)drops);
    for (size_t i = 0; i < n; i++) {
        if (i != drop[0] && (drops < 2 || i != drop[1])) {
            k_msgq_put(&notify_msgq, &held[i], K_NO_WAIT);
        }
    }
    if (drop[0] != LINK_DROP_INCOMING) {
        k_msgq_put(&notify_msgq, item, K_NO_WAIT);
    }
}

static void notify_cb(struct k_work *work) {
    struct notify_item item;
    for (;;) {
        k_mutex_lock(&queue_lock, K_FOREVER);
        const int got = k_msgq_get(&notify_msgq, &item, K_NO_WAIT);
        k_mutex_unlock(&queue_lock);
        if (got != 0) {
            break;
        }
        struct bt_conn *conn = link_conn_get();
        if (conn == NULL) {
            continue;
        }
        int err = bt_gatt_notify(conn, input_attr, &item.payload, sizeof(item.payload));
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
    if (reg != KOROBAR_SPLIT_INPUT || input_attr == NULL) {
        return -ENODEV;
    }
    const struct notify_item item = {
        .payload = {.type = type, .code = code, .value = (uint32_t)value, .sync = sync ? 1 : 0},
    };
    k_mutex_lock(&queue_lock, K_FOREVER);
    if (k_msgq_put(&notify_msgq, &item, K_NO_WAIT) != 0) {
        queue_overflow(&item);
    }
    k_mutex_unlock(&queue_lock);
    k_work_submit_to_queue(&notify_q, &notify_work);
    return 0;
}

static void update_active_cb(struct k_work *work) {
    bool now = false;
    struct bt_conn *conn = link_conn_get();
    if (conn != NULL) {
        now = bt_conn_get_security(conn) >= BT_SECURITY_L2 && input_attr != NULL &&
              bt_gatt_is_subscribed(conn, input_attr, BT_GATT_CCC_NOTIFY);
        bt_conn_unref(conn);
    }
    bool was = atomic_set(&active, now) != 0;
    if (now == was) {
        return;
    }
    LOG_INF("キーボードと%s",
            now ? "つながった。 入力をキーボードへ回す" : "離れた。 手元の HID に戻す");
    korobar_hid_forward_reset();
    if (now) {
        /* 離れると input-split がこの KEY を離し、キーボードは KOROBAR がいなくなったと分かる */
        korobar_link_report(KOROBAR_SPLIT_INPUT, INPUT_EV_KEY, KOROBAR_CODE_PRESENT, 1, true);
    }
    korobar_follow_layer_link(now);
}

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

static bool is_link_identity(struct bt_conn *conn);

static void find_link_identity(struct bt_conn *conn, void *found) {
    if (is_link_identity(conn)) {
        *(bool *)found = true;
    }
}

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
    /* on_connected は別のスレッドなので、link_conn より先につながっていることがある */
    bool connecting = false;
    bt_conn_foreach(BT_CONN_TYPE_LE, find_link_identity, &connecting);
    if (connecting) {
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

static enum bt_security_err link_pairing_accept(struct bt_conn *conn,
                                                const struct bt_conn_pairing_feat *const feat) {
    return BT_SECURITY_ERR_SUCCESS;
}

static void link_auth_cancel(struct bt_conn *conn) {}

/* ZMK の ble.c は接続先が埋まっていると組を断るので、キーボードの接続だけ差し替える */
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
    k_work_submit(&adv_work);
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

/* 接続の入れ物が空いてからでないと広告を始められない */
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

/* &korobar_link は GATT の書き込みの中で届くので、フラッシュ・組の削除・切断は作業列で行う */
#define SETTINGS_NAME "korobar_link"
#define SETTINGS_ENABLED "enabled"

static void save_cb(struct k_work *work) {
    if (!IS_ENABLED(CONFIG_SETTINGS)) {
        return;
    }
    int err = settings_save_one(SETTINGS_NAME "/" SETTINGS_ENABLED, &enabled, sizeof(enabled));
    if (err < 0) {
        LOG_WRN("つながりの設定を残せない (%d)", err);
    }
}

static K_WORK_DEFINE(save_work, save_cb);

static void forget_keyboard(void) {
    if (!id_ready) {
        return;
    }
    int err = bt_unpair(link_id, NULL);
    if (err < 0) {
        LOG_WRN("キーボードとの組を消せない (%d)", err);
    }
}

static void pair_cb(struct k_work *work) {
    forget_keyboard();
    k_work_submit(&adv_work);
}

static K_WORK_DEFINE(pair_work, pair_cb);

void korobar_link_pair(void) {
    LOG_INF("キーボードとつなぎ直す");
    enabled = true;
    k_work_submit(&save_work);
    k_work_submit(&pair_work);
}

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
    k_work_submit(&save_work);
    k_work_submit(&off_work);
}

void korobar_link_on(void) {
    LOG_INF("キーボードとつなぐ");
    enabled = true;
    k_work_submit(&save_work);
    k_work_submit(&adv_work);
}

#if IS_ENABLED(CONFIG_SETTINGS)
static int link_settings_set(const char *name, size_t len, settings_read_cb read_cb, void *cb_arg) {
    const char *next;
    if (settings_name_steq(name, SETTINGS_ENABLED, &next) && next == NULL) {
        bool v;
        if (len != sizeof(v) || read_cb(cb_arg, &v, sizeof(v)) != sizeof(v)) {
            return -EINVAL;
        }
        enabled = v;
        return 0;
    }
    return -ENOENT;
}
#endif

/* 識別 0 の下位 1 ビットを反転して、settings を消してもキーボードの側のアドレスの枠が埋まらない */
static int link_settings_commit(void) {
    bt_addr_le_t addrs[CONFIG_BT_ID_MAX];
    size_t count = ARRAY_SIZE(addrs);
    bt_id_get(addrs, &count);
    if (count == 0) {
        LOG_ERR("識別 0 が無い");
        return 0;
    }
    int id = 1;
    if (count < 2) {
        bt_addr_le_t addr = addrs[0];
        addr.a.val[0] ^= 0x01;
        id = bt_id_create(&addr, NULL);
        if (id < 0) {
            LOG_WRN("識別 0 から識別 1 のアドレスを作れない (%d)。 乱数で作る", id);
            id = bt_id_create(NULL, NULL);
        }
        if (id < 0) {
            LOG_ERR("キーボード用の識別を作れない (%d)", id);
            return 0;
        }
    }
    link_id = (uint8_t)id;
    id_ready = true;
    k_work_submit(&adv_work);
    return 0;
}

#if IS_ENABLED(CONFIG_SETTINGS)
static struct settings_handler link_settings = {
    .name = SETTINGS_NAME,
    .h_set = link_settings_set,
    .h_commit = link_settings_commit,
};
#else
static void identity_cb(struct k_work *work) { link_settings_commit(); }
static K_WORK_DEFINE(identity_work, identity_cb);
#endif

static int link_init(void) {
    find_input_attr();
    static const struct k_work_queue_config cfg = {.name = "korobar_link"};
    k_work_queue_start(&notify_q, notify_stack, K_THREAD_STACK_SIZEOF(notify_stack),
                       CONFIG_KOROBAR_LINK_PRIORITY, &cfg);
    bt_conn_auth_info_cb_register(&link_auth_info_cb);
#if IS_ENABLED(CONFIG_SETTINGS)
    /* 動的な handler は Bluetooth の静的な handler（識別の一覧）の後に commit される */
    return settings_register(&link_settings);
#else
    k_work_submit(&identity_work);
    return 0;
#endif
}

SYS_INIT(link_init, APPLICATION, CONFIG_APPLICATION_INIT_PRIORITY);
