/*
 * 見本（機器が無いとき）のキーマップ。 出荷時のキーマップ（config/korobar.keymap）を真似る。 値はこのブラウザに残す。
 */
import { DEMO_KEYS, fakeLatency, isRecord, localStore } from "./demoStore";
import { encodeUsage, MOD, PAGE_KEYBOARD } from "./hid";
import {
  BEHAVIOR,
  type Behavior,
  type BehaviorBinding,
  BT,
  isBinding,
  type Keymap,
  type KeymapBackend,
  type Layer,
  MOUSE_BUTTON,
  MOUSE_LABELS,
  withBinding,
} from "./keymap";
import { ORIENT } from "./settings";

const nil = [{ name: "", nil: {} }];
/* kbr_orient の「次の置き方」 */
const ORIENT_NEXT = 3;
/* HID のキーボードの使用番号 */
const USAGE = { C: 0x06, V: 0x19, F18: 0x6d } as const;

const DEMO_BEHAVIORS: Behavior[] = [
  {
    id: 1,
    displayName: BEHAVIOR.KEY_PRESS,
    metadata: [{ param1: [{ name: "Key", hidUsage: { keyboardMax: 0xff, consumerMax: 0xfff } }], param2: nil }],
  },
  {
    id: 2,
    displayName: BEHAVIOR.MOUSE_KEY_PRESS,
    metadata: [
      { param1: Object.entries(MOUSE_LABELS).map(([v, name]) => ({ name, constant: Number(v) })), param2: nil },
    ],
  },
  { id: 3, displayName: BEHAVIOR.TRANSPARENT, metadata: [{ param1: nil, param2: nil }] },
  { id: 4, displayName: BEHAVIOR.NONE, metadata: [{ param1: nil, param2: nil }] },
  { id: 5, displayName: BEHAVIOR.TOGGLE_LAYER, metadata: [{ param1: [{ name: "Layer", layerId: {} }], param2: nil }] },
  {
    id: 6,
    displayName: BEHAVIOR.MOMENTARY_LAYER,
    metadata: [{ param1: [{ name: "Layer", layerId: {} }], param2: nil }],
  },
  { id: 7, displayName: BEHAVIOR.DRAG_LOCK, metadata: [{ param1: nil, param2: nil }] },
  {
    id: 8,
    displayName: BEHAVIOR.PUSH_TO_TALK,
    metadata: [
      {
        param1: [{ name: "Hold", hidUsage: { keyboardMax: 0xff, consumerMax: 0 } }],
        param2: [{ name: "Tap", hidUsage: { keyboardMax: 0xff, consumerMax: 0 } }],
      },
    ],
  },
  {
    id: 9,
    displayName: BEHAVIOR.BLUETOOTH,
    metadata: [
      {
        param1: [{ name: "接続先を選ぶ", constant: BT.SELECT }],
        param2: [{ name: "番号", range: { min: 0, max: 2 } }],
      },
      { param1: [{ name: "接続先を消す", constant: BT.CLEAR }], param2: nil },
    ],
  },
  {
    id: 10,
    displayName: BEHAVIOR.KBR_ORIENT,
    metadata: [
      {
        param1: [
          { name: "次の置き方", constant: ORIENT_NEXT },
          { name: "横置き・右手", constant: ORIENT.RIGHT },
          { name: "横置き・左手", constant: ORIENT.LEFT },
          { name: "縦置き", constant: ORIENT.VERTICAL },
        ],
        param2: nil,
      },
    ],
  },
  {
    id: 11,
    displayName: BEHAVIOR.MOUSE_SCROLL,
    metadata: [{ param1: [{ name: "量", range: { min: 0, max: 0xffffffff } }], param2: nil }],
  },
  { id: 12, displayName: BEHAVIOR.ZOOM_IN, metadata: [{ param1: nil, param2: nil }] },
  { id: 13, displayName: BEHAVIOR.ZOOM_OUT, metadata: [{ param1: nil, param2: nil }] },
];

const usage = (id: number, mods = 0) => encodeUsage({ page: PAGE_KEYBOARD, id, mods });
const kp = (id: number, mods = 0): BehaviorBinding => ({ behaviorId: 1, param1: usage(id, mods), param2: 0 });
const mkp = (button: number): BehaviorBinding => ({ behaviorId: 2, param1: button, param2: 0 });
const tog = (layer: number): BehaviorBinding => ({ behaviorId: 5, param1: layer, param2: 0 });
const trans8 = () => Array.from({ length: 8 }, (): BehaviorBinding => ({ behaviorId: 3, param1: 0, param2: 0 }));

function demoKeymap(): Keymap {
  return {
    availableLayers: 0,
    maxLayerNameLength: 20,
    layers: [
      {
        id: 0,
        name: "基本",
        bindings: [
          { behaviorId: 7, param1: 0, param2: 0 },
          mkp(MOUSE_BUTTON.RIGHT),
          tog(6),
          tog(7),
          { behaviorId: 8, param1: usage(USAGE.F18), param2: usage(USAGE.C, MOD.LCTRL) },
          kp(USAGE.V, MOD.LCTRL),
          mkp(MOUSE_BUTTON.FORWARD),
          mkp(MOUSE_BUTTON.BACK),
        ],
      },
      { id: 1, name: "KB接続時", bindings: trans8() },
      ...[1, 2, 3, 4].map((n) => ({ id: n + 1, name: `KB${n}`, bindings: trans8() })),
      { id: 6, name: "玉スクロール", bindings: trans8() },
      { id: 7, name: "精密", bindings: trans8() },
      { id: 8, name: "設定", bindings: trans8() },
    ],
  };
}

function isLayer(x: unknown): x is Layer {
  return (
    isRecord(x) &&
    typeof x.id === "number" &&
    typeof x.name === "string" &&
    Array.isArray(x.bindings) &&
    x.bindings.every(isBinding)
  );
}

/* 残したキーマップを読む。 形が違えば読まない */
function parseKeymap(raw: unknown): Keymap | null {
  if (!isRecord(raw) || !Array.isArray(raw.layers) || !raw.layers.every(isLayer)) return null;
  return { ...demoKeymap(), layers: raw.layers };
}

export function demoKeymapBackend(): KeymapBackend {
  const store = localStore(DEMO_KEYS.keymap, parseKeymap, demoKeymap);
  return {
    load() {
      return Promise.resolve({ keymap: store.load(), behaviors: DEMO_BEHAVIORS });
    },
    async setBinding(layerId, position, binding) {
      store.save(withBinding(store.load(), layerId, position, binding));
      await fakeLatency();
    },
  };
}
