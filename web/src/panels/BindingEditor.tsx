/*
 * ボタンの割り当て。 KOROBAR のファームが持つ behavior をどれでも選べ、引数は behavior のメタデータ
 * （キー・定数・数の範囲・層）に合わせた欄で決める。 変えるとすぐ KOROBAR に書いて残す。
 */
import { useEffect, useMemo, useState } from "react";

import {
  decodeUsage,
  describeUsage,
  encodeUsage,
  HID_KEYS,
  type HidKey,
  keyOfUsage,
  MODS,
  usageFromEvent,
} from "../korobar/hid";
import {
  type Behavior,
  type BehaviorBinding,
  behaviorName,
  describeBinding,
  type Keymap,
  sortBehaviors,
} from "../korobar/keymap";
import { Section } from "./controls";

type Desc = Behavior["metadata"][number]["param1"][number];

interface Props {
  binding: BehaviorBinding;
  /* キーボードの子機の層で「下の層と同じ」のとき、実際に効く割り当て */
  inherited?: BehaviorBinding;
  behaviors: Behavior[];
  keymap: Keymap;
  onChange: (b: BehaviorBinding) => void;
  linked: boolean;
}

export function BindingEditor({ binding, inherited, behaviors, keymap, onChange, linked }: Props) {
  const sorted = useMemo(() => sortBehaviors(behaviors), [behaviors]);
  const beh = behaviors.find((b) => b.id === binding.behaviorId);
  const trans = behaviors.find((b) => b.displayName === "Transparent");
  const isTrans = beh?.displayName === "Transparent";
  const set = beh ? pickSet(beh, binding.param1) : undefined;

  /* behavior を替えたら、引数はその behavior の最初の候補にする */
  const chooseBehavior = (id: number) => {
    const b = behaviors.find((x) => x.id === id);
    if (!b) return;
    const first = b.metadata.at(0);
    onChange({ behaviorId: id, param1: initial(first?.param1), param2: initial(first?.param2) });
  };

  const common = sorted.slice(0, 6).filter((b) => b.displayName !== "Transparent" || linked);

  return (
    <Section
      title={linked ? "割り当て（キーボードの子機のとき）" : "割り当て"}
      note={
        linked
          ? "キーボードの子機のときだけの割り当て。「直接と同じ」にすると、直接つないだときの割り当てが効きます。"
          : "変えるとすぐ KOROBAR に残ります。"
      }
    >
      <div className="binding-current">
        {isTrans && inherited ? (
          <>
            直接と同じ<span className="binding-sub">{describeBinding(inherited, behaviors, keymap)}</span>
          </>
        ) : (
          describeBinding(binding, behaviors, keymap)
        )}
      </div>

      <div className="chips" role="radiogroup" aria-label="種類">
        {common.map((b) => (
          <button
            key={b.id}
            role="radio"
            aria-checked={b.id === binding.behaviorId}
            className={`chip-btn${b.id === binding.behaviorId ? " on" : ""}`}
            onClick={() => chooseBehavior(b.id)}
          >
            {b.displayName === "Transparent" ? "直接と同じ" : behaviorName(b)}
          </button>
        ))}
        <select
          className="select"
          aria-label="ほかの種類"
          value={common.some((b) => b.id === binding.behaviorId) ? "" : binding.behaviorId}
          onChange={(e) => chooseBehavior(Number(e.target.value))}
        >
          <option value="" disabled>
            ほかの種類…
          </option>
          {sorted
            .filter((b) => b !== trans || linked)
            .map((b) => (
              <option key={b.id} value={b.id}>
                {behaviorName(b)}
              </option>
            ))}
        </select>
      </div>

      {beh && set && (
        <>
          <Param
            descs={paramChoices(beh, "param1")}
            value={binding.param1}
            keymap={keymap}
            onChange={(v) => {
              const next = pickSet(beh, v);
              onChange({ ...binding, param1: v, param2: next === set ? binding.param2 : initial(next?.param2) });
            }}
          />
          <Param
            descs={set.param2}
            value={binding.param2}
            keymap={keymap}
            onChange={(v) => onChange({ ...binding, param2: v })}
          />
        </>
      )}
    </Section>
  );
}

/* param1 が定数のときは、その値を持つ組の param2 を使う */
function pickSet(b: Behavior, param1: number) {
  return (
    b.metadata.find((m) => m.param1.some((d) => d.constant === param1)) ??
    b.metadata.find((m) => m.param1.some((d) => d.constant === undefined)) ??
    b.metadata.at(0)
  );
}

function paramChoices(b: Behavior, which: "param1"): Desc[] {
  return b.metadata.flatMap((m) => m[which]);
}

function initial(descs: Desc[] | undefined): number {
  const d = descs?.[0];
  if (!d) return 0;
  if (d.constant !== undefined) return d.constant;
  if (d.range) return d.range.min;
  return 0;
}

