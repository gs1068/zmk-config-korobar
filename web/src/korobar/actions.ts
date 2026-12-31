/*
 * 割り当ての一覧（下の区画のタブと札）。 札は「何が起きるか」の言葉で出し、押すと ZMK の割り当て
 * （behavior と引数）になる。 behavior はファームが持つ名前（display name）で探し、無ければ札を出さない。
 */
import { CONSUMER, encodeUsage, keyOfCode, MOD, PAGE_CONSUMER, PAGE_KEYBOARD } from "./hid";
import {
  BEHAVIOR,
  type Behavior,
  type BehaviorBinding,
  BT,
  findBehavior,
  type Keymap,
  layerLabel,
  MOUSE_BUTTON,
} from "./keymap";

export type Os = "mac" | "win";

export interface Action {
  label: string;
  /* 札の下の小さい字（キーの組み合わせなど） */
  sub?: string | undefined;
  binding: BehaviorBinding;
}

export interface Ctx {
  behaviors: readonly Behavior[];
  keymap: Keymap;
  os: Os;
}

interface Group {
  group: string;
  items: Action[];
}

const C = MOD.LCTRL;
const S = MOD.LSHIFT;
const A = MOD.LALT;
const G = MOD.LGUI; /* Win / ⌘ */

/* KOROBAR のファームの behavior の引数 */
const OUT_TOGGLE = 0; /* Output Selection の OUT_TOG */
const ORIENT_NEXT = 0xff; /* kbr_ori の「次の置き方」 */
const LINK = { RELINK: 0, UNLINK: 1, LINK: 2 } as const; /* kbr_link */
const SET_ACCEL = 1; /* kbr_set で変える設定（加速） */
const ACCEL_STEP = 10; /* kbr_set の 1 回で変える量（%） */
/* 負の数を 32 ビットの符号なしで送る */
const u32 = (v: number) => v >>> 0;

function idOfCode(c: string): number {
  const k = keyOfCode(c);
  if (!k) throw new Error(`HID の表に無い: ${c}`);
  return k.id;
}

/* キーを押す割り当て（つまみの組（knob.ts）でも使う） */
export function kp(ctx: Ctx, c: string, mods = 0): BehaviorBinding | null {
  const b = findBehavior(ctx.behaviors, BEHAVIOR.KEY_PRESS);
  return b
    ? { behaviorId: b.id, param1: encodeUsage({ page: PAGE_KEYBOARD, id: idOfCode(c), mods }), param2: 0 }
    : null;
}

export function consumer(ctx: Ctx, id: number): BehaviorBinding | null {
  const b = findBehavior(ctx.behaviors, BEHAVIOR.KEY_PRESS);
  return b ? { behaviorId: b.id, param1: encodeUsage({ page: PAGE_CONSUMER, id, mods: 0 }), param2: 0 } : null;
}

function plain(ctx: Ctx, names: string[], param1 = 0, param2 = 0): BehaviorBinding | null {
  const b = findBehavior(ctx.behaviors, ...names);
  return b ? { behaviorId: b.id, param1, param2 } : null;
}

/* 修飾キーの書き方。 Mac は記号を続けて、Windows は名前を + でつなぐ */
const MOD_ORDER: readonly [bit: number, mac: string, win: string][] = [
  [C, "⌃", "Ctrl"],
  [A, "⌥", "Alt"],
  [S, "⇧", "Shift"],
  [G, "⌘", "Win"],
];
function modsLabel(os: Os, m: number): string {
  return MOD_ORDER.filter(([bit]) => m & bit)
    .map(([, mac, win]) => (os === "mac" ? mac : win))
    .join(os === "mac" ? "" : "+");
}

/* キーの組み合わせ。 [Mac の修飾, Mac のキー, Windows の修飾, Windows のキー] */
type Combo = [number, string, number, string];

interface Shortcut {
  label: string;
  combo: Combo;
  /* キーの見せ方 [Mac, Windows]（HID の表の呼び名と違うとき） */
  keyLabel?: [string, string] | undefined;
}

/* よく使うタブとショートカットのタブの両方に出す組 */
const COPY: Shortcut = { label: "コピー", combo: [G, "KeyC", C, "KeyC"] };
const PASTE: Shortcut = { label: "貼り付け", combo: [G, "KeyV", C, "KeyV"] };
const CUT: Shortcut = { label: "切り取り", combo: [G, "KeyX", C, "KeyX"] };
const UNDO: Shortcut = { label: "元に戻す", combo: [G, "KeyZ", C, "KeyZ"] };
const REDO: Shortcut = { label: "やり直す", combo: [G | S, "KeyZ", C, "KeyY"] };
const SELECT_ALL: Shortcut = { label: "すべて選択", combo: [G, "KeyA", C, "KeyA"] };
const SAVE: Shortcut = { label: "保存", combo: [G, "KeyS", C, "KeyS"] };
const SHOT_AREA: Shortcut = { label: "範囲を撮る", combo: [G | S, "Digit4", G | S, "KeyS"] };

