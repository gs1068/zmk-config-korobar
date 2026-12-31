import { useCallback, useMemo } from "react";

import { demoKnob, deviceKnob, KNOB_DEFAULT, type KnobBackend, type KnobBinding } from "./knob";
import type { Mode, ReportSave, StudioApp } from "./types";
import { useBackend } from "./useBackend";
import { useResource } from "./useResource";
import { useSaver } from "./useSaver";

export interface KnobState {
  /* 読み書きの相手（出荷時に戻すときに渡す） */
  backend: KnobBackend;
  value: KnobBinding;
  error: string | null;
  set: (v: KnobBinding) => Promise<void>;
  reload: () => void;
}

const MAKERS = { demo: demoKnob, device: deviceKnob };

/* つまみの割り当て（いまのつなぎ方の層）。 ファームに runtime sensor rotate が無ければ null */
export function useKnob(app: StudioApp, mode: Mode, layer: number, report: ReportSave): KnobState | null {
  const backend = useBackend(app, mode, MAKERS);
  const load = useMemo(() => backend && (() => backend.get(layer)), [backend, layer]);
  const { value, error, reload, update } = useResource(load);
  const save = useSaver(report);

  const set = useCallback(
    async (v: KnobBinding) => {
      if (!backend) return;
      update(() => v);
      /* 書けなかったら KOROBAR の値を読み直して戻す */
      if (!(await save(() => backend.set(layer, v)))) reload();
    },
    [backend, layer, update, save, reload],
  );

  if (!backend) return null;
  return { backend, value: value ?? KNOB_DEFAULT, error, set, reload };
}
