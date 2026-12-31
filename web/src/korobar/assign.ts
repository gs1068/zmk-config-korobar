import type { BehaviorBinding, Keymap, Layer } from "./keymap";
import { type PartId, PARTS, roleOf } from "./parts";
import type { Profile } from "./settings";

/* 選んだボタンの割り当てを直すのに要るもの */
export interface AssignTarget {
  part: PartId;
  /* 置き方で入れ替わった後の役割（キーマップの位置） */
  position: number;
  keymap: Keymap;
  layer: Layer;
  current: BehaviorBinding;
  linked: boolean;
  /* キーボードの子機のとき、基本の層の割り当て（「直接と同じ」で効くもの） */
  inherited: BehaviorBinding | undefined;
}

/*
 * キーボードの子機のときは「キーボード接続時」の層に書き、「直接と同じ」なら基本の層の割り当てが効く。
 * 玉とつまみ・キーマップを読めていないときは null。
 */
export function assignTarget(args: {
  keymap: Keymap | null;
  selected: PartId | null;
  profile: Profile;
  base: Layer | undefined;
  editLayer: Layer | undefined;
  orient: number;
}): AssignTarget | null {
  const { keymap, selected, profile, base, editLayer, orient } = args;
  const physical = selected ? PARTS[selected].key : undefined;
  if (!selected || physical === undefined || !keymap || !editLayer) return null;
  const position = roleOf(orient, physical);
  const current = editLayer.bindings[position];
  if (!current) return null;
  const linked = profile === "linked";
  return {
    part: selected,
    position,
    keymap,
    layer: editLayer,
    current,
    linked,
    inherited: linked ? base?.bindings[position] : undefined,
  };
}
