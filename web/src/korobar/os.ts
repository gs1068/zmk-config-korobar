/*
 * 使う OS（Windows / Mac）。 割り当ての中のショートカットを、選んだ OS の組み合わせに書き換える。
 * どちらかは割り当てから読む（ファームには残さない）。
 *
 * 書き換え方: 割り当ての一覧（actions.ts）とつまみの組（knob.ts）にある組み合わせは、同じ名前の札の
 * 相手の OS の組み合わせにする（やり直す = Ctrl+Y ↔ ⌘⇧Z、範囲を撮る = Win+Shift+S ↔ ⌘⇧4 など）。
 * 一覧に無いものは Ctrl と ⌘（Win）を入れ替える。 対象は HID の値を引数に持つ behavior（キーを押す・押して話す）。
 */
import { type Ctx, groupsOf, type Os, type TabId } from "./actions";
import { decodeUsage, encodeUsage, MOD, PAGE_KEYBOARD } from "./hid";
import { BEHAVIOR, type Behavior, type BehaviorBinding, type Keymap } from "./keymap";
import { type KnobBinding, knobPresets } from "./knob";

/* 修飾キーそのものの使用番号（左 Ctrl・左 GUI・右 Ctrl・右 GUI） */
const KEY = { LCTRL: 0xe0, LGUI: 0xe3, RCTRL: 0xe4, RGUI: 0xe7 } as const;
const SWAP_KEY: Readonly<Record<number, number>> = {
  [KEY.LCTRL]: KEY.LGUI,
  [KEY.LGUI]: KEY.LCTRL,
  [KEY.RCTRL]: KEY.RGUI,
  [KEY.RGUI]: KEY.RCTRL,
};
const CTRL = MOD.LCTRL | MOD.RCTRL;
const GUI = MOD.LGUI | MOD.RGUI;
const SHORTCUT_TABS: readonly TabId[] = ["common", "shortcut"];

/* HID の値の Ctrl と GUI を入れ替える（一緒に押す修飾と、修飾キーそのもの） */
export function swapCtrlGui(v: number): number {
  const u = decodeUsage(v);
  const ctrl = u.mods & CTRL;
  const gui = u.mods & GUI;
  const mods = (u.mods & ~(CTRL | GUI)) | (ctrl << 3) | (gui >> 3);
  const id = u.page === PAGE_KEYBOARD ? (SWAP_KEY[u.id] ?? u.id) : u.id;
  return encodeUsage({ page: u.page, id, mods });
}

/* Ctrl と GUI の数（修飾キーそのものも数える） */
function count(v: number): { ctrl: number; gui: number } {
  const u = decodeUsage(v);
  const key = u.page === PAGE_KEYBOARD ? u.id : -1;
  return {
    ctrl: (u.mods & CTRL ? 1 : 0) + (key === KEY.LCTRL || key === KEY.RCTRL ? 1 : 0),
    gui: (u.mods & GUI ? 1 : 0) + (key === KEY.LGUI || key === KEY.RGUI ? 1 : 0),
  };
}

/*
 * OS ごとの組み合わせの対応。 割り当ての一覧とつまみの組を両方の OS で作り、同じ名前の札の HID の値を
 * 対にする。 両方の OS で同じ値（Enter など）は入れない
 */
class Dictionary {
  private readonly to: Record<Os, Map<number, number>> = { mac: new Map(), win: new Map() };

  constructor(behaviors: readonly Behavior[], keymap: Keymap) {
    const ctx = (os: Os): Ctx => ({ behaviors, keymap, os });
    const named = (os: Os): Map<string, BehaviorBinding> => {
      const out = new Map<string, BehaviorBinding>();
      for (const tab of SHORTCUT_TABS) {
        for (const g of groupsOf(tab, ctx(os))) for (const a of g.items) out.set(`${g.group}/${a.label}`, a.binding);
      }
      for (const p of knobPresets(ctx(os))) {
        out.set(`つまみ/${p.label}/cw`, p.value.cw);
        out.set(`つまみ/${p.label}/ccw`, p.value.ccw);
      }
      return out;
    };
    const win = named("win");
    for (const [name, m] of named("mac")) {
      const w = win.get(name);
      if (w?.behaviorId !== m.behaviorId || w.param1 === m.param1) continue;
      /* 先に見つけた対を使う（同じ組み合わせが一覧に 2 度出ても同じ対になる） */
      if (!this.to.mac.has(w.param1)) this.to.mac.set(w.param1, m.param1);
      if (!this.to.win.has(m.param1)) this.to.win.set(m.param1, w.param1);
    }
  }

