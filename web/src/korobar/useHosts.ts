import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { useCallback, useEffect, useMemo, useState } from "react";

import { demoHosts, deviceHosts, type Host } from "./hosts";
import type { Mode } from "./useKorobar";

/* 接続先の一覧と操作。 ファームに BLE の管理が無ければ null（欄を出さない） */
export function useHosts(app: UseZMKAppReturn, mode: Mode) {
  const backend = useMemo(() => {
    if (mode === "demo") return demoHosts();
    if (mode === "device") return deviceHosts(app);
    return null;
    // app の中身が変わるたびに作り直さない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, app.state.connection, app.state.customSubsystems]);
  const [hosts, setHosts] = useState<Host[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!backend) return;
    try {
      setHosts(await backend.list());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [backend]);

  useEffect(() => {
    if (!backend) return;
    let live = true;
    const load = () =>
      backend.list().then(
        (h) => {
          if (!live) return;
          setHosts(h);
          setError(null);
        },
        (e: unknown) => {
          if (live) setError(e instanceof Error ? e.message : String(e));
        },
      );
    void load();
    /* つながる・切れるは KOROBAR の側で起きるので、開いている間は時々読み直す */
    const t = setInterval(() => void load(), 5000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [backend]);

  const run = useCallback(
    async (f: () => Promise<void>) => {
      try {
        await f();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
      await reload();
    },
    [reload],
  );

  if (!backend) return null;
  return {
    hosts,
    error,
    select: (i: number) => run(() => backend.select(i)),
    forget: (i: number) => run(() => backend.forget(i)),
    rename: (i: number, name: string) => run(() => backend.rename(i, name)),
  };
}
