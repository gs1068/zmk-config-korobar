/*
 * KOROBAR の設定の読み書き。 KOROBAR の設定は ZMK の派生版の custom settings に「korobar」の名前で載っているので、
 * custom settings の窓口（cormoran_custom_settings）に、korobar の番号を付けて頼む。
 */
import {
  Notification,
  Request,
  Response,
  SettingWriteMode,
} from "../proto/cormoran/zmk/custom_settings/custom_settings";
import { DEMO_KEYS, fakeLatency, localStore } from "./demoStore";
import { customRpc } from "./rpc";
import { clamp, DEFAULTS, isSettingKey, KEYS, type KorobarSettings, parseSettings, type SettingKey } from "./settings";
import type { StudioApp } from "./types";

const SETTINGS_SUBSYSTEM = "cormoran_custom_settings";
const KOROBAR_SUBSYSTEM = "korobar";

export interface SettingsBackend {
  readAll(): Promise<KorobarSettings>;
  write(key: SettingKey, value: number): Promise<void>;
  /* KOROBAR の側で値が変わった（ボタンで置き方を変えた・DYA Studio で変えた）ときに呼ぶ */
  subscribe(onChange: (key: SettingKey, value: number) => void): () => void;
}

class NotKorobarError extends Error {
  constructor() {
    super("つないだ機器は KOROBAR ではないか、ファームが古い（KOROBAR の設定が見つからない）");
  }
}

/* 知らせのうち、KOROBAR の設定の変更だけを取り出す */
function settingChange(payload: Uint8Array, korobarIndex: number): { key: SettingKey; value: number } | null {
  let decoded;
  try {
    decoded = Notification.decode(payload);
  } catch {
    return null;
  }
  const s = decoded.setting?.setting;
  if (s?.customSubsystemIndex !== korobarIndex || !isSettingKey(s.key)) return null;
  const v = s.value?.int32Value;
  return v === undefined ? null : { key: s.key, value: clamp(s.key, v) };
}

export function deviceBackend(app: StudioApp): SettingsBackend {
  const rpc = customRpc(app, SETTINGS_SUBSYSTEM, { Request, Response });
  const korobar = app.findSubsystem(KOROBAR_SUBSYSTEM);
  if (!rpc || !korobar) throw new NotKorobarError();
  const ref = (key: SettingKey) => ({ customSubsystemIndex: korobar.index, key, source: 0 });

  return {
    async readAll() {
      const out = { ...DEFAULTS };
      for (const key of KEYS) {
        const r = await rpc.call({ getSetting: { setting: ref(key), requireMeta: false, requireDefault: false } });
        const v = r.getSetting?.setting?.value?.int32Value;
        if (v !== undefined) out[key] = clamp(key, v);
      }
      return out;
    },
    async write(key, value) {
      await rpc.call({
        writeSetting: {
          setting: ref(key),
          value: { int32Value: clamp(key, value) },
          mode: SettingWriteMode.SETTING_WRITE_MODE_PERSIST,
        },
      });
    },
    subscribe(onChange) {
      return app.onNotification({
        type: "custom",
        subsystemIndex: rpc.index,
        callback: (n) => {
          const c = settingChange(n.payload, korobar.index);
          if (c) onChange(c.key, c.value);
        },
      });
    },
  };
}

/* 機器が無くても触れる見本。 値はこのブラウザに残す */
export function demoBackend(): SettingsBackend {
  const store = localStore(DEMO_KEYS.settings, parseSettings, () => ({ ...DEFAULTS }));
  return {
    readAll() {
      return Promise.resolve(store.load());
    },
    async write(key, value) {
      store.save({ ...store.load(), [key]: clamp(key, value) });
      await fakeLatency();
    },
    subscribe() {
      /* 見本は KOROBAR の側から値が変わらないので、外すものも無い */
      return () => undefined;
    },
  };
}
