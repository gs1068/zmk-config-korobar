/*
 * 割り当ての一覧（3D の下の区画）。 タブで分類を切り替え、候補を一度に全部見て選ぶ。
 * キーボードのタブはキーボードの絵からキーを選び、修飾キーを一緒に押すものとして足せる。
 */
import "./palette.css";

import { type ReactNode, useEffect, useState } from "react";

import { type Action, type Ctx, detectOs, groupsOf, type Os, sameBinding, TABS } from "../korobar/actions";
import { decodeUsage, encodeUsage, HID_KEYS, MODS, PAGE_KEYBOARD, usageFromEvent } from "../korobar/hid";
import type { Behavior, BehaviorBinding, Keymap } from "../korobar/keymap";

interface Props {
  target: string;
  binding: BehaviorBinding | undefined;
  behaviors: Behavior[];
  keymap: Keymap;
  linked: boolean;
  onPick: (b: BehaviorBinding) => void;
  onClose: () => void;
  /* 「すべて」のタブ（behavior と引数を直接決める欄） */
  advanced: ReactNode;
}

export function Palette({ target, binding, behaviors, keymap, linked, onPick, onClose, advanced }: Props) {
  const [tab, setTab] = useState("common");
  const [os, setOs] = useState<Os>(detectOs);
  const ctx: Ctx = { behaviors, keymap, os };
  const trans = behaviors.find((b) => b.displayName === "Transparent");

  return (
    <section className="palette" aria-label={`${target} の割り当て`}>
      <header className="palette-head">
        <p className="palette-title">
          <span className="muted">割り当て</span> {target}
        </p>
        <div className="palette-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? "on" : ""}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="palette-tools">
          {(tab === "shortcut" || tab === "common") && (
            <div className="segmented mini" role="radiogroup" aria-label="OS">
              {(["mac", "win"] as const).map((o) => (
                <button
                  key={o}
                  role="radio"
                  aria-checked={os === o}
                  className={os === o ? "on" : ""}
                  onClick={() => setOs(o)}
                >
                  {o === "mac" ? "Mac" : "Windows"}
                </button>
              ))}
            </div>
          )}
          <button className="btn icon-btn" onClick={onClose} aria-label="閉じる">
            ×
          </button>
        </div>
      </header>

      <div className="palette-body">
        {linked && trans && (
          <div className="tiles">
            <Tile
              action={{
                label: "直接と同じ",
                sub: "直接つないだときの割り当て",
                binding: { behaviorId: trans.id, param1: 0, param2: 0 },
              }}
              current={binding}
              onPick={onPick}
            />
          </div>
        )}
        {tab === "keyboard" && <KeyboardPicker binding={binding} behaviors={behaviors} onPick={onPick} />}
        {tab === "all" && advanced}
        {groupsOf(tab, ctx).map((g) => (
          <div key={g.group} className="tile-group">
            {g.group && <p className="tile-group-name">{g.group}</p>}
            <div className="tiles">
              {g.items.map((a) => (
                <Tile key={a.label + (a.sub ?? "")} action={a} current={binding} onPick={onPick} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Tile({
  action,
  current,
  onPick,
}: {
  action: Action;
  current: BehaviorBinding | undefined;
  onPick: (b: BehaviorBinding) => void;
}) {
  const on = sameBinding(current, action.binding);
  return (
    <button className={`tile${on ? " on" : ""}`} aria-pressed={on} onClick={() => onPick(action.binding)}>
      <span className="tile-label">{action.label}</span>
      {action.sub && action.sub !== action.label && <span className="tile-sub">{action.sub}</span>}
    </button>
  );
}

/* ---- キーボードの絵 ---- */

/* [KeyboardEvent.code, 幅（1 = 1 キー）] 。 幅だけの行は隙間 */
type Cap = [string, number] | number;
const MAIN: Cap[][] = [
  [
    ["Escape", 1],
    0.5,
    ["F1", 1],
    ["F2", 1],
    ["F3", 1],
    ["F4", 1],
    0.25,
    ["F5", 1],
    ["F6", 1],
    ["F7", 1],
    ["F8", 1],
    0.25,
    ["F9", 1],
    ["F10", 1],
    ["F11", 1],
    ["F12", 1],
  ],
  [
    ["Backquote", 1],
    ["Digit1", 1],
    ["Digit2", 1],
    ["Digit3", 1],
    ["Digit4", 1],
    ["Digit5", 1],
    ["Digit6", 1],
    ["Digit7", 1],
    ["Digit8", 1],
    ["Digit9", 1],
    ["Digit0", 1],
    ["Minus", 1],
    ["Equal", 1],
    ["Backspace", 2],
  ],
  [
    ["Tab", 1.5],
    ["KeyQ", 1],
    ["KeyW", 1],
    ["KeyE", 1],
    ["KeyR", 1],
    ["KeyT", 1],
    ["KeyY", 1],
    ["KeyU", 1],
    ["KeyI", 1],
    ["KeyO", 1],
    ["KeyP", 1],
    ["BracketLeft", 1],
    ["BracketRight", 1],
    ["Backslash", 1.5],
  ],
  [
    ["CapsLock", 1.75],
    ["KeyA", 1],
    ["KeyS", 1],
    ["KeyD", 1],
    ["KeyF", 1],
    ["KeyG", 1],
    ["KeyH", 1],
    ["KeyJ", 1],
    ["KeyK", 1],
    ["KeyL", 1],
    ["Semicolon", 1],
    ["Quote", 1],
    ["Enter", 2.25],
  ],
  [
    ["ShiftLeft", 2.25],
    ["KeyZ", 1],
    ["KeyX", 1],
    ["KeyC", 1],
    ["KeyV", 1],
    ["KeyB", 1],
    ["KeyN", 1],
    ["KeyM", 1],
    ["Comma", 1],
    ["Period", 1],
    ["Slash", 1],
    ["ShiftRight", 2.75],
  ],
  [
    ["ControlLeft", 1.25],
    ["MetaLeft", 1.25],
    ["AltLeft", 1.25],
    ["Space", 6.25],
    ["AltRight", 1.25],
    ["MetaRight", 1.25],
    ["ContextMenu", 1.25],
    ["ControlRight", 1.25],
  ],
];
const NAV: Cap[][] = [
  [
    ["PrintScreen", 1],
    ["ScrollLock", 1],
    ["Pause", 1],
  ],
  [
    ["Insert", 1],
    ["Home", 1],
    ["PageUp", 1],
  ],
  [
    ["Delete", 1],
    ["End", 1],
    ["PageDown", 1],
  ],
  [3],
  [1, ["ArrowUp", 1], 1],
  [
    ["ArrowLeft", 1],
    ["ArrowDown", 1],
    ["ArrowRight", 1],
  ],
];
const EXTRA: { name: string; caps: Cap[] }[] = [
  {
    name: "日本語",
    caps: [
      ["NonConvert", 1.25],
      ["Convert", 1.25],
      ["KanaMode", 1.25],
      ["Lang2", 1.5],
      ["Lang1", 1.5],
      ["IntlYen", 1],
      ["IntlRo", 1],
    ],
  },
  { name: "F13〜F24（アプリの割り当てに）", caps: Array.from({ length: 12 }, (_, i): Cap => [`F${i + 13}`, 1]) },
  {
    name: "テンキー",
    caps: [
      "NumLock",
      "NumpadDivide",
      "NumpadMultiply",
      "NumpadSubtract",
      "NumpadAdd",
      "NumpadEnter",
      "NumpadDecimal",
      ...Array.from({ length: 10 }, (_, i) => `Numpad${i}`),
    ].map((c): Cap => [c, 1]),
  },
];

const SHORT: Record<string, string> = {
  Backspace: "⌫",
  Enter: "Enter",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
  AltLeft: "Alt",
  AltRight: "Alt",
  MetaLeft: "Win/⌘",
  MetaRight: "Win/⌘",
  ContextMenu: "Menu",
  CapsLock: "Caps",
  PrintScreen: "PrtSc",
  ScrollLock: "ScrLk",
  PageUp: "PgUp",
  PageDown: "PgDn",
  Insert: "Ins",
  Delete: "Del",
  Escape: "Esc",
};

function KeyboardPicker({
  binding,
  behaviors,
  onPick,
}: {
  binding: BehaviorBinding | undefined;
  behaviors: Behavior[];
  onPick: (b: BehaviorBinding) => void;
}) {
  const kpb = behaviors.find((b) => b.displayName === "Key Press");
  const keyValue = kpb && binding?.behaviorId === kpb.id ? binding.param1 : undefined;
  const isKey = keyValue !== undefined;
  const u = isKey ? decodeUsage(keyValue) : { page: PAGE_KEYBOARD, id: 0, mods: 0 };
  const [mods, setMods] = useState(u.mods);
  const [listening, setListening] = useState(false);

  const emit = (page: number, id: number, m: number) => {
    if (kpb) onPick({ behaviorId: kpb.id, param1: encodeUsage({ page, id, mods: m }), param2: 0 });
  };

  useEffect(() => {
    if (!listening) return;
    const MOD_KEYS = ["Control", "Shift", "Alt", "Meta"];
    const take = (e: KeyboardEvent, up: boolean) => {
      if (MOD_KEYS.includes(e.key) !== up) return;
      e.preventDefault();
      const v = usageFromEvent(e);
      if (v === null || !kpb) return;
      const d = decodeUsage(v);
      setMods(d.mods);
      onPick({ behaviorId: kpb.id, param1: v, param2: 0 });
      setListening(false);
    };
    const down = (e: KeyboardEvent) => take(e, false);
    const upH = (e: KeyboardEvent) => take(e, true);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", upH, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", upH, true);
    };
  }, [listening, kpb, onPick]);

  if (!kpb) return <p className="section-note">このファームには「キー」の behavior がありません。</p>;

  const cap = (c: Cap, i: number) => {
    if (typeof c === "number") return <span key={`gap${i}`} className="kgap" style={{ flexGrow: c }} />;
    const [codeName, w] = c;
    const k = HID_KEYS.find((x) => x.code === codeName);
    if (!k) return null;
    const on = isKey && u.page === k.page && u.id === k.id;
    return (
      <button
        key={codeName}
        className={`kcap${on ? " on" : ""}`}
        style={{ flexGrow: w }}
        onClick={() => emit(k.page, k.id, k.group === "修飾" ? 0 : mods)}
        title={k.label}
      >
        {SHORT[codeName] ?? k.label.replace("テンキー ", "")}
      </button>
    );
  };

  return (
    <div className="kb-picker">
      <div className="kb-tools">
        <span className="muted">一緒に押す</span>
        {MODS.map((m) => (
          <button
            key={m.bit}
            className={`chip-btn${mods & m.bit ? " on" : ""}`}
            aria-pressed={(mods & m.bit) !== 0}
            onClick={() => {
              const next = mods ^ m.bit;
              setMods(next);
              if (isKey && u.page === PAGE_KEYBOARD) emit(u.page, u.id, next);
            }}
          >
            {m.label}
          </button>
        ))}
        <button className={`btn capture${listening ? " on" : ""}`} onClick={() => setListening((x) => !x)}>
          {listening ? "キーを押してください（押したキーがそのまま入る）" : "自分のキーボードで押して決める"}
        </button>
      </div>
      <div className="kb-board">
        <div className="kb-main">
          {MAIN.map((row, r) => (
            <div key={r} className={`krow${r === 0 ? " fn" : ""}`}>
              {row.map(cap)}
            </div>
          ))}
        </div>
        <div className="kb-nav">
          {NAV.map((row, r) => (
            <div key={r} className={`krow${r === 0 ? " fn" : ""}`}>
              {row.map(cap)}
            </div>
          ))}
        </div>
      </div>
      {EXTRA.map((g) => (
        <div key={g.name} className="tile-group">
          <p className="tile-group-name">{g.name}</p>
          <div className="krow wrap">{g.caps.map(cap)}</div>
        </div>
      ))}
    </div>
  );
}
