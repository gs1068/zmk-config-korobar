import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  type Behavior,
  type BehaviorBinding,
  demoKeymapBackend,
  deviceKeymap,
  type Keymap,
  type KeymapBackend,
} from "./keymap";
import type { Mode, SaveState } from "./useKorobar";

interface Loaded {
  from: KeymapBackend;
  keymap: Keymap;
  behaviors: Behavior[];
}

export function useKeymap(app: UseZMKAppReturn, mode: Mode, onSave: (s: SaveState) => void) {
  const connection = app.state.connection;
  const backend = useMemo(() => {
    if (mode === "demo") return demoKeymapBackend();
    if (mode === "device" && connection) return deviceKeymap(connection);
    return null;
  }, [mode, connection]);
  /* 読んだ結果は、どの相手から読んだかと一緒に持つ。 相手が替わったら古い結果は使わない */
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<{ from: KeymapBackend; message: string } | null>(null);
  /* 数を進めると読み直す（出荷時に戻した後） */
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!backend) return;
    let live = true;
    backend.load().then(
      (r) => {
        if (live) setLoaded({ from: backend, ...r });
      },
      (e: unknown) => {
        if (live) setFailed({ from: backend, message: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      live = false;
    };
  }, [backend, nonce]);

  const current = backend && loaded?.from === backend ? loaded : null;

  const setBinding = useCallback(
    async (layerId: number, position: number, binding: BehaviorBinding) => {
      setLoaded(
        (l) =>
          l && {
            ...l,
            keymap: {
              ...l.keymap,
              layers: l.keymap.layers.map((x) =>
                x.id === layerId ? { ...x, bindings: x.bindings.map((y, i) => (i === position ? binding : y)) } : x,
              ),
            },
          },
      );
      if (!backend) return;
      onSave({ kind: "saving" });
      try {
        await backend.setBinding(layerId, position, binding);
        onSave({ kind: "saved", at: Date.now() });
      } catch (e) {
        onSave({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      }
    },
    [backend, onSave],
  );

  return {
    keymap: current?.keymap ?? null,
    behaviors: current?.behaviors ?? [],
    error: backend && failed?.from === backend && !current ? failed.message : null,
    setBinding,
    reload: () => setNonce((n) => n + 1),
  };
}
