import { describe, expect, it } from "vitest";

import { encodeUsage, MOD, PAGE_KEYBOARD } from "./hid";
import type { Behavior, Keymap } from "./keymap";
import { osOfKeymap, swapCtrlGui, swapKeymap } from "./os";

const kb = (id: number, mods = 0) => encodeUsage({ page: PAGE_KEYBOARD, id, mods });
const C = 0x06;
const V = 0x19;

const nil = [{ name: "", nil: {} }];
const behaviors: Behavior[] = ["Key Press", "push_to_talk", "Mouse Key Press"].map((displayName, i) => ({
  id: i + 1,
  displayName,
  metadata: [{ param1: nil, param2: nil }],
}));

const keymap = (bindings: { behaviorId: number; param1: number; param2: number }[]): Keymap => ({
  availableLayers: 0,
  maxLayerNameLength: 20,
  layers: [{ id: 0, name: "基本", bindings }],
});

describe("swapCtrlGui", () => {
  it("一緒に押す Ctrl と ⌘ を入れ替える（左右とも）", () => {
    expect(swapCtrlGui(kb(C, MOD.LCTRL))).toBe(kb(C, MOD.LGUI));
    expect(swapCtrlGui(kb(C, MOD.RGUI))).toBe(kb(C, MOD.RCTRL));
    expect(swapCtrlGui(kb(C, MOD.LCTRL | MOD.LSHIFT))).toBe(kb(C, MOD.LGUI | MOD.LSHIFT));
    expect(swapCtrlGui(kb(C, MOD.LCTRL | MOD.LGUI))).toBe(kb(C, MOD.LCTRL | MOD.LGUI));
  });

  it("修飾キーそのものも入れ替える", () => {
    expect(swapCtrlGui(kb(0xe0))).toBe(kb(0xe3));
    expect(swapCtrlGui(kb(0xe7))).toBe(kb(0xe4));
  });

  it("2 回で元に戻る・ほかは変えない", () => {
    for (const v of [kb(C, MOD.LCTRL), kb(V, MOD.RGUI | MOD.RALT), kb(0xe4), kb(V), 0]) {
      expect(swapCtrlGui(swapCtrlGui(v))).toBe(v);
    }
    expect(swapCtrlGui(kb(V, MOD.LALT))).toBe(kb(V, MOD.LALT));
  });
});

describe("osOfKeymap と swapKeymap", () => {
  const win = keymap([
    { behaviorId: 2, param1: kb(0xe0), param2: kb(C, MOD.LCTRL) },
    { behaviorId: 1, param1: kb(V, MOD.LCTRL), param2: 0 },
    { behaviorId: 3, param1: 1, param2: 0 },
  ]);

  it("Ctrl が多ければ Windows、⌘ が多ければ Mac、無ければ null", () => {
    expect(osOfKeymap(win, behaviors)).toBe("win");
    expect(osOfKeymap(keymap([{ behaviorId: 1, param1: kb(V, MOD.LGUI), param2: 0 }]), behaviors)).toBe("mac");
    expect(osOfKeymap(keymap([{ behaviorId: 3, param1: 1, param2: 0 }]), behaviors)).toBeNull();
  });

  it("HID の値の behavior だけを、変わる所だけ入れ替える", () => {
    const changes = swapKeymap(win, behaviors);
    expect(changes.map((c) => c.position)).toEqual([0, 1]);
    expect(changes[0]?.binding.param2).toBe(kb(C, MOD.LGUI));
    expect(changes[1]?.binding.param1).toBe(kb(V, MOD.LGUI));
  });
});