function Param({
  descs,
  value,
  keymap,
  onChange,
}: {
  descs: Desc[];
  value: number;
  keymap: Keymap;
  onChange: (v: number) => void;
}) {
  if (descs.length === 0 || descs.every((d) => d.nil)) return null;
  const hid = descs.find((d) => d.hidUsage);
  if (hid)
    return (
      <KeyPicker label={hid.name} value={value} consumer={(hid.hidUsage?.consumerMax ?? 0) > 0} onChange={onChange} />
    );
  if (descs.some((d) => d.layerId)) {
    return (
      <label className="field">
        <span>層</span>
        <select className="select" value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {keymap.layers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name || `層 ${l.id}`}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const constants = descs.filter((d) => d.constant !== undefined);
  const range = descs.find((d) => d.range);
  const bounds = range?.range;
  return (
    <>
      {constants.length > 0 && (
        <div className="chips" role="radiogroup">
          {constants.map((d) => (
            <button
              key={d.constant}
              role="radio"
              aria-checked={value === d.constant}
              className={`chip-btn${value === d.constant ? " on" : ""}`}
              onClick={() => onChange(d.constant ?? 0)}
            >
              {d.name}
            </button>
          ))}
        </div>
      )}
      {range && bounds && (
        <label className="field">
          <span>{range.name || "値"}</span>
          <input
            className="number"
            type="number"
            min={bounds.min}
            max={bounds.max}
            value={value}
            onChange={(e) => onChange(Math.min(bounds.max, Math.max(bounds.min, Number(e.target.value))))}
          />
        </label>
      )}
    </>
  );
}

/* behavior のメタデータの引数名を日本語に */
const PARAM_NAMES: Record<string, string> = {
  Hold: "長押し",
  Tap: "短く押す",
  Key: "キー",
  Keycode: "キー",
  "Hold Behavior": "長押し",
  "Tap Behavior": "短く押す",
};
function paramLabel(name: string): string {
  return PARAM_NAMES[name] ?? (name || "キー");
}

/* キーを決める。 自分のキーボードで押すか、一覧から選ぶ。 修飾キーは一緒に押すものとして足せる */
function KeyPicker({
  label,
  value,
  consumer,
  onChange,
}: {
  label: string;
  value: number;
  consumer: boolean;
  onChange: (v: number) => void;
}) {
  const [listening, setListening] = useState(false);
  const [query, setQuery] = useState("");
  const u = decodeUsage(value);

  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      /* 修飾キーだけを押している間は待つ（離したら修飾キーそのものに） */
      if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
      const v = usageFromEvent(e);
      if (v !== null) {
        onChange(v);
        setListening(false);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) {
        const v = usageFromEvent(e);
        if (v !== null) {
          onChange(v);
          setListening(false);
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onUp, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [listening, onChange]);

  const list = HID_KEYS.filter(
    (k) =>
      (consumer || k.page === 0x07) &&
      (!query || k.label.toLowerCase().includes(query.toLowerCase()) || k.group.includes(query)),
  );
  const groups = [...new Set(list.map((k) => k.group))];
  const pick = (k: HidKey) => onChange(encodeUsage({ page: k.page, id: k.id, mods: k.page === 0x07 ? u.mods : 0 }));

  return (
    <div className="key-picker" aria-label={paramLabel(label)}>
      <p className="key-group-name">{paramLabel(label)}</p>
      <button className={`btn capture${listening ? " on" : ""}`} onClick={() => setListening((x) => !x)}>
        {listening
          ? "キーを押してください（押したキーがそのまま入る・ここをもう一度押すとやめる）"
          : `キーを押して決める\u3000いま: ${describeUsage(value)}`}
      </button>
      <div className="chips" aria-label="一緒に押す修飾キー">
        {MODS.map((m) => {
          const on = (u.mods & m.bit) !== 0;
          return (
            <button
              key={m.bit}
              className={`chip-btn${on ? " on" : ""}`}
              aria-pressed={on}
              disabled={u.page !== 0x07}
              onClick={() => onChange(encodeUsage({ ...u, mods: u.mods ^ m.bit }))}
            >
              {m.label}
            </button>
          );
        })}
      </div>
      <input
        className="search"
        placeholder="キーを探す（例: F18・Enter・音量）"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="key-list">
        {groups.map((g) => (
          <div key={g} className="key-group">
            <p className="key-group-name">{g}</p>
            <div className="key-grid">
              {list
                .filter((k) => k.group === g)
                .map((k) => {
                  const on = keyOfUsage(u) === k;
                  return (
                    <button key={`${k.page}:${k.id}`} className={`key${on ? " on" : ""}`} onClick={() => pick(k)}>
                      {k.label}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
