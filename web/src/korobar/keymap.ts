/*
 * KOROBAR のキーマップ（ボタンの割り当て）。 ZMK Studio の通信（keymap と behaviors）で読み書きする。
 * KOROBAR は Studio のロックを切ってある（boards/shields/korobar/korobar.conf）ので、つないだらすぐ書ける。
 */
import { call_rpc, type RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";
import type { GetBehaviorDetailsResponse } from "@zmkfirmware/zmk-studio-ts-client/behaviors";
import { type BehaviorBinding, type Keymap, SetLayerBindingResponse } from "@zmkfirmware/zmk-studio-ts-client/keymap";

import { describeUsage, encodeUsage, PAGE_KEYBOARD } from "./hid";

export type Behavior = GetBehaviorDetailsResponse;
export type { BehaviorBinding, Keymap };

/* 層の番号（config/korobar.keymap） */
export const LAYER_BASE = 0;
export const LAYER_LINKED = 1;

export interface KeymapBackend {
  load(): Promise<{ keymap: Keymap; behaviors: Behavior[] }>;
  /* 書いて KOROBAR の中に残す */
  setBinding(layerId: number, position: number, binding: BehaviorBinding): Promise<void>;
}

export function deviceKeymap(connection: RpcConnection): KeymapBackend {
  return {
    async load() {
      const km = (await call_rpc(connection, { keymap: { getKeymap: true } })).keymap?.getKeymap;
      if (!km) throw new Error("キーマップを読めなかった");
      const ids =
        (await call_rpc(connection, { behaviors: { listAllBehaviors: true } })).behaviors?.listAllBehaviors
          ?.behaviors ?? [];
      const behaviors: Behavior[] = [];
      for (const behaviorId of ids) {
        const d = (await call_rpc(connection, { behaviors: { getBehaviorDetails: { behaviorId } } })).behaviors
          ?.getBehaviorDetails;
        if (d) behaviors.push(d);
      }
      return { keymap: km, behaviors };
    },
    async setBinding(layerId, keyPosition, binding) {
      const r = (await call_rpc(connection, { keymap: { setLayerBinding: { layerId, keyPosition, binding } } })).keymap
        ?.setLayerBinding;
      if (r !== SetLayerBindingResponse.SET_LAYER_BINDING_RESP_OK && r !== undefined)
        throw new Error(`割り当てを書けなかった（${r}）`);
      const s = (await call_rpc(connection, { keymap: { saveChanges: true } })).keymap?.saveChanges;
      if (s?.err !== undefined) throw new Error(`KOROBAR に残せなかった（${s.err}）`);
    },
  };
}

/* ---- 呼び名 ---- */

/* ZMK の behavior の名前（display name）を日本語に */
const BEHAVIOR_NAMES: Record<string, string> = {
  "Key Press": "キー",
  "Mouse Key Press": "マウスのボタン",
  Transparent: "下の層と同じ",
  None: "何もしない",
  "Toggle Layer": "層の切り替え",
  "Momentary Layer": "押している間だけ層",
  "To Layer": "層へ移る",
  "Sticky Layer": "次の 1 回だけ層",
  "Sticky Key": "次の 1 回だけ修飾",
  "Key Toggle": "キーを押したままに",
  "Layer-Tap": "長押しで層・短く押すとキー",
  "Mod-Tap": "長押しで修飾・短く押すとキー",
  "Caps Word": "単語だけ大文字",
  "Key Repeat": "直前のキーをもう一度",
  "Grave/Escape": "Esc / `",
  Bluetooth: "Bluetooth",
  "Output Selection": "出力先（USB / Bluetooth）",
  Reset: "再起動",
  Bootloader: "書き込みモード",
  "Soft Off": "電源を切る",
  "Studio Unlock": "Studio のロック解除",
  "Mouse Move": "カーソルを動かす",
  "Mouse Scroll": "スクロール",
  drag_lock: "左クリック",
  push_to_talk: "コピー・長押しで話す",
  kbr_ori: "置き方を変える",
  kbr_orient: "置き方を変える",
  kbr_link: "キーボードとのつながり",
  kbr_set: "設定を少し変える",
  kbr_off: "電源を切る",
  zoom_in: "ズームイン",
  zoom_out: "ズームアウト",
};

export function behaviorName(b: Behavior | undefined): string {
  if (!b) return "不明";
  return BEHAVIOR_NAMES[b.displayName] ?? b.displayName;
}

/* よく使う順（選ぶ欄の上に出す） */
const COMMON = ["Key Press", "Mouse Key Press", "Toggle Layer", "Momentary Layer", "Transparent", "None"];
export function sortBehaviors(list: Behavior[]): Behavior[] {
  const rank = (b: Behavior) => {
    const i = COMMON.indexOf(b.displayName);
    return i < 0 ? COMMON.length : i;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || behaviorName(a).localeCompare(behaviorName(b), "ja"));
}

const MOUSE: Record<number, string> = { 1: "左クリック", 2: "右クリック", 4: "中クリック", 8: "戻る", 16: "進む" };

/* 割り当てを短い言葉にする（3D の札と欄の見出し） */
export function describeBinding(b: BehaviorBinding, behaviors: Behavior[], keymap: Keymap | null): string {
  const beh = behaviors.find((x) => x.id === b.behaviorId);
  const nameOf = (id: number) => keymap?.layers.find((l) => l.id === id)?.name ?? "";
  const layerName = (id: number) => nameOf(id) || `層 ${id}`;
  switch (beh?.displayName) {
    case "Key Press":
      return describeUsage(b.param1);
    case "Mouse Key Press":
      return MOUSE[b.param1] ?? `マウス ${b.param1}`;
    case "Toggle Layer":
      return layerName(b.param1);
    case "Momentary Layer":
      return `${layerName(b.param1)}（押している間）`;
    case "To Layer":
      return `${layerName(b.param1)}へ`;
    default: {
      const desc = beh?.metadata.flatMap((m) => m.param1).find((d) => d.constant === b.param1);
      const name = behaviorName(beh);
      return desc && beh && beh.metadata.length > 1 ? `${name}: ${desc.name}` : name;
    }
  }
}

/* ---- 見本（機器が無いとき）。 出荷時のキーマップ（config/korobar.keymap）を真似る ---- */

const nil = [{ name: "", nil: {} }];
const DEMO_BEHAVIORS: Behavior[] = [
  {
    id: 1,
    displayName: "Key Press",
    metadata: [{ param1: [{ name: "Key", hidUsage: { keyboardMax: 0xff, consumerMax: 0xfff } }], param2: nil }],
  },
  {
    id: 2,
    displayName: "Mouse Key Press",
    metadata: [{ param1: Object.entries(MOUSE).map(([v, name]) => ({ name, constant: Number(v) })), param2: nil }],
  },
  { id: 3, displayName: "Transparent", metadata: [{ param1: nil, param2: nil }] },
  { id: 4, displayName: "None", metadata: [{ param1: nil, param2: nil }] },
  { id: 5, displayName: "Toggle Layer", metadata: [{ param1: [{ name: "Layer", layerId: {} }], param2: nil }] },
  { id: 6, displayName: "Momentary Layer", metadata: [{ param1: [{ name: "Layer", layerId: {} }], param2: nil }] },
  { id: 7, displayName: "drag_lock", metadata: [{ param1: nil, param2: nil }] },
  {
    id: 8,
    displayName: "push_to_talk",
    metadata: [
      {
        param1: [{ name: "Hold", hidUsage: { keyboardMax: 0xff, consumerMax: 0 } }],
        param2: [{ name: "Tap", hidUsage: { keyboardMax: 0xff, consumerMax: 0 } }],
      },
    ],
  },
  {
    id: 9,
    displayName: "Bluetooth",
    metadata: [
      { param1: [{ name: "接続先を選ぶ", constant: 3 }], param2: [{ name: "番号", range: { min: 0, max: 2 } }] },
      { param1: [{ name: "接続先を消す", constant: 0 }], param2: nil },
    ],
  },
  {
    id: 10,
    displayName: "kbr_orient",
    metadata: [
      {
        param1: [
          { name: "次の置き方", constant: 3 },
          { name: "横置き・右手", constant: 0 },
          { name: "横置き・左手", constant: 1 },
          { name: "縦置き", constant: 2 },
        ],
        param2: nil,
      },
    ],
  },
  {
    id: 11,
    displayName: "Mouse Scroll",
    metadata: [{ param1: [{ name: "量", range: { min: 0, max: 0xffffffff } }], param2: nil }],
  },
  { id: 12, displayName: "zoom_in", metadata: [{ param1: nil, param2: nil }] },
  { id: 13, displayName: "zoom_out", metadata: [{ param1: nil, param2: nil }] },
];

const kp = (id: number, mods = 0) => ({
  behaviorId: 1,
  param1: encodeUsage({ page: PAGE_KEYBOARD, id, mods }),
  param2: 0,
});
const T = { behaviorId: 3, param1: 0, param2: 0 };
const trans8 = () => Array.from({ length: 8 }, () => ({ ...T }));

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
          { behaviorId: 2, param1: 2, param2: 0 },
          { behaviorId: 5, param1: 6, param2: 0 },
          { behaviorId: 5, param1: 7, param2: 0 },
          { behaviorId: 8, param1: encodeUsage({ page: PAGE_KEYBOARD, id: 109, mods: 0 }), param2: kp(6, 1).param1 },
          kp(25, 1),
          { behaviorId: 2, param1: 16, param2: 0 },
          { behaviorId: 2, param1: 8, param2: 0 },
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

export function demoKeymapBackend(): KeymapBackend {
  const STORE = "korobar-demo-keymap";
  const read = (): Keymap => {
    try {
      const s = localStorage.getItem(STORE);
      return s ? (JSON.parse(s) as Keymap) : demoKeymap();
    } catch {
      return demoKeymap();
    }
  };
  return {
    load() {
      return Promise.resolve({ keymap: read(), behaviors: DEMO_BEHAVIORS });
    },
    async setBinding(layerId, position, binding) {
      const km = read();
      const layer = km.layers.find((l) => l.id === layerId);
      if (layer) layer.bindings[position] = binding;
      localStorage.setItem(STORE, JSON.stringify(km));
      await new Promise((r) => setTimeout(r, 120));
    },
  };
}
