import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { useCallback, useEffect, useMemo, useState } from "react";

import { demoKnob, deviceKnob, KNOB_DEFAULT, type KnobBinding } from "./knob";
import type { Mode, SaveState } from "./useKorobar";

/* つまみの割り当て（いまのつなぎ方の層）。 ファームに runtime sensor rotate が無ければ null */
export function useKnob(app: UseZMKAppReturn, mode: Mode, layer: number, onSave: (s: SaveState) => void) {
  const backend = useMemo(() => {
    if (mode === "demo") return demoKnob();
    if (mode === "device") return deviceKnob(app);
    return null;
    // app の中身が変わるたびに作り直さない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, app.state.connection, app.state.customSubsystems]);
  const [value, setValue] = useState<{ layer: number; v: KnobBinding } | null>(null);

  useEffect(() => {
    if (!backend) return;
    let live = true;
    backend.get(layer).then(
      (v) => {
        if (live) setValue({ layer, v });
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [backend, layer]);

  const set = useCallback(
    async (v: KnobBinding) => {
      if (!backend) return;
      setValue({ layer, v });
      onSave({ kind: "saving" });
      try {
        await backend.set(layer, v);
        onSave({ kind: "saved", at: Date.now() });
      } catch (e) {
        onSave({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      }
    },
    [backend, layer, onSave],
  );

  if (!backend) return null;
  return { value: value?.layer === layer ? value.v : KNOB_DEFAULT, set };
}
