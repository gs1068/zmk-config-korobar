/*
 * 3D の見る向きと本体の色（Korobar3D と App が使う）。
 */
import type { PartId } from "../korobar/parts";

export type BodyColour = "white" | "black";
export type View = "home" | "top" | "near" | "far";

export const VIEW_LABELS: Record<View, string> = { home: "全体", top: "上", near: "手前", far: "奥" };

/* 選んだ所が見える向き */
export function viewOf(part: PartId | null): View {
  if (!part) return "home";
  if (part.startsWith("far") || part === "back") return "far";
  if (part.startsWith("near") || part === "forward") return "near";
  return "top";
}
