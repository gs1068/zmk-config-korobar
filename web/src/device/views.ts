import { type PartId, PARTS } from "../korobar/parts";

export type BodyColour = "white" | "black";
export type View = "home" | "top" | "near" | "far";

export const VIEW_OPTIONS: readonly { value: View; label: string }[] = [
  { value: "home", label: "全体" },
  { value: "top", label: "上" },
  { value: "near", label: "手前" },
  { value: "far", label: "奥" },
];

export function viewOf(part: PartId | null): View {
  return part ? PARTS[part].face : "home";
}
