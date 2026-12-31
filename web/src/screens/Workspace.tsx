import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { useState } from "react";

import { Korobar3D } from "../device/Korobar3D";
import { type BodyColour, type View, VIEW_LABELS, viewOf } from "../device/views";
import { detectOs } from "../korobar/actions";
import { LAYER_BASE, LAYER_LINKED } from "../korobar/keymap";
import { knobPresets, presetOf } from "../korobar/knob";
import { type PartId, PARTS } from "../korobar/parts";
import { type Profile, PROFILES } from "../korobar/settings";
import { useBindings } from "../korobar/useBindings";
import type { useHosts } from "../korobar/useHosts";
import type { useKeymap } from "../korobar/useKeymap";
import { useKnob } from "../korobar/useKnob";
import type { useKorobar } from "../korobar/useKorobar";
import { Segmented } from "../panels/controls";
import { Inspector } from "../panels/Inspector";
import { KnobAssign } from "../panels/KnobAssign";
import { Overview } from "../panels/Overview";
import { useAssign } from "./Assign";

interface Props {
  app: UseZMKAppReturn;
  korobar: ReturnType<typeof useKorobar>;
  km: ReturnType<typeof useKeymap>;
  hosts: ReturnType<typeof useHosts>;
  onReset: () => Promise<void>;
  colour: BodyColour;
  setColour: (c: BodyColour) => void;
  /* はじめに選んでおく所（?demo&part=ball） */
  initialPart: PartId | null;
}

/* つないだ後の画面。 左に 3D、右に選んだ所の設定 */
export function Workspace({ app, korobar, km, hosts, onReset, colour, setColour, initialPart }: Props) {
  /* どのつなぎ方の振る舞いを見ているか。 設定の値と、割り当てを書く層（基本 / KB接続時）が切り替わる */
  const [profile, setProfile] = useState<Profile>("direct");
  const [selected, setSelectedState] = useState<PartId | null>(initialPart);
  const [view, setView] = useState<View>(() => viewOf(initialPart));
  /* 選んだ所が見える向きへ回す */
  const setSelected = (next: PartId | null) => {
    setSelectedState(next);
    setView(viewOf(next));
  };
  const bound = useBindings(km.keymap, km.behaviors, profile, korobar.settings.orient);
  const { base, editLayer } = bound;

  /* つまみの割り当ては、いまのつなぎ方の層（基本 / KB接続時）に書く */
  const knob = useKnob(app, korobar.mode, profile === "linked" ? LAYER_LINKED : LAYER_BASE, korobar.report);
  const presets = km.keymap ? knobPresets({ behaviors: km.behaviors, keymap: km.keymap, os: detectOs() }) : [];
  /* つまみの札は、選んでいる組の名前にする */
  const knobLabel = knob ? presetOf(presets, knob.value)?.label : undefined;
  const labels = knobLabel ? { ...bound.labels, knob: knobLabel } : bound.labels;
  const knobPanel =
    knob && km.keymap ? <KnobAssign presets={presets} value={knob.value} onPick={(v) => void knob.set(v)} /> : null;
  const assign = useAssign({
    km,
    selected,
    profile,
    base,
    editLayer,
    orient: korobar.settings.orient,
    onClose: () => setSelected(null),
  });

  return (
    <main className="workspace">
      <section className={`stage${assign.open ? " with-palette" : ""}`}>
        <Korobar3D
          colour={colour}
          selected={selected}
          labels={labels}
          view={view}
          tight={assign.open}
          orient={korobar.settings.orient}
          onSelect={(id) => setSelected(selected === id ? null : id)}
        />
        {assign.palette}
        <div className="stage-overlay">
          <div className="segmented views" role="radiogroup" aria-label="見る向き">
            {(Object.keys(VIEW_LABELS) as View[]).map((v) => (
              <button
                key={v}
                role="radio"
                aria-checked={view === v}
                className={view === v ? "on" : ""}
                onClick={() => setView(v)}
              >
                {VIEW_LABELS[v]}
              </button>
            ))}
          </div>
          <div className="colour-toggle" role="radiogroup" aria-label="本体の色">
            {(["black", "white"] as const).map((c) => (
              <button
                key={c}
                role="radio"
                aria-checked={colour === c}
                className={`swatch ${c}${colour === c ? " on" : ""}`}
                onClick={() => setColour(c)}
                title={c === "white" ? "白" : "黒"}
              />
            ))}
          </div>
          <p className="stage-hint">
            {selected
              ? `${PARTS[selected].where}。もう一度押すと全体に戻る`
              : "札か形を押すとその設定が出ます。ドラッグで回せます"}
          </p>
        </div>
      </section>
      <aside className="panel">
        <div className="profile-bar">
          <Segmented label="つなぎ方" value={profile} options={PROFILES} onChange={setProfile} />
        </div>
        {selected ? (
          <Inspector
            part={selected}
            label={labels[selected]}
            profile={profile}
            settings={korobar.settings}
            set={korobar.set}
            onClose={() => setSelected(null)}
            binding={selected === "knob" ? knobPanel : assign.summary}
          />
        ) : (
          <Overview settings={korobar.settings} set={korobar.set} hosts={hosts} onReset={onReset} />
        )}
        {km.error && <p className="error">{km.error}</p>}
      </aside>
    </main>
  );
}
