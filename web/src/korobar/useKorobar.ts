import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { demoBackend, deviceBackend, type SettingsBackend } from "./device";
import { clamp, DEFAULTS, type KorobarSettings, type SettingKey } from "./settings";
import { errorMessage, type Mode, type ReportSave, type SaveState } from "./types";
import { useStudioApp } from "./useBackend";
import { useSaver } from "./useSaver";

/* 続けて動かしたとき（つまみを回し続ける）は、止まってからこの間をおいて最後の値だけ送る */
const WRITE_DELAY_MS = 180;

export interface KorobarState {
  mode: Mode;
  settings: KorobarSettings;
  set: (key: SettingKey, value: number) => void;
  save: SaveState;
  report: ReportSave;
  /* KOROBAR の設定を読めなかったとき（はじめの画面に出す） */
  loadError: string | null;
  startDemo: () => Promise<void>;
  leave: () => void;
  /* KOROBAR の値を読み直す。 読めなければ投げる（呼ぶ側が保存の札に出す） */
  reload: () => Promise<void>;
}

export function useKorobar(app: UseZMKAppReturn): KorobarState {
  const studio = useStudioApp(app);
  const { disconnect } = app;
  const [mode, setMode] = useState<Mode>("none");
  const [settings, setSettings] = useState<KorobarSettings>(DEFAULTS);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const backend = useRef<SettingsBackend | null>(null);
  const pending = useRef(new Map<SettingKey, ReturnType<typeof setTimeout>>());
  const pendingWrites = useRef(new Map<SettingKey, () => Promise<void>>());
  const saver = useSaver(setSave);

  /* まだ送っていない値を捨てる（相手が替わる・離れるとき。 前の相手の値を次の相手に書かない） */
  const dropPending = useCallback(() => {
    for (const t of pending.current.values()) clearTimeout(t);
    pending.current.clear();
    pendingWrites.current.clear();
  }, []);
  useEffect(() => dropPending, [dropPending]);
  useEffect(() => {
    const flush = () => {
      for (const t of pending.current.values()) clearTimeout(t);
      pending.current.clear();
      for (const write of pendingWrites.current.values()) void write();
      pendingWrites.current.clear();
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  const attach = useCallback(
    async (b: SettingsBackend, m: Mode) => {
      dropPending();
      backend.current = b;
      try {
        const values = await b.readAll();
        if (backend.current !== b) return;
        setLoadError(null);
        setSettings(values);
        setMode(m);
      } catch (e) {
        if (backend.current !== b) return;
        backend.current = null;
        setLoadError(errorMessage(e));
      }
    },
    [dropPending],
  );

  /* 機器につながったら、KOROBAR の設定の窓口を探す（見つからなければ KOROBAR ではない） */
  const connected = app.isConnected && Boolean(app.state.customSubsystems);
  const device = useMemo((): { backend: SettingsBackend } | { error: string } | null => {
    if (!connected) return null;
    try {
      return { backend: deviceBackend(studio) };
    } catch (e) {
      return { error: errorMessage(e) };
    }
  }, [connected, studio]);
  const deviceBackendNow = device && "backend" in device ? device.backend : null;

  /* 見つかったら KOROBAR の値を読み、KOROBAR の側の変更を受ける */
  useEffect(() => {
    if (!deviceBackendNow) return;
    let live = true;
    dropPending();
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
        setLoadError(errorMessage(e));
      },
    );
    const unsubscribe = deviceBackendNow.subscribe((key, value) => {
      if (live) setSettings((s) => ({ ...s, [key]: value }));
    });
    return () => {
      live = false;
      unsubscribe();
      if (backend.current === deviceBackendNow) {
        dropPending();
        backend.current = null;
      }
    };
  }, [deviceBackendNow, dropPending]);

  const startDemo = useCallback(() => attach(demoBackend(), "demo"), [attach]);
  const leave = useCallback(() => {
    if (mode === "device") disconnect();
    dropPending();
    backend.current = null;
    setMode("none");
  }, [disconnect, mode, dropPending]);

  const set = useCallback(
    (key: SettingKey, value: number) => {
      const v = clamp(key, value);
      setSettings((s) => ({ ...s, [key]: v }));
      /* 書く相手は今の相手に決めておく（送るまでに替わっても、前の相手の値を次の相手に書かない） */
      const b = backend.current;
      if (!b) return;
      const timers = pending.current;
      const writes = pendingWrites.current;
      clearTimeout(timers.get(key));
      writes.set(key, () => b.write(key, v));
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          writes.delete(key);
          void saver(() => b.write(key, v));
        }, WRITE_DELAY_MS),
      );
    },
    [saver],
  );

  const reload = useCallback(async () => {
    const b = backend.current;
    if (!b) return;
    const values = await b.readAll();
    if (backend.current === b) setSettings(values);
  }, []);

  /* 機器が離れたら、つないでいない画面に戻す */
  const shownMode: Mode = mode === "device" && !connected ? "none" : mode;
  const shownError = device && "error" in device ? device.error : loadError;

  return { mode: shownMode, settings, set, save, report: setSave, loadError: shownError, startDemo, leave, reload };
}
