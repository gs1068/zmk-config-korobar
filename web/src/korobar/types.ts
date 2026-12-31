import type { UseZMKAppReturn, ZMKAppState } from "@cormoran/zmk-studio-react-hook";

export type Mode = "none" | "device" | "demo";

export type SaveState =
  { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: number } | { kind: "error"; message: string };

export type ReportSave = (s: SaveState) => void;

export type StudioApp = Pick<UseZMKAppReturn, "findSubsystem" | "onNotification"> & {
  state: Pick<ZMKAppState, "connection">;
};

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
