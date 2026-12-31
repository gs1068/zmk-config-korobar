import type { BehaviorBinding, Keymap, Layer } from "./keymap";
import { type PartId, PARTS, roleOf } from "./parts";
import type { Profile } from "./settings";

export interface AssignTarget {
  part: PartId;
  position: number;
  keymap: Keymap;
  layer: Layer;
  current: BehaviorBinding;
  linked: boolean;
  inherited: BehaviorBinding | undefined;
}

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
