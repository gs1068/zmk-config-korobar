import { describe, expect, it } from "vitest";

import { clamp, DEFAULTS, isSettingKey, keyOf, KEYS, parseSettings, SPECS } from "./settings";

describe("clamp", () => {
  it("範囲の端に丸める", () => {
    expect(clamp("speed", 10)).toBe(25);
    expect(clamp("speed", 999)).toBe(400);
    expect(clamp("orient", -1)).toBe(0);
    expect(clamp("orient", 5)).toBe(2);
  });
  it("1 刻みに丸める", () => {
    expect(clamp("accel", 49.4)).toBe(49);
    expect(clamp("accel", 49.5)).toBe(50);
  });
  it("kb_ の鍵は同じ名前の範囲", () => {
    expect(clamp("kb_precision", 5)).toBe(10);
    expect(clamp("kb_drag_ms", 5000)).toBe(1000);
    expect(SPECS.kb_speed).toEqual(SPECS.speed);
  });
});

describe("鍵", () => {
  it("keyOf はつなぎ方で kb_ を付ける", () => {
    expect(keyOf("direct", 0, "speed")).toBe("speed");
    expect(keyOf("direct", 1, "speed")).toBe("h2_speed");
    expect(keyOf("direct", 2, "drag_ms")).toBe("h3_drag_ms");
    expect(keyOf("linked", 2, "speed")).toBe("kb_speed");
  });
  it("KEYS は重ならず、ファームの 22 個", () => {
    expect(new Set(KEYS).size).toBe(KEYS.length);
    expect(KEYS).toHaveLength(22);
    expect(KEYS.slice(0, 2)).toEqual(["orient", "led"]);
  });
  it("DEFAULTS は全部の鍵を持ち、範囲の中", () => {
    expect(Object.keys(DEFAULTS)).toHaveLength(KEYS.length);
    for (const k of KEYS) expect(clamp(k, DEFAULTS[k])).toBe(DEFAULTS[k]);
  });
  it("isSettingKey", () => {
    expect(isSettingKey("kb_accel")).toBe(true);
    expect(isSettingKey("kb_orient")).toBe(false);
    expect(isSettingKey("constructor")).toBe(false);
  });
});

describe("parseSettings", () => {
  it("無い鍵は既定・範囲の外は丸める・数でない値は既定", () => {
    const s = parseSettings({ speed: 999, accel: "x", led: Number.NaN, extra: 1 });
    expect(s).toEqual({ ...DEFAULTS, speed: 400 });
  });
  it("オブジェクトでなければ null", () => {
    expect(parseSettings([1, 2])).toBeNull();
    expect(parseSettings(null)).toBeNull();
  });
});
