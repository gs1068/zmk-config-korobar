import { useMemo } from "react";

import { type Behavior, describeBinding, type Keymap, LAYER_BASE, LAYER_LINKED } from "./keymap";
import { type PartId, PARTS, roleOf, SHIPPED_LABELS } from "./parts";
import type { Profile } from "./settings";

/*
 * いまのつなぎ方で効く割り当てを読む。 キーボードの子機のときは「キーボード接続時」の層が上に重なり、
 * そこが「下の層と同じ」なら基本の層の割り当てが効く。
 */
export function useBindings(keymap: Keymap | null, behaviors: Behavior[], profile: Profile, orient: number) {
  return useMemo(() => {
    const layerOf = (id: number) => keymap?.layers.find((l) => l.id === id) ?? keymap?.layers[id];
    const base = layerOf(LAYER_BASE);
    const linkedLayer = layerOf(LAYER_LINKED);
    const isTrans = (behaviorId: number) => behaviors.find((x) => x.id === behaviorId)?.displayName === "Transparent";
    const effective = (pos: number) => {
      const own = profile === "linked" ? linkedLayer?.bindings[pos] : undefined;
      return own && !isTrans(own.behaviorId) ? own : base?.bindings[pos];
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
