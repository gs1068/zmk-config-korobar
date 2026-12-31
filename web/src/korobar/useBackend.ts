import { useMemo } from "react";

import type { Mode, StudioApp } from "./types";

/* findSubsystem と onNotification はライブラリの useCallback なので、中身が同じ間は同じものを返せる */
export function useStudioApp(app: StudioApp): StudioApp {
  const { findSubsystem, onNotification } = app;
  const connection = app.state.connection;
  return useMemo(
    () => ({ findSubsystem, onNotification, state: { connection } }),
    [findSubsystem, onNotification, connection],
  );
}

/* 毎回同じ関数（モジュールの関数）を渡す。 useMemo の依存に入る */
export interface BackendMakers<T> {
  demo: () => T;
  device: (app: StudioApp) => T | null;
}

export function useBackend<T>(app: StudioApp, mode: Mode, makers: BackendMakers<T>): T | null {
  const studio = useStudioApp(app);
  const { demo, device } = makers;
  return useMemo(() => {
    if (mode === "demo") return demo();
    if (mode === "device") return device(studio);
    return null;
  }, [mode, studio, demo, device]);
}
