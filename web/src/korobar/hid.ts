/*
 * ZMK の HID の値（&kp などの引数）。 ZMK の dt-bindings/zmk/hid_usage.h・modifiers.h と同じ並び:
 *   下位 16 ビット = 使用番号、16〜23 ビット = 使用ページ（7 キーボード・12 コンシューマ）、24〜31 ビット = 一緒に押す修飾キー
 */

export const PAGE_KEYBOARD = 0x07;
export const PAGE_CONSUMER = 0x0c;

/* 修飾キーのビット（ZMK の modifiers.h）。 右手の側は左手の 4 ビット上 */
export const MOD = {
  LCTRL: 0x01,
  LSHIFT: 0x02,
  LALT: 0x04,
  LGUI: 0x08,
  RCTRL: 0x10,
  RSHIFT: 0x20,
  RALT: 0x40,
  RGUI: 0x80,
} as const;
const RIGHT_SHIFT = 4;

/* コンシューマの使用番号（ZMK の hid_usage.h の HID_USAGE_CONSUMER_*） */
export const CONSUMER = {
  PLAY_PAUSE: 0xcd,
  NEXT_TRACK: 0xb5,
  PREV_TRACK: 0xb6,
  MUTE: 0xe2,
  VOLUME_UP: 0xe9,
  VOLUME_DOWN: 0xea,
  BRIGHTNESS_UP: 0x6f,
  BRIGHTNESS_DOWN: 0x70,
} as const;

/* ページで選べる修飾キー（左右は区別しない） */
export const MODS = [
  { bit: MOD.LCTRL, label: "Ctrl", mac: "⌃" },
  { bit: MOD.LSHIFT, label: "Shift", mac: "⇧" },
  { bit: MOD.LALT, label: "Alt", mac: "⌥" },
  { bit: MOD.LGUI, label: "Win / ⌘", mac: "⌘" },
] as const;

export interface HidKey {
  page: number;
  id: number;
  label: string;
  /* KeyboardEvent.code（押して決めるとき） */
  code?: string;
  group: "文字" | "数字" | "記号" | "操作" | "矢印" | "ファンクション" | "テンキー" | "日本語" | "修飾" | "メディア";
}

const K = (id: number, label: string, group: HidKey["group"], code: string): HidKey => ({
  page: PAGE_KEYBOARD,
  id,
  label,
  group,
  code,
});
const C = (id: number, label: string): HidKey => ({ page: PAGE_CONSUMER, id, label, group: "メディア" });

export const HID_KEYS: HidKey[] = [
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((c, i) => K(4 + i, c, "文字", `Key${c}`)),
  ..."123456789".split("").map((c, i) => K(30 + i, c, "数字", `Digit${c}`)),
  K(39, "0", "数字", "Digit0"),
  K(40, "Enter", "操作", "Enter"),
  K(41, "Esc", "操作", "Escape"),
  K(42, "Backspace", "操作", "Backspace"),
  K(43, "Tab", "操作", "Tab"),
  K(44, "Space", "操作", "Space"),
  K(45, "-", "記号", "Minus"),
  K(46, "=", "記号", "Equal"),
  K(47, "[", "記号", "BracketLeft"),
  K(48, "]", "記号", "BracketRight"),
  K(49, "\\", "記号", "Backslash"),
  K(51, ";", "記号", "Semicolon"),
  K(52, "'", "記号", "Quote"),
  K(53, "`", "記号", "Backquote"),
  K(54, ",", "記号", "Comma"),
  K(55, ".", "記号", "Period"),
  K(56, "/", "記号", "Slash"),
  K(57, "Caps Lock", "操作", "CapsLock"),
  ...Array.from({ length: 12 }, (_, i) => K(58 + i, `F${i + 1}`, "ファンクション", `F${i + 1}`)),
  K(70, "Print Screen", "操作", "PrintScreen"),
  K(71, "Scroll Lock", "操作", "ScrollLock"),
  K(72, "Pause", "操作", "Pause"),
  K(73, "Insert", "操作", "Insert"),
  K(74, "Home", "操作", "Home"),
  K(75, "Page Up", "操作", "PageUp"),
  K(76, "Delete", "操作", "Delete"),
  K(77, "End", "操作", "End"),
  K(78, "Page Down", "操作", "PageDown"),
  K(79, "→", "矢印", "ArrowRight"),
  K(80, "←", "矢印", "ArrowLeft"),
  K(81, "↓", "矢印", "ArrowDown"),
  K(82, "↑", "矢印", "ArrowUp"),
  K(83, "Num Lock", "テンキー", "NumLock"),
  K(84, "テンキー /", "テンキー", "NumpadDivide"),
  K(85, "テンキー *", "テンキー", "NumpadMultiply"),
  K(86, "テンキー -", "テンキー", "NumpadSubtract"),
  K(87, "テンキー +", "テンキー", "NumpadAdd"),
  K(88, "テンキー Enter", "テンキー", "NumpadEnter"),
  ..."123456789".split("").map((c, i) => K(89 + i, `テンキー ${c}`, "テンキー", `Numpad${c}`)),
  K(98, "テンキー 0", "テンキー", "Numpad0"),
  K(99, "テンキー .", "テンキー", "NumpadDecimal"),
  K(101, "メニュー", "操作", "ContextMenu"),
  ...Array.from({ length: 12 }, (_, i) => K(104 + i, `F${i + 13}`, "ファンクション", `F${i + 13}`)),
  K(135, "ろ", "日本語", "IntlRo"),
  K(136, "かな", "日本語", "KanaMode"),
  K(137, "¥", "日本語", "IntlYen"),
  K(138, "変換", "日本語", "Convert"),
  K(139, "無変換", "日本語", "NonConvert"),
  K(144, "かな（Mac）", "日本語", "Lang1"),
  K(145, "英数（Mac）", "日本語", "Lang2"),
  K(224, "左 Ctrl", "修飾", "ControlLeft"),
  K(225, "左 Shift", "修飾", "ShiftLeft"),
  K(226, "左 Alt", "修飾", "AltLeft"),
  K(227, "左 Win / ⌘", "修飾", "MetaLeft"),
  K(228, "右 Ctrl", "修飾", "ControlRight"),
  K(229, "右 Shift", "修飾", "ShiftRight"),
  K(230, "右 Alt", "修飾", "AltRight"),
  K(231, "右 Win / ⌘", "修飾", "MetaRight"),
  C(CONSUMER.PLAY_PAUSE, "再生 / 一時停止"),
  C(CONSUMER.NEXT_TRACK, "次の曲"),
  C(CONSUMER.PREV_TRACK, "前の曲"),
  C(CONSUMER.MUTE, "消音"),
  C(CONSUMER.VOLUME_UP, "音量 +"),
  C(CONSUMER.VOLUME_DOWN, "音量 −"),
  C(CONSUMER.BRIGHTNESS_UP, "画面 明るく"),
  C(CONSUMER.BRIGHTNESS_DOWN, "画面 暗く"),
];

