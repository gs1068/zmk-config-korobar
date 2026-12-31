import type { ReactNode } from "react";

import { type BehaviorBinding, describeBinding, type Keymap } from "../korobar/keymap";
import { type PartId, PARTS, roleOf } from "../korobar/parts";
import type { Profile } from "../korobar/settings";
import type { useKeymap } from "../korobar/useKeymap";
import { BindingEditor } from "../panels/BindingEditor";
import { Palette } from "../panels/Palette";

type Layer = Keymap["layers"][number];

interface Args {
  km: ReturnType<typeof useKeymap>;
  selected: PartId | null;
  profile: Profile;
  base: Layer | undefined;
  editLayer: Layer | undefined;
  /* 置き方。 押したボタンの今の役割の割り当てを直す */
  orient: number;
  onClose: () => void;
}

/* 押したボタンの、置き方で入れ替わった後の役割（キーマップの位置）。 玉とつまみは無い */
function roleKey(selected: PartId | null, orient: number): number | undefined {
  const physical = selected ? PARTS[selected].key : undefined;
  return physical === undefined ? undefined : roleOf(orient, physical);
}

/*
 * 選んだボタンの割り当て。 右の欄には今の割り当て（summary）だけ出し、選ぶのは 3D の下の一覧（palette）。
 * キーボードの子機のときは「キーボード接続時」の層に書き、「直接と同じ」なら基本の層の割り当てが効く。
 */
export function useAssign({ km, selected, profile, base, editLayer, orient, onClose }: Args): {
  open: boolean;
  summary: ReactNode;
  palette: ReactNode;
} {
  const key = roleKey(selected, orient);
  const keymap = km.keymap;
  const current = key !== undefined ? editLayer?.bindings[key] : undefined;
  if (key === undefined || !selected || !keymap || !editLayer || !current) {
    return { open: false, summary: undefined, palette: undefined };
  }
  const linked = profile === "linked";
  const inherited = linked ? base?.bindings[key] : undefined;
  const isTrans = km.behaviors.find((b) => b.id === current.behaviorId)?.displayName === "Transparent";
  const pick = (b: BehaviorBinding) => void km.setBinding(editLayer.id, key, b);

  const summary = (
    <section className="section">
      <h3>{linked ? "割り当て（キーボードの子機のとき）" : "割り当て"}</h3>
      <div className="binding-current">
        {inherited && isTrans ? (
          <>
            直接と同じ<span className="binding-sub">{describeBinding(inherited, km.behaviors, keymap)}</span>
          </>
        ) : (
          describeBinding(current, km.behaviors, keymap)
        )}
      </div>
      <p className="section-note">下の一覧から選ぶと、すぐ KOROBAR に残ります。</p>
    </section>
  );

  const palette = (
    <Palette
      key={`${selected}:${profile}`}
      target={PARTS[selected].name}
      binding={current}
      behaviors={km.behaviors}
      keymap={keymap}
      linked={linked}
      onPick={pick}
      onClose={onClose}
      advanced={
        <BindingEditor
          binding={current}
          inherited={inherited}
          behaviors={km.behaviors}
          keymap={keymap}
          linked={linked}
          onChange={pick}
        />
      }
    />
  );

  return { open: true, summary, palette };
}
