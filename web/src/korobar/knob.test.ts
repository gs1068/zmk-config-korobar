import { describe, expect, it } from "vitest";

import type { Ctx } from "./actions";
import { encodeUsage, MOD, PAGE_KEYBOARD } from "./hid";
import type { Behavior } from "./keymap";
import { isScroll, KNOB_DEFAULT, knobPresets, presetOf, sameKnob } from "./knob";

const nil = [{ name: "", nil: {} }];
const behavior = (id: number, displayName: string): Behavior => ({
  id,
  displayName,
  metadata: [{ param1: nil, param2: nil }],
});
const ctx = (names: string[], os: Ctx["os"] = "win"): Ctx => ({
  behaviors: names.map((n, i) => behavior(i + 1, n)),
  keymap: { availableLayers: 0, maxLayerNameLength: 0, layers: [] },
  os,
});
const ALL = ["Key Press", "Mouse Scroll", "zoom_in", "zoom_out"];
const labels = (c: Ctx) => knobPresets(c).map((p) => p.label);

describe("knobPresets", () => {
  it("全部あるとき", () => {
    expect(labels(ctx(ALL))).toEqual([
      "スクロール",
      "横スクロール",
      "音量",
      "画面の明るさ",
      "ズーム",
      "タブを切り替え",
      "元に戻す・やり直す",
    ]);
  });
  it("Mouse Scroll が無ければ、スクロールは書いていない値（ファームの値）で横スクロールは出さない", () => {
    const p = knobPresets(ctx(["Key Press", "zoom_in", "zoom_out"]));
    expect(p[0]?.value).toEqual(KNOB_DEFAULT);
    expect(p.map((x) => x.label)).not.toContain("横スクロール");
  });
  it("ズームは zoom_in だけでは出さない", () => {
    expect(labels(ctx(["Key Press", "Mouse Scroll", "zoom_in"]))).not.toContain("ズーム");
  });
  it("Key Press が無ければキーの組を出さない", () => {
    expect(labels(ctx(["Mouse Scroll"]))).toEqual(["スクロール", "横スクロール"]);
  });
  it("Mac と Windows で元に戻す・やり直すのキーが違う", () => {
    const undo = (os: Ctx["os"]) => knobPresets(ctx(ALL, os)).find((p) => p.label === "元に戻す・やり直す");
    const kb = (id: number, mods: number) => encodeUsage({ page: PAGE_KEYBOARD, id, mods });
    expect(undo("mac")?.value.cw.param1).toBe(kb(0x1d, MOD.LGUI | MOD.LSHIFT));
    expect(undo("mac")?.value.ccw.param1).toBe(kb(0x1d, MOD.LGUI));
    expect(undo("win")?.value.cw.param1).toBe(kb(0x1c, MOD.LCTRL));
    expect(undo("win")?.value.ccw.param1).toBe(kb(0x1d, MOD.LCTRL));
    expect(undo("mac")?.sub).toBe("右へ ⌘⇧Z・左へ ⌘Z");
  });
  it("出荷時のスクロールは isScroll", () => {
    const scroll = knobPresets(ctx(ALL))[0];
    expect(scroll && isScroll(scroll.value)).toBe(true);
    expect(isScroll(KNOB_DEFAULT)).toBe(false);
  });
});

describe("presetOf", () => {
  const presets = knobPresets(ctx(ALL));
  it("同じ割り当ての組", () => {
    const volume = presets.find((p) => p.label === "音量");
    expect(volume && presetOf(presets, { ...volume.value })).toBe(volume);
  });
  it("書いていなければ出荷時の組・知らない割り当ては無し", () => {
    expect(presetOf(presets, KNOB_DEFAULT)).toBe(presets[0]);
    const odd = { cw: { behaviorId: 1, param1: 1, param2: 0 }, ccw: { behaviorId: 1, param1: 2, param2: 0 } };
    expect(presetOf(presets, odd)).toBeUndefined();
  });
  it("sameKnob", () => {
    expect(sameKnob(KNOB_DEFAULT, { cw: { ...KNOB_DEFAULT.cw }, ccw: { ...KNOB_DEFAULT.ccw } })).toBe(true);
  });
});
