import { call_rpc, type RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";

import { DEMO_RESET_KEYS } from "./demoStore";
import { LAYER_BASE, LAYER_LINKED } from "./keymap";
import { KNOB_DEFAULT, type KnobBackend } from "./knob";
import type { Mode } from "./types";

export async function resetAll(mode: Mode, connection: RpcConnection | null, knob: KnobBackend | null): Promise<void> {
  if (mode === "demo") {
    for (const k of DEMO_RESET_KEYS) localStorage.removeItem(k);
    return;
  }
  if (mode !== "device" || !connection) return;
  const ok = (await call_rpc(connection, { core: { resetSettings: true } })).core?.resetSettings;
  if (!ok) throw new Error("出荷時に戻せなかった");
  /* つまみは ZMK Studio のリセットで戻らないので、書く層を「書いていない」に戻す */
  for (const layer of [LAYER_BASE, LAYER_LINKED]) await knob?.set(layer, KNOB_DEFAULT);
}
