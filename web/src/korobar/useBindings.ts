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
  labels: Record<PartId, string>;
  base: Layer | undefined;
  editLayer: Layer | undefined;
}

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
        const b = effective(roleOf(orient, part.key));
        if (b) labels[part.id] = describeBinding(b, behaviors, keymap);
      }
    }
    return { labels, base, editLayer: profile === "linked" ? linkedLayer : base };
  }, [keymap, behaviors, profile, orient]);
}