  /* その OS だけの組み合わせか */
  belongsTo(v: number): Os | null {
    if (this.to.mac.has(v)) return "win";
    if (this.to.win.has(v)) return "mac";
    return null;
  }

  convert(v: number, os: Os): number {
    if (v === 0) return 0;
    const known = this.to[os].get(v);
    if (known !== undefined) return known;
    /* 相手の OS の組み合わせなら、もう合っている */
    if (this.belongsTo(v) === os) return v;
    const c = count(v);
    const wrongSide = os === "mac" ? c.ctrl > 0 && c.gui === 0 : c.gui > 0 && c.ctrl === 0;
    return wrongSide ? swapCtrlGui(v) : v;
  }
}

function hidBehaviorIds(behaviors: readonly Behavior[]): Set<number> {
  const names: string[] = [BEHAVIOR.KEY_PRESS, BEHAVIOR.PUSH_TO_TALK];
  return new Set(behaviors.filter((b) => names.includes(b.displayName)).map((b) => b.id));
}

/* 割り当てが Mac 向けか Windows 向けか。 一覧の組み合わせで決め、無ければ Ctrl と ⌘ の多い方。 決まらなければ null */
export function osOfKeymap(keymap: Keymap, behaviors: readonly Behavior[]): Os | null {
  const ids = hidBehaviorIds(behaviors);
  const dict = new Dictionary(behaviors, keymap);
  const score = { mac: 0, win: 0 };
  for (const layer of keymap.layers) {
    for (const b of layer.bindings) {
      if (!ids.has(b.behaviorId)) continue;
      for (const v of [b.param1, b.param2]) {
        const os = dict.belongsTo(v);
        if (os) {
          score[os] += 1;
          continue;
        }
        const c = count(v);
        score.win += c.ctrl;
        score.mac += c.gui;
      }
    }
  }
  if (score.mac === score.win) return null;
  return score.mac > score.win ? "mac" : "win";
}

export interface BindingChange {
  layerId: number;
  position: number;
  binding: BehaviorBinding;
}

function convertBinding(b: BehaviorBinding, ids: Set<number>, dict: Dictionary, os: Os): BehaviorBinding {
  if (!ids.has(b.behaviorId)) return b;
  return { ...b, param1: dict.convert(b.param1, os), param2: dict.convert(b.param2, os) };
}

const changed = (a: BehaviorBinding, b: BehaviorBinding) => a.param1 !== b.param1 || a.param2 !== b.param2;

/* 全部の層の割り当てを os の組み合わせにする（変わるものだけ） */
export function convertKeymap(keymap: Keymap, behaviors: readonly Behavior[], os: Os): BindingChange[] {
  const ids = hidBehaviorIds(behaviors);
  const dict = new Dictionary(behaviors, keymap);
  const out: BindingChange[] = [];
  for (const layer of keymap.layers) {
    layer.bindings.forEach((b, position) => {
      const binding = convertBinding(b, ids, dict, os);
      if (changed(b, binding)) out.push({ layerId: layer.id, position, binding });
    });
  }
  return out;
}

/* つまみの割り当てを os の組み合わせにする。 変わらなければ null */
export function convertKnob(
  k: KnobBinding,
  keymap: Keymap,
  behaviors: readonly Behavior[],
  os: Os,
): KnobBinding | null {
  const ids = hidBehaviorIds(behaviors);
  const dict = new Dictionary(behaviors, keymap);
  const cw = convertBinding(k.cw, ids, dict, os);
  const ccw = convertBinding(k.ccw, ids, dict, os);
  return changed(cw, k.cw) || changed(ccw, k.ccw) ? { cw, ccw } : null;
}
