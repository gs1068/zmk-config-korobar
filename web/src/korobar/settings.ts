import { isRecord } from "./demoStore";

export type Profile = "direct" | "linked";
type GlobalKey = "orient" | "led";
export type ProfileParam = "speed" | "accel" | "precision" | "knob_accel" | "drag_ms";
export type SettingKey = GlobalKey | ProfileParam | `${"h2" | "h3" | "kb"}_${ProfileParam}`;
/* ファームの KOROBAR_HOST_COUNT */
export type HostIndex = 0 | 1 | 2;
export const HOST_INDEXES: readonly HostIndex[] = [0, 1, 2];

export function isHostIndex(v: number | undefined): v is HostIndex {
  return v === 0 || v === 1 || v === 2;
}

export type KorobarSettings = Record<SettingKey, number>;

interface Spec {
  min: number;
  max: number;
  def: number;
}

/* ファームの KOROBAR_ORIENT_* */
export const ORIENT = { RIGHT: 0, LEFT: 1, VERTICAL: 2 } as const;

/* 範囲と既定はファームの settings.h・KOROBAR_SETTINGS_LIST と同じにする */
const PROFILE_SPECS: Record<ProfileParam, Spec> = {
  speed: { min: 25, max: 400, def: 100 },
  accel: { min: 0, max: 100, def: 50 },
  precision: { min: 10, max: 100, def: 33 },
  knob_accel: { min: 0, max: 100, def: 50 },
  drag_ms: { min: 200, max: 1000, def: 400 },
};

export const SPECS: Readonly<Record<SettingKey, Spec>> = {
  orient: { min: ORIENT.RIGHT, max: ORIENT.VERTICAL, def: ORIENT.RIGHT },
  led: { min: 0, max: 2, def: 1 },
  ...PROFILE_SPECS,
  h2_speed: PROFILE_SPECS.speed,
  h2_accel: PROFILE_SPECS.accel,
  h2_precision: PROFILE_SPECS.precision,
  h2_knob_accel: PROFILE_SPECS.knob_accel,
  h2_drag_ms: PROFILE_SPECS.drag_ms,
  h3_speed: PROFILE_SPECS.speed,
  h3_accel: PROFILE_SPECS.accel,
  h3_precision: PROFILE_SPECS.precision,
  h3_knob_accel: PROFILE_SPECS.knob_accel,
  h3_drag_ms: PROFILE_SPECS.drag_ms,
  kb_speed: PROFILE_SPECS.speed,
  kb_accel: PROFILE_SPECS.accel,
  kb_precision: PROFILE_SPECS.precision,
  kb_knob_accel: PROFILE_SPECS.knob_accel,
  kb_drag_ms: PROFILE_SPECS.drag_ms,
};

export function isSettingKey(key: string): key is SettingKey {
  return Object.hasOwn(SPECS, key);
}

export const KEYS: readonly SettingKey[] = Object.keys(SPECS).filter(isSettingKey);

export function keyOf(profile: Profile, host: HostIndex, p: ProfileParam): SettingKey {
  if (profile === "linked") return `kb_${p}`;
  return host === 0 ? p : `h${host === 1 ? 2 : 3}_${p}`;
}

export function clamp(key: SettingKey, v: number): number {
  const { min, max } = SPECS[key];
  return Math.min(max, Math.max(min, Math.round(v)));
}

function settingsOf(valueOf: (key: SettingKey) => number): KorobarSettings {
  const out: Partial<KorobarSettings> = {};
  for (const key of KEYS) out[key] = valueOf(key);
  if (!isComplete(out)) throw new Error("設定の鍵がそろっていない");
  return out;
}

function isComplete(s: Partial<KorobarSettings>): s is KorobarSettings {
  return KEYS.every((key) => s[key] !== undefined);
}

export const DEFAULTS: Readonly<KorobarSettings> = settingsOf((key) => SPECS[key].def);

export function parseSettings(raw: unknown): KorobarSettings | null {
  if (!isRecord(raw)) return null;
  return settingsOf((key) => {
    const v = raw[key];
    return typeof v === "number" && Number.isFinite(v) ? clamp(key, v) : DEFAULTS[key];
  });
}

export const PROFILES: readonly { value: Profile; label: string; hint: string }[] = [
  {
    value: "direct",
    label: "直接",
    hint: "パソコンやタブレットに USB か Bluetooth でつないだとき。玉の設定は接続先ごとに覚えます",
  },
  { value: "linked", label: "キーボードの子機", hint: "ZMK のキーボードとつないで、キーボード経由で送るとき" },
];

export const ORIENTS = [
  { value: ORIENT.RIGHT, label: "横置き・右手", hint: "キーボードの手前。右手の親指で" },
  { value: ORIENT.LEFT, label: "横置き・左手", hint: "180° 回して、左手の親指で" },
  { value: ORIENT.VERTICAL, label: "縦置き", hint: "分割キーボードの左右のあいだ" },
] as const;

export const LEDS = [
  { value: 0, label: "消す", hint: "状態を光で知らせない" },
  { value: 1, label: "控えめ", hint: "2 秒ごとに一瞬だけ光る" },
  { value: 2, label: "点けたまま", hint: "わかりやすいが電池を使う" },
] as const;
