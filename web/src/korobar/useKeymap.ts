import { useCallback, useMemo } from "react";

import { type Behavior, type BehaviorBinding, deviceKeymap, type Keymap, withBinding } from "./keymap";
import { demoKeymapBackend } from "./keymapDemo";
import type { Mode, ReportSave, StudioApp } from "./types";
import { useBackend } from "./useBackend";
import { useResource } from "./useResource";
import { useSaver } from "./useSaver";

export interface KeymapState {
  keymap: Keymap | null;
  behaviors: readonly Behavior[];
  /* 読めなかったとき（読めた値があれば出さない） */
  error: string | null;
  setBinding: (layerId: number, position: number, binding: BehaviorBinding) => Promise<void>;
  /* 読み直す（出荷時に戻した後） */
  reload: () => void;
}

const MAKERS = {
  demo: demoKeymapBackend,
  device: (app: StudioApp) => (app.state.connection ? deviceKeymap(app.state.connection) : null),
};
const NO_BEHAVIORS: readonly Behavior[] = [];

export function useKeymap(app: StudioApp, mode: Mode, report: ReportSave): KeymapState {
  const backend = useBackend(app, mode, MAKERS);
  const load = useMemo(() => backend && (() => backend.load()), [backend]);
  const { value, error, reload, update } = useResource(load);
  const save = useSaver(report);

  const setBinding = useCallback(
    async (layerId: number, position: number, binding: BehaviorBinding) => {
      if (!backend) return;
      update((v) => v && { ...v, keymap: withBinding(v.keymap, layerId, position, binding) });
      /* 書けなかったら KOROBAR の値を読み直して、先に替えた見た目を戻す */
      if (!(await save(() => backend.setBinding(layerId, position, binding)))) reload();
    },
    [backend, update, save, reload],
  );

  return {
    keymap: value?.keymap ?? null,
    behaviors: value?.behaviors ?? NO_BEHAVIORS,
    error: value ? null : error,
    setBinding,
    reload,
  };
}
