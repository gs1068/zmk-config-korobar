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
  subscribe(onChange: (key: SettingKey, value: number) => void): () => void;
}

class NotKorobarError extends Error {
  constructor() {
    super("つないだ機器は KOROBAR ではないか、ファームが古い（KOROBAR の設定が見つからない）");
  }
}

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
      return () => undefined;
    },
  };
}
