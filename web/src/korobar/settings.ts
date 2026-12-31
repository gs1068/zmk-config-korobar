/*
 * KOROBAR だけの設定。 鍵・範囲・既定はファームの include/dt-bindings/korobar/settings.h と
 * src/korobar_settings.c の KOROBAR_SETTINGS_LIST と同じにする。
 *
 * 本体全体の設定（置き方・LED）と、つなぎ方ごとの設定がある。 つなぎ方ごとの設定は、直接つないだときは
 * 鍵そのまま、キーボードの子機のときは鍵に kb_ を付けて KOROBAR の中に別々に残る。
 */
import { isRecord } from "./demoStore";

export type Profile = "direct" | "linked";
type GlobalKey = "orient" | "led";
export type ProfileParam = "speed" | "accel" | "precision" | "knob_accel" | "drag_ms";
export type SettingKey = GlobalKey | ProfileParam | `kb_${ProfileParam}`;

export type KorobarSettings = Record<SettingKey, number>;

interface Spec {
  min: number;
  max: number;
  def: number;
}

/* 置き方（ファームの KOROBAR_ORIENT_*） */
export const ORIENT = { RIGHT: 0, LEFT: 1, VERTICAL: 2 } as const;

const PROFILE_SPECS: Record<ProfileParam, Spec> = {
  speed: { min: 25, max: 400, def: 100 },
  accel: { min: 0, max: 100, def: 50 },
  precision: { min: 10, max: 100, def: 33 },
  knob_accel: { min: 0, max: 100, def: 50 },
  drag_ms: { min: 200, max: 1000, def: 400 },
};

/* 鍵ごとの範囲と既定。 どれも 1 刻みの無段階。 並びは KOROBAR から読む順 */
export const SPECS: Readonly<Record<SettingKey, Spec>> = {
  orient: { min: ORIENT.RIGHT, max: ORIENT.VERTICAL, def: ORIENT.RIGHT },
  led: { min: 0, max: 2, def: 1 },
  ...PROFILE_SPECS,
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

export function keyOf(profile: Profile, p: ProfileParam): SettingKey {
  return profile === "direct" ? p : `kb_${p}`;
}

/* 範囲の端に丸め、1 刻みにする */
export function clamp(key: SettingKey, v: number): number {
  const { min, max } = SPECS[key];
  return Math.min(max, Math.max(min, Math.round(v)));
}

/* 鍵ごとに値を決めて、全部の鍵がそろった設定を作る */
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

/* 残した値（JSON）を読む。 無い鍵・数でない値は既定、範囲の外は端に丸める */
export function parseSettings(raw: unknown): KorobarSettings | null {
  if (!isRecord(raw)) return null;
  return settingsOf((key) => {
    const v = raw[key];
    return typeof v === "number" && Number.isFinite(v) ? clamp(key, v) : DEFAULTS[key];
  });
}

export const PROFILES: readonly { value: Profile; label: string; hint: string }[] = [
  { value: "direct", label: "直接", hint: "パソコンやタブレットに USB か Bluetooth でつないだとき" },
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
