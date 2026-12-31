import { useCallback, useMemo } from "react";

import { demoKnob, deviceKnob, KNOB_DEFAULT, type KnobBackend, type KnobBinding } from "./knob";
import type { Mode, ReportSave, StudioApp } from "./types";
import { useBackend } from "./useBackend";
import { useResource } from "./useResource";
import { useSaver } from "./useSaver";

export interface KnobState {
  backend: KnobBackend;
  value: KnobBinding;
  error: string | null;
  set: (v: KnobBinding) => Promise<void>;
  reload: () => void;
}

const MAKERS = { demo: demoKnob, device: deviceKnob };

export function useKnob(app: StudioApp, mode: Mode, layer: number, report: ReportSave): KnobState | null {
  const backend = useBackend(app, mode, MAKERS);
  const load = useMemo(() => backend && (() => backend.get(layer)), [backend, layer]);
  const { value, error, reload, update } = useResource(load);
  const save = useSaver(report);

  const set = useCallback(
    async (v: KnobBinding) => {
      if (!backend) return;
      update(() => v);
      if (!(await save(() => backend.set(layer, v)))) reload();
    },
    [backend, layer, update, save, reload],
  );

  if (!backend) return null;
  return { backend, value: value ?? KNOB_DEFAULT, error, set, reload };
}
