import { useMemo, useState } from "react";

import { Korobar3D } from "../device/Korobar3D";
import { type BodyColour, type View, VIEW_OPTIONS, viewOf } from "../device/views";
import { detectOs } from "../korobar/actions";
import { assignTarget } from "../korobar/assign";
import { knobPresets, presetOf } from "../korobar/knob";
import { osOfKeymap } from "../korobar/os";
import { type PartId, PARTS } from "../korobar/parts";
import { HOST_INDEXES, type HostIndex, type Profile, PROFILES } from "../korobar/settings";
import { useBindings } from "../korobar/useBindings";
import type { HostsState } from "../korobar/useHosts";
import type { KeymapState } from "../korobar/useKeymap";
import type { KnobState } from "../korobar/useKnob";
import type { KorobarState } from "../korobar/useKorobar";
import { RadioGroup, Segmented } from "../panels/controls";
import { Inspector } from "../panels/Inspector";
import { KnobAssign } from "../panels/KnobAssign";
import { Overview } from "../panels/Overview";
import { AssignPalette, AssignSummary } from "./Assign";

const COLOUR_OPTIONS: readonly { value: BodyColour; title: string }[] = [
  { value: "black", title: "黒" },
  { value: "white", title: "白" },
];

interface Props {
  korobar: KorobarState;
  km: KeymapState;
  hosts: HostsState | null;
  knob: KnobState | null;
  profile: Profile;
  setProfile: (p: Profile) => void;
  host: HostIndex;
  setHost: (h: HostIndex) => void;
  onReset: () => Promise<void>;
  colour: BodyColour;
  setColour: (c: BodyColour) => void;
  /* はじめに選んでおく所（?demo&part=ball） */
  initialPart: PartId | null;
}

/* つないだ後の画面。 左に 3D、右に選んだ所の設定 */
export function Workspace(props: Props) {
  const { korobar, km, hosts, knob, profile, setProfile, host, setHost, onReset, colour, setColour, initialPart } =
    props;
  const hostOptions = HOST_INDEXES.map((i) => {
    const h = hosts?.hosts?.find((x) => x.index === i);
    const fallback = h?.open ? "未使用" : `接続先 ${i + 1}`;
    const name = h && h.name.length > 0 ? h.name : fallback;
    return {
      value: i,
      title: `接続先 ${i + 1}（${name}）の設定`,
      label: (
        <>
          <b>{i + 1}</b>
          <span>{name}</span>
        </>
      ),
    };
  });
  const [selected, setSelectedState] = useState<PartId | null>(initialPart);
  const [view, setView] = useState<View>(() => viewOf(initialPart));
  /* 選んだ所が見える向きへ回す */
  const setSelected = (next: PartId | null) => {
    setSelectedState(next);
    setView(viewOf(next));
  };
  const orient = korobar.settings.orient;
  const bound = useBindings(km.keymap, km.behaviors, profile, orient);

  /* つまみの組の OS は「使う OS」（割り当ての Ctrl と ⌘）に合わせる。 決まらなければ開いている機械 */
  const presets = useMemo(() => {
    if (!km.keymap) return [];
    const os = osOfKeymap(km.keymap, km.behaviors) ?? detectOs();
    return knobPresets({ behaviors: km.behaviors, keymap: km.keymap, os });
  }, [km.keymap, km.behaviors]);
  /* つまみの札は、選んでいる組の名前にする */
  const knobLabel = knob ? presetOf(presets, knob.value)?.label : undefined;
  const labels = knobLabel ? { ...bound.labels, knob: knobLabel } : bound.labels;
  const knobPanel =
    knob && km.keymap ? (
      <>
        <KnobAssign presets={presets} value={knob.value} onPick={(v) => void knob.set(v)} />
        {knob.error && <p className="error">{knob.error}</p>}
      </>
    ) : null;
  const target = assignTarget({
    keymap: km.keymap,
    selected,
    profile,
    base: bound.base,
    editLayer: bound.editLayer,
    orient,
  });
  const close = () => setSelected(null);

  return (
    <main className="workspace">
      <section className={`stage${target ? " with-palette" : ""}`}>
        <Korobar3D
          colour={colour}
          selected={selected}
          labels={labels}
          view={view}
          tight={target !== null}
          orient={orient}
          onSelect={(id) => setSelected(selected === id ? null : id)}
        />
        {target && <AssignPalette target={target} km={km} onClose={close} />}
        <div className="stage-overlay">
          <RadioGroup
            className="segmented views"
            label="見る向き"
            value={view}
            options={VIEW_OPTIONS}
            onChange={setView}
          />
          <RadioGroup
            className="colour-toggle"
            label="本体の色"
            value={colour}
            options={COLOUR_OPTIONS}
            onChange={setColour}
            itemClassName={(c, on) => `swatch ${c}${on ? " on" : ""}`}
          />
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
          {profile === "direct" && (
            <RadioGroup
              className="host-pick"
              label="どの接続先の設定か"
              value={host}
              options={hostOptions}
              onChange={setHost}
            />
          )}
        </div>
        {selected ? (
          <Inspector
            part={selected}
            label={labels[selected]}
            profile={profile}
            host={host}
            settings={korobar.settings}
            set={korobar.set}
            onClose={close}
            binding={selected === "knob" ? knobPanel : target && <AssignSummary target={target} km={km} />}
          />
        ) : (
          <Overview settings={korobar.settings} set={korobar.set} hosts={hosts} km={km} knob={knob} onReset={onReset} />
        )}
        {km.error && <p className="error">{km.error}</p>}
      </aside>
    </main>
  );
}
