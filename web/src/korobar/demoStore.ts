export const DEMO_KEYS = {
  settings: "korobar-demo-settings-v2",
  keymap: "korobar-demo-keymap",
  knob: "korobar-demo-knob",
  /* JSON ではなく "white" / "black" をそのまま残す（見本でも機器でも使う） */
  body: "korobar-body",
} as const;

/* 本体の色は割り当てや設定ではないので消さない */
export const DEMO_RESET_KEYS = [DEMO_KEYS.settings, DEMO_KEYS.keymap, DEMO_KEYS.knob] as const;

export interface LocalStore<T> {
  load(): T;
  save(value: T): void;
}

export function localStore<T>(key: string, parse: (raw: unknown) => T | null, fallback: () => T): LocalStore<T> {
  return {
    load() {
      const s = localStorage.getItem(key);
      if (s === null) return fallback();
      try {
        return parse(JSON.parse(s)) ?? fallback();
      } catch {
        return fallback();
      }
    },
    save(value) {
      localStorage.setItem(key, JSON.stringify(value));
    },
  };
}

export function fakeLatency(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
