import type { Os } from "../korobar/actions";
import { LAYER_BASE, LAYER_LINKED } from "../korobar/keymap";
import { convertKeymap, convertKnob, osOfKeymap } from "../korobar/os";
import { type KorobarSettings, LEDS, ORIENT, ORIENTS, type SettingKey } from "../korobar/settings";
import type { HostsState } from "../korobar/useHosts";
import type { KeymapState } from "../korobar/useKeymap";
import type { KnobState } from "../korobar/useKnob";
import { RadioGroup, Section, Segmented } from "./controls";
import { HostsSection } from "./Hosts";

interface Props {
  settings: KorobarSettings;
  set: (key: SettingKey, value: number) => void;
  hosts: HostsState | null;
  km: KeymapState;
  knob: KnobState | null;
  onReset: () => Promise<void>;
}

const OS_OPTIONS = [
  { value: "win", label: "Windows", hint: "コピーなどのショートカットを Ctrl で送ります" },
  { value: "mac", label: "Mac", hint: "コピーなどのショートカットを ⌘ で送ります" },
] as const satisfies readonly { value: Os; label: string; hint: string }[];

/* 割り当ての Ctrl と ⌘ を入れ替えて、選んだ OS に合わせる */
function OsSection({ km, knob }: { km: KeymapState; knob: KnobState | null }) {
  const { keymap, behaviors } = km;
  const os = keymap ? osOfKeymap(keymap, behaviors) : null;
  if (!keymap || !os) return null;
  const pick = async (next: Os) => {
    if (next === os) return;
    // つまみを先に書く。 OS の表示はキーマップから読むので、途中で離れてもつまみだけ古い OS に残らない
    if (knob) {
      for (const layer of [LAYER_BASE, LAYER_LINKED]) {
        const converted = convertKnob(await knob.backend.get(layer), keymap, behaviors, next);
        if (converted) await knob.backend.set(layer, converted);
      }
      knob.reload();
    }
    for (const c of convertKeymap(keymap, behaviors, next)) await km.setBinding(c.layerId, c.position, c.binding);
  };
  return (
    <Section
      title="使う OS"
      note="ボタンとつまみの割り当てのショートカットを、その OS の組み合わせに書き換えます（Ctrl と ⌘、やり直すの Ctrl+Y と ⌘⇧Z など）。"
    >
      <Segmented label="使う OS" value={os} options={OS_OPTIONS} onChange={(v) => void pick(v)} />
    </Section>
  );
}

const ORIENT_OPTIONS = ORIENTS.map((o) => ({
  value: o.value,
  title: o.hint,
  label: (
    <>
      <OrientPicture orient={o.value} />
      <span>{o.label}</span>
    </>
  ),
}));

export function Overview({ settings, set, hosts, km, knob, onReset }: Props) {
  return (
    <div className="panel-body">
      <Section title="置き方" note="選ぶと、ボタンの役割と玉の向きがその置き方に合わせて入れ替わります。">
        <RadioGroup<number>
          className="orient-row"
          label="置き方"
          value={settings.orient}
          options={ORIENT_OPTIONS}
          onChange={(v) => set("orient", v)}
          itemClassName={(_, on) => `orient-mini${on ? " on" : ""}`}
        />
      </Section>
      <OsSection km={km} knob={knob} />
      {hosts && <HostsSection hosts={hosts} />}
      <Section
        title="状態の LED"
        note="ドラッグロック・玉スクロール・精密モードの間の光り方。充電中と設定の層は別に光ります。"
      >
        <div className="led-row">
          <span className={`led-preview led-${settings.led}`} aria-hidden />
          <Segmented label="状態の LED" value={settings.led} options={LEDS} onChange={(v) => set("led", v)} />
        </div>
      </Section>
      <Section
        title="出荷時に戻す"
        note="ボタンの割り当てと、速さ・置き方・LED などの設定をファームの値に戻します。接続先は消えません。"
      >
        <button
          className="btn ghost danger-btn"
          onClick={() => {
            if (window.confirm("割り当てと設定を出荷時に戻します。よろしいですか？")) void onReset();
          }}
        >
          出荷時に戻す
        </button>
      </Section>
    </div>
  );
}

/* 置き方の絵。 キーボード（灰）と KOROBAR（白）、玉（赤） */
function OrientPicture({ orient }: { orient: number }) {
  if (orient === ORIENT.VERTICAL) {
    return (
      <svg viewBox="0 0 120 64" className="orient-pic" aria-hidden>
        <rect x="8" y="10" width="42" height="40" rx="5" className="kb" />
        <rect x="70" y="10" width="42" height="40" rx="5" className="kb" />
        <rect x="55" y="12" width="10" height="36" rx="3" className="bar" />
        <circle cx="60" cy="25" r="3" className="ball" />
      </svg>
    );
  }
  const left = orient === ORIENT.LEFT;
  return (
    <svg viewBox="0 0 120 64" className="orient-pic" aria-hidden>
      <rect x="10" y="6" width="100" height="32" rx="5" className="kb" />
      <g transform={left ? "translate(120 0) scale(-1 1)" : undefined}>
        <rect x="34" y="44" width="52" height="13" rx="4" className="bar" />
        <circle cx="66" cy="50.5" r="4" className="ball" />
        <circle cx="40" cy="50.5" r="3.2" className="knob" />
      </g>
    </svg>
  );
}
