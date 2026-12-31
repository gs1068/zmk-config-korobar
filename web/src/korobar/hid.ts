/*
 * ZMK の HID の値（&kp などの引数）。 ZMK の dt-bindings/zmk/hid_usage.h・modifiers.h と同じ並び:
 *   下位 16 ビット = 使用番号、16〜23 ビット = 使用ページ（7 キーボード・12 コンシューマ）、24〜31 ビット = 一緒に押す修飾キー
 */

export const PAGE_KEYBOARD = 0x07;
export const PAGE_CONSUMER = 0x0c;

export const MODS = [
  { bit: 0x01, label: "Ctrl", mac: "⌃" },
  { bit: 0x02, label: "Shift", mac: "⇧" },
  { bit: 0x04, label: "Alt", mac: "⌥" },
  { bit: 0x08, label: "Win / ⌘", mac: "⌘" },
] as const;

export interface HidKey {
  page: number;
  id: number;
  label: string;
  /* KeyboardEvent.code（押して決めるとき） */
  code?: string;
  group: "文字" | "数字" | "記号" | "操作" | "矢印" | "ファンクション" | "テンキー" | "日本語" | "修飾" | "メディア";
}

const K = (id: number, label: string, group: HidKey["group"], code?: string): HidKey => ({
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
  C(0xcd, "再生 / 一時停止"),
  C(0xb5, "次の曲"),
  C(0xb6, "前の曲"),
  C(0xe2, "消音"),
  C(0xe9, "音量 +"),
  C(0xea, "音量 −"),
  C(0x6f, "画面 明るく"),
  C(0x70, "画面 暗く"),
];

export interface Usage {
  page: number;
  id: number;
  mods: number;
}

export function decodeUsage(v: number): Usage {
  return { page: (v >>> 16) & 0xff, id: v & 0xffff, mods: (v >>> 24) & 0xff };
}

export function encodeUsage(u: Usage): number {
  return ((u.mods & 0xff) << 24) | ((u.page & 0xff) << 16) | (u.id & 0xffff);
}

export function keyOfUsage(u: Usage): HidKey | undefined {
  return HID_KEYS.find((k) => k.page === u.page && k.id === u.id);
}

/* よく使う組み合わせは呼び名で出す（Mac では ⌘ の組み合わせも同じ名前） */
const NAMED: Record<string, string> = {
  "1:6": "コピー",
  "8:6": "コピー",
  "1:25": "貼り付け",
  "8:25": "貼り付け",
  "1:27": "切り取り",
  "8:27": "切り取り",
  "1:29": "元に戻す",
  "8:29": "元に戻す",
  "1:4": "すべて選択",
  "8:4": "すべて選択",
  "1:22": "保存",
  "8:22": "保存",
};

export function describeUsage(v: number): string {
  const u = decodeUsage(v);
  if (u.page === PAGE_KEYBOARD && NAMED[`${u.mods}:${u.id}`]) {
    return NAMED[`${u.mods}:${u.id}`];
  }
  const key = keyOfUsage(u)?.label ?? `0x${u.id.toString(16)}`;
  const mods = MODS.filter((m) => u.mods & (m.bit | (m.bit << 4))).map((m) => m.label.split(" ")[0]);
  return [...mods, key].join("+");
}

const MOD_OF_CODE: Record<string, number> = {
  ControlLeft: 0x01,
  ShiftLeft: 0x02,
  AltLeft: 0x04,
  MetaLeft: 0x08,
  ControlRight: 0x10,
  ShiftRight: 0x20,
  AltRight: 0x40,
  MetaRight: 0x80,
};

/* 押したキー（修飾キーだけのときは修飾キーそのもの）を ZMK の値にする */
export function usageFromEvent(e: KeyboardEvent): number | null {
  const key = HID_KEYS.find((k) => k.code === e.code);
  if (!key) return null;
  const mods = (e.ctrlKey ? 0x01 : 0) | (e.shiftKey ? 0x02 : 0) | (e.altKey ? 0x04 : 0) | (e.metaKey ? 0x08 : 0);
  const own = MOD_OF_CODE[e.code];
  return encodeUsage({ page: key.page, id: key.id, mods: own ? 0 : mods });
}
