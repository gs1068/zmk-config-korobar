/*
 * 割り当ての一覧（下の区画のタブと札）。 札は「何が起きるか」の言葉で出し、押すと ZMK の割り当て
 * （behavior と引数）になる。 behavior はファームが持つ名前（display name）で探し、無ければ札を出さない。
 */
import { encodeUsage, HID_KEYS, PAGE_CONSUMER, PAGE_KEYBOARD } from "./hid";
import type { Behavior, BehaviorBinding, Keymap } from "./keymap";

export type Os = "mac" | "win";

export interface Action {
  label: string;
  /* 札の下の小さい字（キーの組み合わせなど） */
  sub?: string;
  binding: BehaviorBinding;
}

export interface Ctx {
  behaviors: Behavior[];
  keymap: Keymap;
  os: Os;
}

const byName = (ctx: Ctx, ...names: string[]) => ctx.behaviors.find((b) => names.includes(b.displayName));

const C = 0x01;
const S = 0x02;
const A = 0x04;
const G = 0x08; /* Win / ⌘ */

const code = (c: string) => {
  const k = HID_KEYS.find((x) => x.code === c);
  if (!k) throw new Error(`HID の表に無い: ${c}`);
  return k.id;
};

function kp(ctx: Ctx, c: string, mods = 0): BehaviorBinding | null {
  const b = byName(ctx, "Key Press");
  return b ? { behaviorId: b.id, param1: encodeUsage({ page: PAGE_KEYBOARD, id: code(c), mods }), param2: 0 } : null;
}

/* つまみの組（knob.ts）でも使う */
export const kpBinding = kp;

function consumer(ctx: Ctx, id: number): BehaviorBinding | null {
  const b = byName(ctx, "Key Press");
  return b ? { behaviorId: b.id, param1: encodeUsage({ page: PAGE_CONSUMER, id, mods: 0 }), param2: 0 } : null;
}

function plain(ctx: Ctx, names: string[], param1 = 0, param2 = 0): BehaviorBinding | null {
  const b = byName(ctx, ...names);
  return b ? { behaviorId: b.id, param1, param2 } : null;
}

const mods = (os: Os, m: number) => {
  const order: [number, string, string][] = [
    [C, "⌃", "Ctrl"],
    [A, "⌥", "Alt"],
    [S, "⇧", "Shift"],
    [G, "⌘", "Win"],
  ];
  return order
    .filter(([bit]) => m & bit)
    .map(([, mac, win]) => (os === "mac" ? mac : win))
    .join(os === "mac" ? "" : "+");
};

/* キーの組み合わせ。 [Mac の修飾, Mac のキー, Windows の修飾, Windows のキー] */
type Combo = [number, string, number, string];

function shortcut(ctx: Ctx, label: string, combo: Combo, keyLabel?: [string, string]): Action | null {
  const [mm, mk, wm, wk] = combo;
  const [m, k] = ctx.os === "mac" ? [mm, mk] : [wm, wk];
  if (!k) return null;
  const b = kp(ctx, k, m);
  const shown = keyLabel ? keyLabel[ctx.os === "mac" ? 0 : 1] : (HID_KEYS.find((x) => x.code === k)?.label ?? k);
  const sep = ctx.os === "mac" || !m ? "" : "+";
  return b && { label, sub: `${mods(ctx.os, m)}${sep}${shown}`, binding: b };
}

const compact = (xs: (Action | null)[]): Action[] => xs.filter((x): x is Action => x !== null);

function mouse(ctx: Ctx): Action[] {
  const mkp = (label: string, v: number) => {
    const b = plain(ctx, ["Mouse Key Press"], v);
    return b && { label, binding: b };
  };
  return compact([
    mkp("左クリック", 1),
    mkp("右クリック", 2),
    mkp("中クリック", 4),
    mkp("戻る", 8),
    mkp("進む", 16),
    (() => {
      const b = plain(ctx, ["drag_lock"]);
      return b && { label: "ドラッグロック", sub: "長押しして離すと押したまま", binding: b };
    })(),
  ]);
}

function common(ctx: Ctx): Action[] {
  const sc = (label: string, c: Combo, kl?: [string, string]) => shortcut(ctx, label, c, kl);
  return compact([
    ...mouse(ctx).slice(0, 5),
    sc("コピー", [G, "KeyC", C, "KeyC"]),
    sc("貼り付け", [G, "KeyV", C, "KeyV"]),
    sc("切り取り", [G, "KeyX", C, "KeyX"]),
    sc("元に戻す", [G, "KeyZ", C, "KeyZ"]),
    sc("やり直す", [G | S, "KeyZ", C, "KeyY"]),
    sc("スクリーンショット（範囲）", [G | S, "Digit4", G | S, "KeyS"]),
    sc("すべて選択", [G, "KeyA", C, "KeyA"]),
    sc("保存", [G, "KeyS", C, "KeyS"]),
    sc("Enter", [0, "Enter", 0, "Enter"]),
    sc("Esc", [0, "Escape", 0, "Escape"]),
    sc("Delete", [0, "Delete", 0, "Delete"]),
    sc("Backspace", [0, "Backspace", 0, "Backspace"]),
  ]);
}

