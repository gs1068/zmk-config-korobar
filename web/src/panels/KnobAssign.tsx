import { type KnobBinding, type KnobPreset, presetOf } from "../korobar/knob";
import { Section } from "./controls";

interface Props {
  presets: KnobPreset[];
  value: KnobBinding;
  onPick: (v: KnobBinding) => void;
}

/* つまみを回したときの動き。 よく使う組から 1 つ選ぶ */
export function KnobAssign({ presets, value, onPick }: Props) {
  const current = presetOf(presets, value);
  return (
    <Section
      title="回したときの動き"
      note="上で選んだつなぎ方の基本の割り当てです。精密モードと設定の層では別の動きになります。"
    >
      <div className="knob-presets" role="radiogroup" aria-label="回したときの動き">
        {presets.map((p) => {
          const on = p === current;
          return (
            <button
              key={p.label}
              role="radio"
              aria-checked={on}
              className={`knob-preset${on ? " on" : ""}`}
              onClick={() => onPick(p.value)}
            >
              <span>{p.label}</span>
              <small>{p.sub}</small>
            </button>
          );
        })}
      </div>
    </Section>
  );
}
