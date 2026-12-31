/*
 * KOROBAR のキーマップ（ボタンの割り当て）。 ZMK Studio の通信（keymap と behaviors）で読み書きする。
 * KOROBAR は Studio のロックを切ってある（boards/shields/korobar/korobar.conf）ので、つないだらすぐ書ける。
 */
import { call_rpc, type RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";
import type { GetBehaviorDetailsResponse } from "@zmkfirmware/zmk-studio-ts-client/behaviors";
import { type BehaviorBinding, type Keymap, SetLayerBindingResponse } from "@zmkfirmware/zmk-studio-ts-client/keymap";

import { describeUsage } from "./hid";

export type Behavior = GetBehaviorDetailsResponse;
export type Layer = Keymap["layers"][number];
export type { BehaviorBinding, Keymap };

/* 層の番号（config/korobar.keymap） */
export const LAYER_BASE = 0;
export const LAYER_LINKED = 1;

/* ZMK の behavior の名前（display name）。 behavior の番号はファームごとに違うので、名前で探す */
export const BEHAVIOR = {
  KEY_PRESS: "Key Press",
  MOUSE_KEY_PRESS: "Mouse Key Press",
  MOUSE_SCROLL: "Mouse Scroll",
  TRANSPARENT: "Transparent",
  NONE: "None",
  TOGGLE_LAYER: "Toggle Layer",
  MOMENTARY_LAYER: "Momentary Layer",
  TO_LAYER: "To Layer",
  STICKY_LAYER: "Sticky Layer",
  BLUETOOTH: "Bluetooth",
  OUTPUT_SELECTION: "Output Selection",
  SOFT_OFF: "Soft Off",
  /* KOROBAR のファームの behavior */
  DRAG_LOCK: "drag_lock",
  PUSH_TO_TALK: "push_to_talk",
  KBR_ORI: "kbr_ori",
  KBR_ORIENT: "kbr_orient",
  KBR_LINK: "kbr_link",
  KBR_SET: "kbr_set",
  KBR_OFF: "kbr_off",
  ZOOM_IN: "zoom_in",
  ZOOM_OUT: "zoom_out",
} as const;

/* 名前のどれかに当たる behavior（一覧で先に出てくるもの） */
export function findBehavior(behaviors: readonly Behavior[], ...names: string[]): Behavior | undefined {
  return behaviors.find((b) => names.includes(b.displayName));
}

export function behaviorById(behaviors: readonly Behavior[], id: number): Behavior | undefined {
  return behaviors.find((b) => b.id === id);
}

/* 「下の層と同じ」か */
export function isTransparent(binding: BehaviorBinding, behaviors: readonly Behavior[]): boolean {
  return behaviorById(behaviors, binding.behaviorId)?.displayName === BEHAVIOR.TRANSPARENT;
}

/*
 * 層を id で探す。 id で見つからなければ、id を並びの番号として読む
 * （LAYER_BASE・LAYER_LINKED は config/korobar.keymap の並びの番号で、ファームの層の id と同じとは限らない）。
 */
export function layerById(keymap: Keymap | null, id: number): Layer | undefined {
  if (!keymap) return undefined;
  return keymap.layers.find((l) => l.id === id) ?? keymap.layers[id];
}

/* 1 つの割り当てを替えたキーマップ（元は変えない） */
export function withBinding(keymap: Keymap, layerId: number, position: number, binding: BehaviorBinding): Keymap {
  return {
    ...keymap,
    layers: keymap.layers.map((l) =>
      l.id === layerId ? { ...l, bindings: l.bindings.map((b, i) => (i === position ? binding : b)) } : l,
    ),
  };
}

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
      if (r === undefined) throw new Error("割り当てを書けなかった（返事が無い）");
      if (r !== SetLayerBindingResponse.SET_LAYER_BINDING_RESP_OK) throw new Error(`割り当てを書けなかった（${r}）`);
      const s = (await call_rpc(connection, { keymap: { saveChanges: true } })).keymap?.saveChanges;
      if (s === undefined) throw new Error("KOROBAR に残せなかった（返事が無い）");
      if (s.err !== undefined) throw new Error(`KOROBAR に残せなかった（${s.err}）`);
    },
  };
}

/* ---- 呼び名 ---- */

