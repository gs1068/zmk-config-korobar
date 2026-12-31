import { type KnobBinding, type KnobPreset, presetOf } from "../korobar/knob";
import { RadioGroup, Section } from "./controls";

interface Props {
  presets: readonly KnobPreset[];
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
      <RadioGroup
        className="knob-presets"
        label="回したときの動き"
        /* 組の名前で見分ける（どれにも当たらなければ何も選ばない） */
        value={current?.label ?? ""}
        options={presets.map((p) => ({
          value: p.label,
          label: (
            <>
              <span>{p.label}</span>
              <small>{p.sub}</small>
            </>
          ),
        }))}
        onChange={(label) => {
          const p = presets.find((x) => x.label === label);
          if (p) onPick(p.value);
        }}
        itemClassName={(_, on) => `knob-preset${on ? " on" : ""}`}
      />
    </Section>
  );
}
