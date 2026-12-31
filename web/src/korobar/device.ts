/*
 * KOROBAR との読み書き。 KOROBAR の設定は ZMK の派生版の custom settings に「korobar」の名前で載っているので、
 * custom settings の窓口（cormoran_custom_settings）に、korobar の番号を付けて頼む。
 */
import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { ZMKCustomSubsystem } from "@cormoran/zmk-studio-react-hook";
import type { RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";

import {
  Notification,
  Request,
  Response,
  SettingWriteMode,
} from "../proto/cormoran/zmk/custom_settings/custom_settings";
import { clamp, DEFAULTS, KEYS, type KorobarSettings, type SettingKey } from "./settings";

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

export function deviceBackend(app: UseZMKAppReturn): SettingsBackend {
  const settings = app.findSubsystem(SETTINGS_SUBSYSTEM);
  const korobar = app.findSubsystem(KOROBAR_SUBSYSTEM);
  const connection: RpcConnection | null = app.state.connection;
  if (!settings || !korobar || !connection) {
    throw new NotKorobarError();
  }
  const service = new ZMKCustomSubsystem(connection, settings.index);
  const ref = (key: SettingKey) => ({ customSubsystemIndex: korobar.index, key, source: 0 });

  const call = async (request: Request): Promise<Response> => {
    const payload = await service.callRPC(Request.encode(request).finish());
    if (!payload) {
      throw new Error("KOROBAR から返事が無い");
    }
    const response = Response.decode(payload);
    if (response.error) {
      throw new Error(response.error.message);
    }
    return response;
  };

  return {
    async readAll() {
      const out = { ...DEFAULTS };
      for (const key of KEYS) {
        const r = await call({ getSetting: { setting: ref(key), requireMeta: false, requireDefault: false } });
        const v = r.getSetting?.setting?.value?.int32Value;
        if (v !== undefined) {
          out[key] = clamp(key, v);
        }
      }
      return out;
    },
    async write(key, value) {
      await call({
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
        subsystemIndex: settings.index,
        callback: (n) => {
          let decoded;
          try {
            decoded = Notification.decode(n.payload);
          } catch {
            return;
          }
          const s = decoded.setting?.setting;
          if (s?.customSubsystemIndex !== korobar.index) {
            return;
          }
          const key = s.key as SettingKey;
          const v = s.value?.int32Value;
          if (KEYS.includes(key) && v !== undefined) {
            onChange(key, clamp(key, v));
          }
        },
      });
    },
  };
}

/* 機器が無くても触れる見本。 値はこのブラウザに残す */
export function demoBackend(): SettingsBackend {
  const STORE = "korobar-demo-settings-v2";
  const load = (): KorobarSettings => {
    try {
      return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(STORE) ?? "{}") as Partial<KorobarSettings>) };
    } catch {
      return { ...DEFAULTS };
    }
  };
  return {
    readAll() {
      return Promise.resolve(load());
    },
    async write(key, value) {
      const s = load();
      s[key] = clamp(key, value);
      localStorage.setItem(STORE, JSON.stringify(s));
      await new Promise((r) => setTimeout(r, 120));
    },
    subscribe() {
      /* 見本は KOROBAR の側から値が変わらないので、外すものも無い */
      return () => undefined;
    },
  };
}
