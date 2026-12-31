import { describe, expect, it } from "vitest";

import { sameBinding } from "./actions";
import { encodeUsage, MOD, PAGE_KEYBOARD } from "./hid";
import { type Behavior, describeBinding, isTransparent, type Keymap, layerById, withBinding } from "./keymap";

const nil = [{ name: "", nil: {} }];
const BEHAVIORS: Behavior[] = [
  { id: 1, displayName: "Key Press", metadata: [{ param1: [{ name: "Key" }], param2: nil }] },
  { id: 2, displayName: "Mouse Key Press", metadata: [{ param1: nil, param2: nil }] },
  { id: 3, displayName: "Transparent", metadata: [{ param1: nil, param2: nil }] },
  { id: 5, displayName: "Toggle Layer", metadata: [{ param1: nil, param2: nil }] },
  { id: 6, displayName: "Momentary Layer", metadata: [{ param1: nil, param2: nil }] },
  {
    id: 9,
    displayName: "Bluetooth",
    metadata: [
      { param1: [{ name: "接続先を選ぶ", constant: 3 }], param2: nil },
      { param1: [{ name: "接続先を消す", constant: 0 }], param2: nil },
    ],
  },
  { id: 10, displayName: "kbr_off", metadata: [{ param1: nil, param2: nil }] },
];
const KEYMAP: Keymap = {
  availableLayers: 0,
  maxLayerNameLength: 20,
  layers: [
    { id: 0, name: "基本", bindings: [{ behaviorId: 3, param1: 0, param2: 0 }] },
    { id: 7, name: "", bindings: [] },
  ],
};
const b = (behaviorId: number, param1 = 0) => ({ behaviorId, param1, param2: 0 });

describe("describeBinding", () => {
  it("キー・マウス・層", () => {
    const ctrlZ = encodeUsage({ page: PAGE_KEYBOARD, id: 0x1d, mods: MOD.LCTRL });
    expect(describeBinding(b(1, ctrlZ), BEHAVIORS, KEYMAP)).toBe("元に戻す");
    expect(describeBinding(b(2, 16), BEHAVIORS, KEYMAP)).toBe("進む");
    expect(describeBinding(b(2, 32), BEHAVIORS, KEYMAP)).toBe("マウス 32");
    expect(describeBinding(b(5, 0), BEHAVIORS, KEYMAP)).toBe("基本");
    expect(describeBinding(b(6, 7), BEHAVIORS, KEYMAP)).toBe("層 7（押している間）");
  });
  it("定数の引数は、組が複数あるときだけ添える", () => {
    expect(describeBinding(b(9, 0), BEHAVIORS, KEYMAP)).toBe("Bluetooth: 接続先を消す");
    expect(describeBinding(b(10), BEHAVIORS, KEYMAP)).toBe("電源を切る");
    expect(describeBinding(b(99), BEHAVIORS, KEYMAP)).toBe("不明");
  });
});

describe("層と割り当て", () => {
  it("layerById は id で探し、無ければ並びの番号", () => {
    expect(layerById(KEYMAP, 7)?.id).toBe(7);
    expect(layerById(KEYMAP, 1)?.id).toBe(7);
    expect(layerById(KEYMAP, 5)).toBeUndefined();
    expect(layerById(null, 0)).toBeUndefined();
  });
  it("withBinding は元を変えずに 1 つだけ替える", () => {
    const next = withBinding(KEYMAP, 0, 0, b(1, 4));
    expect(next.layers[0]?.bindings[0]).toEqual(b(1, 4));
    expect(KEYMAP.layers[0]?.bindings[0]).toEqual(b(3));
  });
  it("isTransparent", () => {
    expect(isTransparent(b(3), BEHAVIORS)).toBe(true);
    expect(isTransparent(b(1), BEHAVIORS)).toBe(false);
  });
  it("sameBinding は無い割り当てと同じにならない", () => {
    expect(sameBinding(undefined, b(1))).toBe(false);
    expect(sameBinding(b(1, 4), b(1, 4))).toBe(true);
    expect(sameBinding(b(1, 4), b(1, 5))).toBe(false);
  });
});
