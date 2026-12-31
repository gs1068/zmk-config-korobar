import { describe, expect, it } from "vitest";

import { decodeUsage, describeUsage, encodeUsage, MOD, PAGE_CONSUMER, PAGE_KEYBOARD, usageFromEvent } from "./hid";

const event = (code: string, mods: Partial<Record<"ctrlKey" | "shiftKey" | "altKey" | "metaKey", boolean>> = {}) => ({
  code,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
});

describe("encodeUsage と decodeUsage", () => {
  it.each([
    { page: PAGE_KEYBOARD, id: 0x04, mods: 0 },
    { page: PAGE_KEYBOARD, id: 0x1d, mods: MOD.LCTRL | MOD.LSHIFT },
    { page: PAGE_CONSUMER, id: 0xe9, mods: 0 },
    { page: PAGE_KEYBOARD, id: 0xe7, mods: MOD.RGUI },
    { page: PAGE_KEYBOARD, id: 0xffff, mods: 0xff },
  ])("行って戻ると同じ %o", (u) => {
    const v = encodeUsage(u);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(decodeUsage(v)).toEqual(u);
  });

  it("ZMK の並び（修飾・ページ・使用番号）", () => {
    expect(encodeUsage({ page: PAGE_KEYBOARD, id: 0x1d, mods: 0x03 })).toBe(0x03070000 | 0x1d);
    expect(encodeUsage({ page: PAGE_CONSUMER, id: 0xe9, mods: 0 })).toBe(0x000c00e9);
  });
});

describe("describeUsage", () => {
  const kb = (id: number, mods = 0) => encodeUsage({ page: PAGE_KEYBOARD, id, mods });
  it("よく使う組み合わせは呼び名（Ctrl でも ⌘ でも）", () => {
    expect(describeUsage(kb(0x06, MOD.LCTRL))).toBe("コピー");
    expect(describeUsage(kb(0x06, MOD.LGUI))).toBe("コピー");
    expect(describeUsage(kb(0x19, MOD.LCTRL))).toBe("貼り付け");
  });
  it("ほかは修飾＋キーの名前", () => {
    expect(describeUsage(kb(0x04))).toBe("A");
    expect(describeUsage(kb(0x1d, MOD.LCTRL | MOD.LSHIFT))).toBe("Ctrl+Shift+Z");
    expect(describeUsage(kb(0x2b, MOD.RALT))).toBe("Alt+Tab");
  });
  it("コンシューマのキーと、表に無いキー", () => {
    expect(describeUsage(encodeUsage({ page: PAGE_CONSUMER, id: 0xe9, mods: 0 }))).toBe("音量 +");
    expect(describeUsage(kb(0x6d))).toBe("F18");
    expect(describeUsage(kb(0x99))).toBe("0x99");
  });
});

describe("usageFromEvent", () => {
  it("押したキーに修飾を付ける", () => {
    expect(usageFromEvent(event("KeyZ", { ctrlKey: true, shiftKey: true }))).toBe(
      encodeUsage({ page: PAGE_KEYBOARD, id: 0x1d, mods: MOD.LCTRL | MOD.LSHIFT }),
    );
    expect(usageFromEvent(event("KeyA", { metaKey: true, altKey: true }))).toBe(
      encodeUsage({ page: PAGE_KEYBOARD, id: 0x04, mods: MOD.LGUI | MOD.LALT }),
    );
  });
  it("修飾キーそのものは修飾を付けない", () => {
    expect(usageFromEvent(event("ShiftLeft", { shiftKey: true }))).toBe(
      encodeUsage({ page: PAGE_KEYBOARD, id: 0xe1, mods: 0 }),
    );
    expect(usageFromEvent(event("MetaRight", { metaKey: true }))).toBe(
      encodeUsage({ page: PAGE_KEYBOARD, id: 0xe7, mods: 0 }),
    );
  });
  it("表に無いキーは null", () => {
    expect(usageFromEvent(event("Fn"))).toBeNull();
  });
});