/* 組み合わせの札。 押すキーと修飾を OS に合わせて選ぶ */
function shortcut(ctx: Ctx, { label, combo, keyLabel }: Shortcut): Action | null {
  const [mm, mk, wm, wk] = combo;
  const mac = ctx.os === "mac";
  const [m, k] = mac ? [mm, mk] : [wm, wk];
  if (!k) return null;
  const b = kp(ctx, k, m);
  const shown = keyLabel ? keyLabel[mac ? 0 : 1] : (keyOfCode(k)?.label ?? k);
  const sep = mac || !m ? "" : "+";
  return b && { label, sub: `${modsLabel(ctx.os, m)}${sep}${shown}`, binding: b };
}

const compact = (xs: (Action | null)[]): Action[] => xs.filter((x): x is Action => x !== null);

function mouseButtons(ctx: Ctx): Action[] {
  const mkp = (label: string, v: number) => {
    const b = plain(ctx, [BEHAVIOR.MOUSE_KEY_PRESS], v);
    return b && { label, binding: b };
  };
  return compact([
    mkp("左クリック", MOUSE_BUTTON.LEFT),
    mkp("右クリック", MOUSE_BUTTON.RIGHT),
    mkp("中クリック", MOUSE_BUTTON.MIDDLE),
    mkp("戻る", MOUSE_BUTTON.BACK),
    mkp("進む", MOUSE_BUTTON.FORWARD),
  ]);
}

function mouse(ctx: Ctx): Action[] {
  const drag = plain(ctx, [BEHAVIOR.DRAG_LOCK]);
  return compact([
    ...mouseButtons(ctx),
    drag && { label: "ドラッグロック", sub: "長押しして離すと押したまま", binding: drag },
  ]);
}

function common(ctx: Ctx): Action[] {
  const sc = (s: Shortcut) => shortcut(ctx, s);
  return compact([
    ...mouseButtons(ctx),
    sc(COPY),
    sc(PASTE),
    sc(CUT),
    sc(UNDO),
    sc(REDO),
    sc({ ...SHOT_AREA, label: "スクリーンショット（範囲）" }),
    sc(SELECT_ALL),
    sc(SAVE),
    sc({ label: "Enter", combo: [0, "Enter", 0, "Enter"] }),
    sc({ label: "Esc", combo: [0, "Escape", 0, "Escape"] }),
    sc({ label: "Delete", combo: [0, "Delete", 0, "Delete"] }),
    sc({ label: "Backspace", combo: [0, "Backspace", 0, "Backspace"] }),
  ]);
}

function shortcuts(ctx: Ctx): Group[] {
  const sc = (label: string, combo: Combo, keyLabel?: [string, string]) => shortcut(ctx, { label, combo, keyLabel });
  const of = (s: Shortcut) => shortcut(ctx, s);
  return [
    {
      group: "画面を撮る",
      items: compact([
        of(SHOT_AREA),
        sc("画面全体を撮る", [G | S, "Digit3", 0, "PrintScreen"]),
        sc("撮影と録画の道具", [G | S, "Digit5", G | S, "KeyR"]),
        sc("範囲をクリップボードへ", [G | S | C, "Digit4", G | S, "KeyS"]),
      ]),
    },
    {
      group: "編集",
      items: compact([
        of(COPY),
        of(PASTE),
        sc("書式なしで貼り付け", [G | S | A, "KeyV", C | S, "KeyV"]),
        of(CUT),
        of(UNDO),
        of(REDO),
        of(SELECT_ALL),
        sc("探す", [G, "KeyF", C, "KeyF"]),
        of(SAVE),
        sc("印刷", [G, "KeyP", C, "KeyP"]),
      ]),
    },
    {
      group: "ウィンドウとアプリ",
      items: compact([
        sc("アプリを切り替える", [G, "Tab", A, "Tab"]),
        sc("ウィンドウを閉じる", [G, "KeyW", C, "KeyW"]),
        sc("アプリを終わる", [G, "KeyQ", A, "F4"]),
        sc("デスクトップを出す", [0, "F11", G, "KeyD"]),
        sc("ウィンドウの一覧", [C, "ArrowUp", G, "Tab"]),
        sc("左のデスクトップへ", [C, "ArrowLeft", G | C, "ArrowLeft"]),
        sc("右のデスクトップへ", [C, "ArrowRight", G | C, "ArrowRight"]),
        sc("最小化", [G, "KeyM", G, "ArrowDown"]),
        sc("全画面", [G | C, "KeyF", 0, "F11"]),
      ]),
    },
    {
      group: "ブラウザ",
      items: compact([
        sc("新しいタブ", [G, "KeyT", C, "KeyT"]),
        sc("閉じたタブを開き直す", [G | S, "KeyT", C | S, "KeyT"]),
        sc("次のタブ", [C, "Tab", C, "Tab"]),
        sc("前のタブ", [C | S, "Tab", C | S, "Tab"]),
        sc("読み込み直す", [G, "KeyR", 0, "F5"]),
        sc("拡大", [G, "Equal", C, "Equal"]),
        sc("縮小", [G, "Minus", C, "Minus"]),
        sc("等倍", [G, "Digit0", C, "Digit0"]),
      ]),
    },
    {
      group: "システム",
      items: compact([
        sc("検索", [G, "Space", G, "KeyS"]),
        sc("画面をロック", [G | C, "KeyQ", G, "KeyL"]),
        sc("絵文字", [G | C, "Space", G, "Period"]),
        sc("音声入力", [0, "F18", G, "KeyH"], ["F18（アプリで割り当て）", "H"]),
        sc("入力の切り替え", [C, "Space", A, "Backquote"]),
        sc("タスク マネージャー / 強制終了", [G | A, "Escape", C | S, "Escape"]),
        sc("設定", [G, "Comma", G, "KeyI"]),
      ]),
    },
  ];
}

