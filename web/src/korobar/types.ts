/*
 * 画面と KOROBAR の読み書きが分け合う型。
 */
import type { UseZMKAppReturn, ZMKAppState } from "@cormoran/zmk-studio-react-hook";

/* つないでいない・機器につないだ・見本 */
export type Mode = "none" | "device" | "demo";

/* 保存の札（SaveBadge）に出す状態 */
export type SaveState =
  { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: number } | { kind: "error"; message: string };

export type ReportSave = (s: SaveState) => void;

/*
 * useZMKApp のうち、KOROBAR との読み書きが使う分。 findSubsystem と onNotification はライブラリの useCallback で、
 * findSubsystem はつないだ機器の窓口の一覧（customSubsystems）が変わるまで、onNotification はずっと同じもの。
 */
export type StudioApp = Pick<UseZMKAppReturn, "findSubsystem" | "onNotification"> & {
  state: Pick<ZMKAppState, "connection">;
};

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
