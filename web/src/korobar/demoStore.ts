/*
 * このブラウザに残す値（見本の設定・割り当て・つまみと、本体の色）。 localStorage の鍵はここにまとめる。
 */

export const DEMO_KEYS = {
  settings: "korobar-demo-settings-v2",
  keymap: "korobar-demo-keymap",
  knob: "korobar-demo-knob",
  /* 本体の色。 見本でも機器でも使う（JSON ではなく "white" / "black" をそのまま残す） */
  body: "korobar-body",
} as const;

/* 見本を出荷時に戻すときに消す鍵。 本体の色は割り当てや設定ではないので残す */
export const DEMO_RESET_KEYS = [DEMO_KEYS.settings, DEMO_KEYS.keymap, DEMO_KEYS.knob] as const;

export interface LocalStore<T> {
  load(): T;
  save(value: T): void;
}

/* 残した値を JSON で読み書きする。 読めない・形が違う（parse が null を返す）ときは fallback */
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

/* 見本でも「保存中」が一瞬見えるように待つ */
export function fakeLatency(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
