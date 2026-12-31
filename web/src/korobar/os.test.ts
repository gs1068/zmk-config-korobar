import { describe, expect, it } from "vitest";

import { encodeUsage, MOD, PAGE_KEYBOARD } from "./hid";
import type { Behavior, Keymap } from "./keymap";
import { convertKeymap, convertKnob, osOfKeymap, swapCtrlGui } from "./os";

const kb = (id: number, mods = 0) => encodeUsage({ page: PAGE_KEYBOARD, id, mods });
const KEY = { C: 0x06, V: 0x19, Y: 0x1c, Z: 0x1d, S: 0x16, D4: 0x21, F: 0x09 };
const { LCTRL, LSHIFT, LGUI, RGUI, RCTRL, LALT } = MOD;

const nil = [{ name: "", nil: {} }];
const behaviors: Behavior[] = ["Key Press", "push_to_talk", "Mouse Key Press", "Mouse Scroll"].map(
  (displayName, i) => ({ id: i + 1, displayName, metadata: [{ param1: nil, param2: nil }] }),
);
const KP = 1;

interface Row {
  behaviorId: number;
  param1: number;
  param2: number;
}
const keymap = (bindings: Row[]): Keymap => ({
  availableLayers: 0,
  maxLayerNameLength: 20,
  layers: [{ id: 0, name: "基本", bindings }],
});
const key = (param1: number): Row => ({ behaviorId: KP, param1, param2: 0 });

describe("swapCtrlGui", () => {
  it("一緒に押す Ctrl と ⌘ を入れ替える（左右とも・両方あれば変わらない）", () => {
    expect(swapCtrlGui(kb(KEY.C, LCTRL))).toBe(kb(KEY.C, LGUI));
    expect(swapCtrlGui(kb(KEY.C, RGUI))).toBe(kb(KEY.C, RCTRL));
    expect(swapCtrlGui(kb(KEY.C, LCTRL | LSHIFT))).toBe(kb(KEY.C, LGUI | LSHIFT));
    expect(swapCtrlGui(kb(KEY.C, LCTRL | LGUI))).toBe(kb(KEY.C, LCTRL | LGUI));
  });

  it("修飾キーそのものも入れ替え、2 回で元に戻る", () => {
    expect(swapCtrlGui(kb(0xe0))).toBe(kb(0xe3));
    for (const v of [kb(KEY.C, LCTRL), kb(KEY.V, RGUI | LALT), kb(0xe4), kb(KEY.V), 0]) {
      expect(swapCtrlGui(swapCtrlGui(v))).toBe(v);
    }
  });
});

describe("convertKeymap", () => {
  const conv = (rows: Row[], os: "mac" | "win") => {
    const out = convertKeymap(keymap(rows), behaviors, os);
    return rows.map((r, i) => out.find((c) => c.position === i)?.binding.param1 ?? r.param1);
  };

  it("一覧にある組み合わせは、同じ名前の札の組み合わせにする", () => {
    /* やり直す: Ctrl+Y ↔ ⌘⇧Z。 範囲を撮る: Win+Shift+S ↔ ⌘⇧4 */
    expect(conv([key(kb(KEY.Y, LCTRL)), key(kb(KEY.S, LGUI | LSHIFT))], "mac")).toEqual([
      kb(KEY.Z, LGUI | LSHIFT),
      kb(KEY.D4, LGUI | LSHIFT),
    ]);
    expect(conv([key(kb(KEY.Z, LGUI | LSHIFT)), key(kb(KEY.D4, LGUI | LSHIFT))], "win")).toEqual([
      kb(KEY.Y, LCTRL),
      kb(KEY.S, LGUI | LSHIFT),
    ]);
  });

  it("一覧に無いものは Ctrl と ⌘ を入れ替え、もう合っているものは変えない", () => {
    expect(conv([key(kb(KEY.F, LCTRL | LSHIFT)), key(kb(KEY.C, LGUI)), key(kb(KEY.V))], "mac")).toEqual([
      kb(KEY.F, LGUI | LSHIFT),
      kb(KEY.C, LGUI),
      kb(KEY.V),
    ]);
  });

  it("Windows → Mac → Windows で元に戻る（押して話すの 2 つ目の引数も）", () => {
    const rows: Row[] = [
      { behaviorId: 2, param1: kb(0xe0), param2: kb(KEY.C, LCTRL) },
      key(kb(KEY.Y, LCTRL)),
      key(kb(KEY.V, LCTRL)),
      { behaviorId: 3, param1: 1, param2: 0 },
    ];
    const mac = convertKeymap(keymap(rows), behaviors, "mac");
    const macRows = rows.map((r, i) => mac.find((c) => c.position === i)?.binding ?? r);
    expect(macRows[0]).toEqual({ behaviorId: 2, param1: kb(0xe3), param2: kb(KEY.C, LGUI) });
    const back = convertKeymap(keymap(macRows), behaviors, "win");
    expect(macRows.map((r, i) => back.find((c) => c.position === i)?.binding ?? r)).toEqual(rows);
  });
});

describe("osOfKeymap", () => {
  it("一覧の組み合わせ、無ければ Ctrl と ⌘ の多い方。 どちらも無ければ null", () => {
    expect(osOfKeymap(keymap([key(kb(KEY.V, LCTRL))]), behaviors)).toBe("win");
    expect(osOfKeymap(keymap([key(kb(KEY.V, LGUI))]), behaviors)).toBe("mac");
    /* Win+Shift+S は ⌘ を含むが Windows の範囲を撮る */
    expect(osOfKeymap(keymap([key(kb(KEY.S, LGUI | LSHIFT))]), behaviors)).toBe("win");
    expect(osOfKeymap(keymap([{ behaviorId: 3, param1: 1, param2: 0 }]), behaviors)).toBeNull();
  });
});

describe("convertKnob", () => {
  it("つまみの元に戻す・やり直すも OS の組にし、関わりの無い割り当ては null", () => {
    const undoWin = { cw: key(kb(KEY.Y, LCTRL)), ccw: key(kb(KEY.Z, LCTRL)) };
    expect(convertKnob(undoWin, keymap([]), behaviors, "mac")).toEqual({
      cw: key(kb(KEY.Z, LGUI | LSHIFT)),
      ccw: key(kb(KEY.Z, LGUI)),
    });
    const scroll = { cw: { behaviorId: 4, param1: 1, param2: 0 }, ccw: { behaviorId: 4, param1: 2, param2: 0 } };
    expect(convertKnob(scroll, keymap([]), behaviors, "mac")).toBeNull();
  });
});
