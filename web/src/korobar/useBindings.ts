import { useMemo } from "react";

import {
  type Behavior,
  describeBinding,
  isTransparent,
  type Keymap,
  type Layer,
  LAYER_BASE,
  LAYER_LINKED,
  layerById,
} from "./keymap";
import { type PartId, PARTS, roleOf, SHIPPED_LABELS } from "./parts";
import type { Profile } from "./settings";

export interface Bindings {
  /* 3D の札。 置き方で入れ替わった後の役割の割り当て */
  labels: Record<PartId, string>;
  base: Layer | undefined;
  /* いまのつなぎ方で書く層（基本 / KB接続時） */
  editLayer: Layer | undefined;
}

/*
 * いまのつなぎ方で効く割り当てを読む。 キーボードの子機のときは「キーボード接続時」の層が上に重なり、
 * そこが「下の層と同じ」なら基本の層の割り当てが効く。
 */
export function useBindings(
  keymap: Keymap | null,
  behaviors: readonly Behavior[],
  profile: Profile,
  orient: number,
): Bindings {
  return useMemo(() => {
    const base = layerById(keymap, LAYER_BASE);
    const linkedLayer = layerById(keymap, LAYER_LINKED);
    const effective = (pos: number) => {
      const own = profile === "linked" ? linkedLayer?.bindings[pos] : undefined;
      return own && !isTransparent(own, behaviors) ? own : base?.bindings[pos];
    };
    const labels: Record<PartId, string> = { ...SHIPPED_LABELS };
    if (keymap) {
      for (const part of Object.values(PARTS)) {
        if (part.key === undefined) continue;
        /* 置き方で入れ替わった後の役割の割り当てを、そのボタンの札に出す */
        const b = effective(roleOf(orient, part.key));
        if (b) labels[part.id] = describeBinding(b, behaviors, keymap);
      }
    }
    return { labels, base, editLayer: profile === "linked" ? linkedLayer : base };
  }, [keymap, behaviors, profile, orient]);
}
