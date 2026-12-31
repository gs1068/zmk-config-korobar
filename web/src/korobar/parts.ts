/*
 * KOROBAR の操作部。 key はファームのキー位置（boards/shields/korobar/korobar.dtsi の KOROBAR_KEY_RCS の順）。
 */
import { ORIENT } from "./settings";

export type PartId =
  | "left_click"
  | "right_click"
  | "near_left"
  | "near_right"
  | "far_left"
  | "far_right"
  | "forward"
  | "back"
  | "knob"
  | "ball";

/* その操作部がある面（3D で見る向きと札を出す向き） */
export type Face = "top" | "near" | "far";

export interface Part {
  id: PartId;
  name: string;
  where: string;
  face: Face;
  key?: number;
}

export const PARTS: Readonly<Record<PartId, Part>> = {
  left_click: { id: "left_click", name: "左クリック", where: "天面・玉の左", face: "top", key: 0 },
  right_click: { id: "right_click", name: "右クリック", where: "天面・玉の右", face: "top", key: 1 },
  near_left: { id: "near_left", name: "手前の左", where: "手前の側面", face: "near", key: 2 },
  near_right: { id: "near_right", name: "手前の右", where: "手前の側面", face: "near", key: 3 },
  far_left: { id: "far_left", name: "奥の左", where: "奥の側面", face: "far", key: 4 },
  far_right: { id: "far_right", name: "奥の右", where: "奥の側面", face: "far", key: 5 },
  forward: { id: "forward", name: "手前の右寄り", where: "手前の側面・右クリックの真横", face: "near", key: 6 },
  back: { id: "back", name: "奥の右寄り", where: "奥の側面・右クリックの真横", face: "far", key: 7 },
  knob: { id: "knob", name: "つまみ", where: "天面の左の端", face: "top" },
  ball: { id: "ball", name: "玉", where: "天面の真ん中", face: "top" },
};

export function isPartId(s: string): s is PartId {
  return Object.hasOwn(PARTS, s);
}

/* 出荷時の割り当て（config/korobar.keymap の基本の層）。 KOROBAR につなぐと KOROBAR の中の値に置き換わる */
export const SHIPPED_LABELS: Readonly<Record<PartId, string>> = {
  left_click: "左クリック",
  right_click: "右クリック",
  near_left: "玉スクロール",
  near_right: "精密",
  far_left: "コピー",
  far_right: "貼り付け",
  forward: "進む",
  back: "戻る",
  knob: "スクロール",
  ball: "カーソル",
};

/*
 * 置き方ごとの、ボタンの実際の位置 → 役割（キーマップの位置）。 ファームの
 * boards/shields/korobar/korobar.dtsi の kscan_filter（left-hand・vertical）と同じ表。
 * 横置き左手は右手の鏡写し、縦置きは側面が両側とも手前の役割。
 */
const AS_IS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7];
const ROLE_MAP: Readonly<Record<number, readonly number[]>> = {
  [ORIENT.RIGHT]: AS_IS,
  [ORIENT.LEFT]: [1, 0, 4, 5, 2, 3, 7, 6],
  [ORIENT.VERTICAL]: [0, 1, 2, 3, 2, 3, 6, 7],
};

export function roleOf(orient: number, key: number): number {
  return (ROLE_MAP[orient] ?? AS_IS)[key] ?? key;
}
