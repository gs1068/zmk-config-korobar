import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { demoBackend, deviceBackend, type SettingsBackend } from "./device";
import { clamp, DEFAULTS, type KorobarSettings, type SettingKey } from "./settings";

export type Mode = "none" | "device" | "demo";
export type SaveState =
  { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: number } | { kind: "error"; message: string };

export function useKorobar(app: UseZMKAppReturn) {
  const [mode, setMode] = useState<Mode>("none");
  const [settings, setSettings] = useState<KorobarSettings>(DEFAULTS);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const backend = useRef<SettingsBackend | null>(null);
  /* 続けて動かしたとき（つまみを回し続ける）は最後の値だけ送る */
  const pending = useRef(new Map<SettingKey, ReturnType<typeof setTimeout>>());

  const attach = useCallback(async (b: SettingsBackend, m: Mode) => {
    backend.current = b;
    try {
      const values = await b.readAll();
      setLoadError(null);
      setSettings(values);
      setMode(m);
    } catch (e) {
      backend.current = null;
      setLoadError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  /* 機器につながったら、KOROBAR の設定の窓口を探す（見つからなければ KOROBAR ではない） */
  const connected = app.isConnected && Boolean(app.state.customSubsystems);
  const device = useMemo((): { backend: SettingsBackend } | { error: string } | null => {
    if (!connected) return null;
    try {
      return { backend: deviceBackend(app) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
    // app の中身が変わるたびに作り直さない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, app.state.customSubsystems]);
  const deviceBackendNow = device && "backend" in device ? device.backend : null;

  /* 見つかったら KOROBAR の値を読み、KOROBAR の側の変更を受ける */
  useEffect(() => {
    if (!deviceBackendNow) return;
    let live = true;
    backend.current = deviceBackendNow;
    deviceBackendNow.readAll().then(
      (values) => {
        if (!live) return;
        setLoadError(null);
        setSettings(values);
        setMode("device");
      },
      (e: unknown) => {
        if (!live) return;
        backend.current = null;
        setLoadError(e instanceof Error ? e.message : String(e));
      },
    );
    const unsubscribe = deviceBackendNow.subscribe((key, value) => {
      if (live) setSettings((s) => ({ ...s, [key]: value }));
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, [deviceBackendNow]);

  const startDemo = useCallback(() => attach(demoBackend(), "demo"), [attach]);
  const leave = useCallback(() => {
    if (mode === "device") {
      app.disconnect();
    }
    backend.current = null;
    setMode("none");
  }, [app, mode]);

  const set = useCallback((key: SettingKey, value: number) => {
    const v = clamp(key, value);
    setSettings((s) => ({ ...s, [key]: v }));
    const timers = pending.current;
    clearTimeout(timers.get(key));
    timers.set(
      key,
      setTimeout(async () => {
        timers.delete(key);
        if (!backend.current) return;
        setSave({ kind: "saving" });
        try {
          await backend.current.write(key, v);
          setSave({ kind: "saved", at: Date.now() });
        } catch (e) {
          setSave({ kind: "error", message: e instanceof Error ? e.message : String(e) });
        }
      }, 180),
    );
  }, []);

  /* 出荷時に戻した後など、KOROBAR の値を読み直す */
  const reload = useCallback(async () => {
    if (!backend.current) return;
    setSettings(await backend.current.readAll());
  }, []);

  /* 機器が離れたら、つないでいない画面に戻す */
  const shownMode: Mode = mode === "device" && !connected ? "none" : mode;
  const shownError = device && "error" in device ? device.error : loadError;

  return { mode: shownMode, settings, set, save, report: setSave, loadError: shownError, startDemo, leave, reload };
}
