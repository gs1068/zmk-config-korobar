import type { AssignTarget } from "../korobar/assign";
import type { BehaviorBinding } from "../korobar/keymap";
import { PARTS } from "../korobar/parts";
import type { KeymapState } from "../korobar/useKeymap";
import { BindingEditor } from "../panels/BindingEditor";
import { CurrentBinding } from "../panels/CurrentBinding";
import { Palette } from "../panels/Palette";

/*
 * 選んだボタンの割り当て。 右の欄には今の割り当て（AssignSummary）だけ出し、選ぶのは 3D の下の一覧（AssignPalette）。
 */
export function AssignSummary({ target, km }: { target: AssignTarget; km: KeymapState }) {
  return (
    <section className="section">
      <h3>{target.linked ? "割り当て（キーボードの子機のとき）" : "割り当て"}</h3>
      <CurrentBinding
        binding={target.current}
        inherited={target.inherited}
        behaviors={km.behaviors}
        keymap={target.keymap}
      />
      <p className="section-note">下の一覧から選ぶと、すぐ KOROBAR に残ります。</p>
    </section>
  );
}

export function AssignPalette({ target, km, onClose }: { target: AssignTarget; km: KeymapState; onClose: () => void }) {
  const { part, position, keymap, layer, current, linked, inherited } = target;
  const pick = (b: BehaviorBinding) => void km.setBinding(layer.id, position, b);
  return (
    <Palette
      key={`${part}:${linked ? "linked" : "direct"}`}
      target={PARTS[part].name}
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
}