function shortcuts(ctx: Ctx): { group: string; items: Action[] }[] {
  const sc = (label: string, c: Combo, kl?: [string, string]) => shortcut(ctx, label, c, kl);
  return [
    {
      group: "画面を撮る",
      items: compact([
        sc("範囲を撮る", [G | S, "Digit4", G | S, "KeyS"]),
        sc("画面全体を撮る", [G | S, "Digit3", 0, "PrintScreen"]),
        sc("撮影と録画の道具", [G | S, "Digit5", G | S, "KeyR"]),
        sc("範囲をクリップボードへ", [G | S | C, "Digit4", G | S, "KeyS"]),
      ]),
    },
    {
      group: "編集",
      items: compact([
        sc("コピー", [G, "KeyC", C, "KeyC"]),
        sc("貼り付け", [G, "KeyV", C, "KeyV"]),
        sc("書式なしで貼り付け", [G | S | A, "KeyV", C | S, "KeyV"]),
        sc("切り取り", [G, "KeyX", C, "KeyX"]),
        sc("元に戻す", [G, "KeyZ", C, "KeyZ"]),
        sc("やり直す", [G | S, "KeyZ", C, "KeyY"]),
        sc("すべて選択", [G, "KeyA", C, "KeyA"]),
        sc("探す", [G, "KeyF", C, "KeyF"]),
        sc("保存", [G, "KeyS", C, "KeyS"]),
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
    m("再生 / 一時停止", 0xcd),
    m("次の曲", 0xb5),
    m("前の曲", 0xb6),
    m("消音", 0xe2),
    m("音量 +", 0xe9),
    m("音量 −", 0xea),
    m("画面 明るく", 0x6f),
    m("画面 暗く", 0x70),
  ]);
}

function layers(ctx: Ctx): { group: string; items: Action[] }[] {
  const kinds: [string, string][] = [
    ["Toggle Layer", "押すたびに入る・出る"],
    ["Momentary Layer", "押している間だけ"],
    ["To Layer", "その層へ移る"],
    ["Sticky Layer", "次の 1 回だけ"],
  ];
  return kinds
    .map(([name, group]) => ({
      group,
      items: compact(
        ctx.keymap.layers.map((l) => {
          const b = plain(ctx, [name], l.id);
          return b && { label: l.name || `層 ${l.id}`, binding: b };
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
  return compact([
    p("接続先 1", ["Bluetooth"], 3, 0),
    p("接続先 2", ["Bluetooth"], 3, 1),
    p("接続先 3", ["Bluetooth"], 3, 2),
    p("次の接続先", ["Bluetooth"], 1),
    p("今の接続先を消す", ["Bluetooth"], 0),
    p("USB と Bluetooth を切り替え", ["Output Selection"], 0),
    p("次の置き方", ["kbr_ori", "kbr_orient"], 0xff),
    p("キーボードとつなぎ直す", ["kbr_link"], 0, 0, "組を消して探し直す"),
    p("キーボードとつなぐ", ["kbr_link"], 2),
    p("キーボードと切る", ["kbr_link"], 1),
    p("加速を強く", ["kbr_set"], 1, 10, "10% ずつ"),
    p("加速を弱く", ["kbr_set"], 1, 0xfffffff6, "10% ずつ"),
    p("電源を切る", ["kbr_off", "Soft Off"]),
    p("何もしない", ["None"]),
  ]);
}

export interface Tab {
  id: string;
  label: string;
}

export const TABS: Tab[] = [
  { id: "common", label: "よく使う" },
  { id: "shortcut", label: "ショートカット" },
  { id: "keyboard", label: "キーボード" },
  { id: "mouse", label: "マウス" },
  { id: "media", label: "メディア・画面" },
  { id: "layer", label: "層" },
  { id: "device", label: "本体・接続" },
  { id: "all", label: "すべて" },
];

/* タブの中身。 keyboard と all は絵と引数の欄で別に出す */
export function groupsOf(tab: string, ctx: Ctx): { group: string; items: Action[] }[] {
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
    default:
      return [];
  }
}

export function sameBinding(a: BehaviorBinding | undefined, b: BehaviorBinding): boolean {
  return !!a && a.behaviorId === b.behaviorId && a.param1 === b.param1 && a.param2 === b.param2;
}

export function detectOs(): Os {
  return /Mac|iPhone|iPad/.test(navigator.userAgent) ? "mac" : "win";
}