/* ZMK の behavior の名前（display name）を日本語に */
const BEHAVIOR_NAMES: Readonly<Record<string, string>> = {
  [BEHAVIOR.KEY_PRESS]: "キー",
  [BEHAVIOR.MOUSE_KEY_PRESS]: "マウスのボタン",
  [BEHAVIOR.TRANSPARENT]: "下の層と同じ",
  [BEHAVIOR.NONE]: "何もしない",
  [BEHAVIOR.TOGGLE_LAYER]: "層の切り替え",
  [BEHAVIOR.MOMENTARY_LAYER]: "押している間だけ層",
  [BEHAVIOR.TO_LAYER]: "層へ移る",
  [BEHAVIOR.STICKY_LAYER]: "次の 1 回だけ層",
  "Sticky Key": "次の 1 回だけ修飾",
  "Key Toggle": "キーを押したままに",
  "Layer-Tap": "長押しで層・短く押すとキー",
  "Mod-Tap": "長押しで修飾・短く押すとキー",
  "Caps Word": "単語だけ大文字",
  "Key Repeat": "直前のキーをもう一度",
  "Grave/Escape": "Esc / `",
  [BEHAVIOR.BLUETOOTH]: "Bluetooth",
  [BEHAVIOR.OUTPUT_SELECTION]: "出力先（USB / Bluetooth）",
  Reset: "再起動",
  Bootloader: "書き込みモード",
  [BEHAVIOR.SOFT_OFF]: "電源を切る",
  "Studio Unlock": "Studio のロック解除",
  "Mouse Move": "カーソルを動かす",
  [BEHAVIOR.MOUSE_SCROLL]: "スクロール",
  [BEHAVIOR.DRAG_LOCK]: "左クリック",
  [BEHAVIOR.PUSH_TO_TALK]: "コピー・長押しで話す",
  [BEHAVIOR.KBR_ORI]: "置き方を変える",
  [BEHAVIOR.KBR_ORIENT]: "置き方を変える",
  [BEHAVIOR.KBR_LINK]: "キーボードとのつながり",
  [BEHAVIOR.KBR_SET]: "設定を少し変える",
  [BEHAVIOR.KBR_OFF]: "電源を切る",
  [BEHAVIOR.ZOOM_IN]: "ズームイン",
  [BEHAVIOR.ZOOM_OUT]: "ズームアウト",
};

export function behaviorName(b: Behavior | undefined): string {
  if (!b) return "不明";
  return BEHAVIOR_NAMES[b.displayName] ?? b.displayName;
}

/* よく使う種類（割り当ての欄で札にして上に出す・この順） */
export const COMMON: readonly string[] = [
  BEHAVIOR.KEY_PRESS,
  BEHAVIOR.MOUSE_KEY_PRESS,
  BEHAVIOR.TOGGLE_LAYER,
  BEHAVIOR.MOMENTARY_LAYER,
  BEHAVIOR.TRANSPARENT,
  BEHAVIOR.NONE,
];

/* よく使う種類を先に、残りは日本語の名前の順 */
export function sortBehaviors(list: readonly Behavior[]): Behavior[] {
  const rank = (b: Behavior) => {
    const i = COMMON.indexOf(b.displayName);
    return i < 0 ? COMMON.length : i;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || behaviorName(a).localeCompare(behaviorName(b), "ja"));
}

/* マウスのボタン（ZMK の mouse.h の MB1〜MB5） */
export const MOUSE_BUTTON = { LEFT: 1, RIGHT: 2, MIDDLE: 4, BACK: 8, FORWARD: 16 } as const;

export const MOUSE_LABELS: Readonly<Record<number, string>> = {
  [MOUSE_BUTTON.LEFT]: "左クリック",
  [MOUSE_BUTTON.RIGHT]: "右クリック",
  [MOUSE_BUTTON.MIDDLE]: "中クリック",
  [MOUSE_BUTTON.BACK]: "戻る",
  [MOUSE_BUTTON.FORWARD]: "進む",
};

/* Bluetooth の命令（ZMK の bt.h の BT_*_CMD） */
export const BT = { CLEAR: 0, NEXT: 1, PREV: 2, SELECT: 3 } as const;

/* 層の呼び名。 名前が無ければ番号 */
export function layerLabel(layer: Pick<Layer, "id" | "name">): string {
  return layer.name || `層 ${layer.id}`;
}

/* 割り当てを短い言葉にする（3D の札と欄の見出し） */
export function describeBinding(b: BehaviorBinding, behaviors: readonly Behavior[], keymap: Keymap | null): string {
  const beh = behaviorById(behaviors, b.behaviorId);
  const layerName = (id: number) => layerLabel({ id, name: keymap?.layers.find((l) => l.id === id)?.name ?? "" });
  switch (beh?.displayName) {
    case BEHAVIOR.KEY_PRESS:
      return describeUsage(b.param1);
    case BEHAVIOR.MOUSE_KEY_PRESS:
      return MOUSE_LABELS[b.param1] ?? `マウス ${b.param1}`;
    case BEHAVIOR.TOGGLE_LAYER:
      return layerName(b.param1);
    case BEHAVIOR.MOMENTARY_LAYER:
      return `${layerName(b.param1)}（押している間）`;
    case BEHAVIOR.TO_LAYER:
      return `${layerName(b.param1)}へ`;
    default: {
      const desc = beh?.metadata.flatMap((m) => m.param1).find((d) => d.constant === b.param1);
      const name = behaviorName(beh);
      return desc && beh && beh.metadata.length > 1 ? `${name}: ${desc.name}` : name;
    }
  }
}

export function isBinding(x: unknown): x is BehaviorBinding {
  return (
    typeof x === "object" &&
    x !== null &&
    "behaviorId" in x &&
    typeof x.behaviorId === "number" &&
    "param1" in x &&
    typeof x.param1 === "number" &&
    "param2" in x &&
    typeof x.param2 === "number"
  );
}
