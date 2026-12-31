import { useMemo } from "react";

import type { Mode, StudioApp } from "./types";

/*
 * useZMKApp の返り値から、読み書きが使う分だけを取り出す。 中身（findSubsystem・onNotification・接続）が
 * 変わらない間は同じものを返すので、これを頼りに読み書きの相手を作り直すかを決められる。
 */
export function useStudioApp(app: StudioApp): StudioApp {
  const { findSubsystem, onNotification } = app;
  const connection = app.state.connection;
  return useMemo(
    () => ({ findSubsystem, onNotification, state: { connection } }),
    [findSubsystem, onNotification, connection],
  );
}

/* つなぎ方ごとの、読み書きの相手の作り方。 毎回同じ関数（モジュールの関数）を渡す */
export interface BackendMakers<T> {
  demo: () => T;
  /* 窓口がファームに無ければ null */
  device: (app: StudioApp) => T | null;
}

/* いまのつなぎ方の読み書きの相手。 つないでいなければ null。 相手が替わったときだけ別のものになる */
export function useBackend<T>(app: StudioApp, mode: Mode, makers: BackendMakers<T>): T | null {
  const studio = useStudioApp(app);
  const { demo, device } = makers;
  return useMemo(() => {
    if (mode === "demo") return demo();
    if (mode === "device") return device(studio);
    return null;
  }, [mode, studio, demo, device]);
}
