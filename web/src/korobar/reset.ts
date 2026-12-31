/*
 * 出荷時に戻す。 KOROBAR では ZMK Studio の「設定をリセット」（core.resetSettings）で、割り当てと KOROBAR の設定を
 * ファームの値に戻す。 見本はこのブラウザに残した値を消す。
 */
import { call_rpc, type RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";

import type { Mode } from "./useKorobar";

const DEMO_STORES = ["korobar-demo-settings-v2", "korobar-demo-keymap"];

export async function resetAll(mode: Mode, connection: RpcConnection | null): Promise<void> {
  if (mode === "demo") {
    for (const k of DEMO_STORES) localStorage.removeItem(k);
    return;
  }
  if (mode !== "device" || !connection) return;
  const ok = (await call_rpc(connection, { core: { resetSettings: true } })).core?.resetSettings;
  if (!ok) throw new Error("出荷時に戻せなかった");
}
