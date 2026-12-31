/*
 * Mac / Windows の初期設定。 割り当ての中の Ctrl と ⌘（Win）を入れ替えるだけ。 どちらかは割り当てから読む
 * （ファームには残さない）。 入れ替えるのは HID の値を引数に持つ behavior（キーを押す・押して話す）。
 */
import type { Os } from "./actions";
import { decodeUsage, encodeUsage, MOD, PAGE_KEYBOARD } from "./hid";
import { BEHAVIOR, type Behavior, type BehaviorBinding, type Keymap } from "./keymap";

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

function hidBehaviorIds(behaviors: readonly Behavior[]): Set<number> {
  const names: string[] = [BEHAVIOR.KEY_PRESS, BEHAVIOR.PUSH_TO_TALK];
  return new Set(behaviors.filter((b) => names.includes(b.displayName)).map((b) => b.id));
}

/* 割り当てが Mac 向け（⌘ が多い）か Windows 向け（Ctrl が多い）か。 どちらも無ければ null */
export function osOfKeymap(keymap: Keymap, behaviors: readonly Behavior[]): Os | null {
  const ids = hidBehaviorIds(behaviors);
  let ctrl = 0;
  let gui = 0;
  for (const layer of keymap.layers) {
    for (const b of layer.bindings) {
      if (!ids.has(b.behaviorId)) continue;
      for (const v of [b.param1, b.param2]) {
        const c = count(v);
        ctrl += c.ctrl;
        gui += c.gui;
      }
    }
  }
  if (ctrl === gui) return null;
  return gui > ctrl ? "mac" : "win";
}

export interface BindingChange {
  layerId: number;
  position: number;
  binding: BehaviorBinding;
}

/* 全部の層で Ctrl と ⌘ を入れ替えた割り当て（変わるものだけ） */
export function swapKeymap(keymap: Keymap, behaviors: readonly Behavior[]): BindingChange[] {
  const ids = hidBehaviorIds(behaviors);
  const out: BindingChange[] = [];
  for (const layer of keymap.layers) {
    layer.bindings.forEach((b, position) => {
      if (!ids.has(b.behaviorId)) return;
      const binding = { ...b, param1: swapCtrlGui(b.param1), param2: b.param2 ? swapCtrlGui(b.param2) : 0 };
      if (binding.param1 !== b.param1 || binding.param2 !== b.param2) {
        out.push({ layerId: layer.id, position, binding });
      }
    });
  }
  return out;
}