function media(ctx: Ctx): Action[] {
  const m = (label: string, id: number) => {
    const b = consumer(ctx, id);
    return b && { label, binding: b };
  };
  return compact([
    m("再生 / 一時停止", CONSUMER.PLAY_PAUSE),
    m("次の曲", CONSUMER.NEXT_TRACK),
    m("前の曲", CONSUMER.PREV_TRACK),
    m("消音", CONSUMER.MUTE),
    m("音量 +", CONSUMER.VOLUME_UP),
    m("音量 −", CONSUMER.VOLUME_DOWN),
    m("画面 明るく", CONSUMER.BRIGHTNESS_UP),
    m("画面 暗く", CONSUMER.BRIGHTNESS_DOWN),
  ]);
}

function layers(ctx: Ctx): Group[] {
  const kinds: [string, string][] = [
    [BEHAVIOR.TOGGLE_LAYER, "押すたびに入る・出る"],
    [BEHAVIOR.MOMENTARY_LAYER, "押している間だけ"],
    [BEHAVIOR.TO_LAYER, "その層へ移る"],
    [BEHAVIOR.STICKY_LAYER, "次の 1 回だけ"],
  ];
  return kinds
    .map(([name, group]) => ({
      group,
      items: compact(
        ctx.keymap.layers.map((l) => {
          const b = plain(ctx, [name], l.id);
          return b && { label: layerLabel(l), binding: b };
        }),
      ),
    }))
    .filter((g) => g.items.length > 0);
}

function device(ctx: Ctx): Action[] {
  const p = (label: string, names: string[], a = 0, b = 0, sub?: string) => {
    const x = plain(ctx, names, a, b);
    return x && { label, sub, binding: x };
  };
  const bt = BEHAVIOR.BLUETOOTH;
  return compact([
    p("接続先 1", [bt], BT.SELECT, 0),
    p("接続先 2", [bt], BT.SELECT, 1),
    p("接続先 3", [bt], BT.SELECT, 2),
    p("次の接続先", [bt], BT.NEXT),
    p("今の接続先を消す", [bt], BT.CLEAR),
    p("USB と Bluetooth を切り替え", [BEHAVIOR.OUTPUT_SELECTION], OUT_TOGGLE),
    p("次の置き方", [BEHAVIOR.KBR_ORI, BEHAVIOR.KBR_ORIENT], ORIENT_NEXT),
    p("キーボードとつなぎ直す", [BEHAVIOR.KBR_LINK], LINK.RELINK, 0, "組を消して探し直す"),
    p("キーボードとつなぐ", [BEHAVIOR.KBR_LINK], LINK.LINK),
    p("キーボードと切る", [BEHAVIOR.KBR_LINK], LINK.UNLINK),
    p("加速を強く", [BEHAVIOR.KBR_SET], SET_ACCEL, ACCEL_STEP, "10% ずつ"),
    p("加速を弱く", [BEHAVIOR.KBR_SET], SET_ACCEL, u32(-ACCEL_STEP), "10% ずつ"),
    p("電源を切る", [BEHAVIOR.KBR_OFF, BEHAVIOR.SOFT_OFF]),
    p("何もしない", [BEHAVIOR.NONE]),
  ]);
}

export const TABS = [
  { id: "common", label: "よく使う" },
  { id: "shortcut", label: "ショートカット" },
  { id: "keyboard", label: "キーボード" },
  { id: "mouse", label: "マウス" },
  { id: "media", label: "メディア・画面" },
  { id: "layer", label: "層" },
  { id: "device", label: "本体・接続" },
  { id: "all", label: "すべて" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

/* タブの中身。 keyboard と all は絵と引数の欄で別に出す */
export function groupsOf(tab: TabId, ctx: Ctx): Group[] {
  switch (tab) {
    case "common":
      return [{ group: "", items: common(ctx) }];
    case "shortcut":
      return shortcuts(ctx);
    case "mouse":
      return [{ group: "", items: mouse(ctx) }];
    case "media":
      return [{ group: "", items: media(ctx) }];
    case "layer":
      return layers(ctx);
    case "device":
      return [{ group: "", items: device(ctx) }];
    case "keyboard":
    case "all":
      return [];
  }
}

export function sameBinding(a: BehaviorBinding | undefined, b: BehaviorBinding): boolean {
  return !!a && a.behaviorId === b.behaviorId && a.param1 === b.param1 && a.param2 === b.param2;
}

export function detectOs(): Os {
  return /Mac|iPhone|iPad/.test(navigator.userAgent) ? "mac" : "win";
}
