/*
 * KOROBAR だけの設定。 鍵・範囲・既定はファームの include/dt-bindings/korobar/settings.h と
 * src/korobar_settings.c の KOROBAR_SETTINGS_LIST と同じにする。
 *
 * 本体全体の設定（置き方・LED）と、つなぎ方ごとの設定がある。 つなぎ方ごとの設定は、直接つないだときは
 * 鍵そのまま、キーボードの子機のときは鍵に kb_ を付けて KOROBAR の中に別々に残る。
 */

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

const GLOBAL: Record<GlobalKey, Spec> = {
  orient: { min: 0, max: 2, def: 0 },
  led: { min: 0, max: 2, def: 1 },
};

/* どれも 1 刻みの無段階 */
export const PROFILE_SPECS: Record<ProfileParam, Spec> = {
  speed: { min: 25, max: 400, def: 100 },
  accel: { min: 0, max: 100, def: 50 },
  precision: { min: 10, max: 100, def: 33 },
  knob_accel: { min: 0, max: 100, def: 50 },
  drag_ms: { min: 200, max: 1000, def: 400 },
};

const PARAMS = Object.keys(PROFILE_SPECS) as ProfileParam[];

export function keyOf(profile: Profile, p: ProfileParam): SettingKey {
  return profile === "direct" ? p : `kb_${p}`;
}

function specOf(key: SettingKey): Spec {
  if (key in GLOBAL) return GLOBAL[key as GlobalKey];
  return PROFILE_SPECS[key.replace(/^kb_/, "") as ProfileParam];
}

export const KEYS: SettingKey[] = [
  ...(Object.keys(GLOBAL) as GlobalKey[]),
  ...PARAMS,
  ...PARAMS.map((p) => keyOf("linked", p)),
];

export const DEFAULTS = Object.fromEntries(KEYS.map((k) => [k, specOf(k).def])) as KorobarSettings;

export function clamp(key: SettingKey, v: number): number {
  const { min, max } = specOf(key);
  return Math.min(max, Math.max(min, Math.round(v)));
}

export const PROFILES: readonly { value: Profile; label: string; hint: string }[] = [
  { value: "direct", label: "直接", hint: "パソコンやタブレットに USB か Bluetooth でつないだとき" },
  { value: "linked", label: "キーボードの子機", hint: "ZMK のキーボードとつないで、キーボード経由で送るとき" },
];

export const ORIENTS = [
  { value: 0, label: "横置き・右手", hint: "キーボードの手前。右手の親指で" },
  { value: 1, label: "横置き・左手", hint: "180° 回して、左手の親指で" },
  { value: 2, label: "縦置き", hint: "分割キーボードの左右のあいだ" },
] as const;

export const LEDS = [
  { value: 0, label: "消す", hint: "状態を光で知らせない" },
  { value: 1, label: "控えめ", hint: "2 秒ごとに一瞬だけ光る" },
  { value: 2, label: "点けたまま", hint: "わかりやすいが電池を使う" },
] as const;
