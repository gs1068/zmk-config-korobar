/*
 * 出荷時に戻す。 KOROBAR では ZMK Studio の「設定をリセット」（core.resetSettings）で、割り当てと KOROBAR の設定を
 * ファームの値に戻す。 見本はこのブラウザに残した値を消す。
 */
import { call_rpc, type RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";

import { DEMO_RESET_KEYS } from "./demoStore";
import { LAYER_BASE, LAYER_LINKED } from "./keymap";
import { KNOB_DEFAULT, type KnobBackend } from "./knob";
import type { Mode } from "./types";

/* knob: つまみの割り当ては ZMK Studio のリセットで戻らない（runtime sensor rotate がリセットに加わっていない）
   ので、ページで書く層（基本・KB接続時）を「書いていない」に戻す */
export async function resetAll(mode: Mode, connection: RpcConnection | null, knob: KnobBackend | null): Promise<void> {
  if (mode === "demo") {
    for (const k of DEMO_RESET_KEYS) localStorage.removeItem(k);
    return;
  }
  if (mode !== "device" || !connection) return;
  const ok = (await call_rpc(connection, { core: { resetSettings: true } })).core?.resetSettings;
  if (!ok) throw new Error("出荷時に戻せなかった");
  for (const layer of [LAYER_BASE, LAYER_LINKED]) await knob?.set(layer, KNOB_DEFAULT);
}
