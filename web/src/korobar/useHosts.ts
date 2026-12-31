import { useCallback, useMemo, useState } from "react";

import { demoHosts, deviceHosts, type Host, type HostsBackend } from "./hosts";
import { errorMessage, type Mode, type StudioApp } from "./types";
import { useBackend } from "./useBackend";
import { useResource } from "./useResource";

export interface HostsState {
  hosts: Host[] | null;
  error: string | null;
  select: (index: number) => Promise<void>;
  forget: (index: number) => Promise<void>;
  rename: (index: number, name: string) => Promise<void>;
}

const MAKERS = { demo: demoHosts, device: deviceHosts };
/* つながる・切れるは KOROBAR の側で起きるので、開いている間は時々読み直す */
const POLL_MS = 5000;

/* 接続先の一覧と操作。 ファームに BLE の管理が無ければ null（欄を出さない） */
export function useHosts(app: StudioApp, mode: Mode): HostsState | null {
  const backend = useBackend(app, mode, MAKERS);
  const load = useMemo(() => backend && (() => backend.list()), [backend]);
  const { value, error, reload } = useResource(load, POLL_MS);
  /* 操作の失敗。 どの相手での失敗かと一緒に持ち、次の操作ができたら消す */
  const [failed, setFailed] = useState<{ from: HostsBackend; message: string } | null>(null);

  const run = useCallback(
    async (f: (b: HostsBackend) => Promise<void>) => {
      if (!backend) return;
      try {
        await f(backend);
        setFailed(null);
      } catch (e) {
        setFailed({ from: backend, message: errorMessage(e) });
      }
      reload();
    },
    [backend, reload],
  );

  if (!backend) return null;
  return {
    hosts: value,
    error: (failed?.from === backend ? failed.message : null) ?? error,
    select: (i) => run((b) => b.select(i)),
    forget: (i) => run((b) => b.forget(i)),
    rename: (i, name) => run((b) => b.rename(i, name)),
  };
}