export interface Usage {
  page: number;
  id: number;
  mods: number;
}

export function decodeUsage(v: number): Usage {
  return { page: (v >>> 16) & 0xff, id: v & 0xffff, mods: (v >>> 24) & 0xff };
}

/* 32 ビットの符号なしで返す（KOROBAR から読んだ値と比べられるように） */
export function encodeUsage(u: Usage): number {
  return (((u.mods & 0xff) << 24) | ((u.page & 0xff) << 16) | (u.id & 0xffff)) >>> 0;
}

export function keyOfUsage(u: Usage): HidKey | undefined {
  return HID_KEYS.find((k) => k.page === u.page && k.id === u.id);
}

export function keyOfCode(code: string): HidKey | undefined {
  return HID_KEYS.find((k) => k.code === code);
}

/* よく使う組み合わせは呼び名で出す（Ctrl でも ⌘ でも同じ名前） */
const NAMED_KEYS: readonly [code: string, name: string][] = [
  ["KeyC", "コピー"],
  ["KeyV", "貼り付け"],
  ["KeyX", "切り取り"],
  ["KeyZ", "元に戻す"],
  ["KeyA", "すべて選択"],
  ["KeyS", "保存"],
];
const namedKey = (mods: number, id: number) => `${mods}:${id}`;
const NAMED = new Map(
  NAMED_KEYS.flatMap(([code, name]) => {
    const id = keyOfCode(code)?.id;
    return id === undefined ? [] : [MOD.LCTRL, MOD.LGUI].map((m) => [namedKey(m, id), name] as const);
  }),
);

export function describeUsage(v: number): string {
  const u = decodeUsage(v);
  const named = u.page === PAGE_KEYBOARD ? NAMED.get(namedKey(u.mods, u.id)) : undefined;
  if (named) return named;
  const key = keyOfUsage(u)?.label ?? `0x${u.id.toString(16)}`;
  /* 右手の修飾キーも同じ名前で出す */
  const mods = MODS.filter((m) => u.mods & (m.bit | (m.bit << RIGHT_SHIFT))).map((m) => m.label.split(" ")[0]);
  return [...mods, key].join("+");
}

const MOD_OF_CODE: Readonly<Record<string, number>> = {
  ControlLeft: MOD.LCTRL,
  ShiftLeft: MOD.LSHIFT,
  AltLeft: MOD.LALT,
  MetaLeft: MOD.LGUI,
  ControlRight: MOD.RCTRL,
  ShiftRight: MOD.RSHIFT,
  AltRight: MOD.RALT,
  MetaRight: MOD.RGUI,
};

/* KeyboardEvent.key で修飾キーそのものか */
export function isModifierKey(key: string): boolean {
  return key === "Control" || key === "Shift" || key === "Alt" || key === "Meta";
}

/* usageFromEvent が見る KeyboardEvent の分 */
export type KeyEventLike = Pick<KeyboardEvent, "code" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">;

/* 押したキー（修飾キーだけのときは修飾キーそのもの）を ZMK の値にする */
export function usageFromEvent(e: KeyEventLike): number | null {
  const key = keyOfCode(e.code);
  if (!key) return null;
  const mods =
    (e.ctrlKey ? MOD.LCTRL : 0) |
    (e.shiftKey ? MOD.LSHIFT : 0) |
    (e.altKey ? MOD.LALT : 0) |
    (e.metaKey ? MOD.LGUI : 0);
  const own = MOD_OF_CODE[e.code];
  return encodeUsage({ page: key.page, id: key.id, mods: own ? 0 : mods });
}
