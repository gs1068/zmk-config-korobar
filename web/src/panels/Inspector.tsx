import type { ReactNode } from "react";

import { type PartId, PARTS } from "../korobar/parts";
import {
  type HostIndex,
  keyOf,
  type KorobarSettings,
  type Profile,
  type ProfileParam,
  type SettingKey,
  SPECS,
} from "../korobar/settings";
import { Section, Slider } from "./controls";

interface Props {
  part: PartId;
  label: string;
  profile: Profile;
  host: HostIndex;
  settings: KorobarSettings;
  set: (key: SettingKey, value: number) => void;
  onClose: () => void;
  /* 割り当ての欄（キーマップの編集）。 ボタンとつまみだけ */
  binding?: ReactNode;
}

interface SliderSpec {
  param: ProfileParam;
  title: string;
  note?: string;
  label: string;
  format: (v: number) => string;
  ends: readonly [string, string];
  /* 加速の曲線を添える */
  curve?: boolean;
}

const percent = (v: number) => `${v}%`;
const percentOrNone = (v: number) => (v === 0 ? "なし" : `${v}%`);

/* 操作部ごとの、つなぎ方ごとの設定 */
const SLIDERS: Partial<Record<PartId, readonly SliderSpec[]>> = {
  ball: [
    { param: "speed", title: "速さ", label: "玉の速さ", format: percent, ends: ["遅い", "速い"] },
    {
      param: "accel",
      title: "加速",
      note: "ゆっくり回すと細かく、速く振ると大きく動きます。0% で加速なし。設定の層（奥の左右を同時押し）でつまみを回しても 10% ずつ変わります。",
      label: "加速の強さ",
      format: percentOrNone,
      ends: ["一定", "強い"],
      curve: true,
    },
    {
      param: "precision",
      title: "精密モード",
      note: "手前の右のボタンで入る精密モードでは、加速を切って、玉の速さのこの割合で動きます。",
      label: "精密モードの速さ",
      format: percent,
      ends: ["細かい", "ふつうに近い"],
    },
  ],
  knob: [
    {
      param: "knob_accel",
      title: "送り",
      note: "ゆっくり回すと 1 クリックで 1 行。速く回すほど大きく送ります。0% で加速なし。",
      label: "つまみの加速",
      format: percentOrNone,
      ends: ["一定", "強い"],
    },
  ],
  left_click: [
    {
      param: "drag_ms",
      title: "ドラッグロック",
      note: "玉を動かさずに長押しして離すと、左ボタンを押したままになります。もう一度押すと離します。",
      label: "長押しの時間",
      format: (v) => `${(v / 1000).toFixed(2)} 秒`,
      ends: ["すぐ入る", "誤って入りにくい"],
    },
  ],
};

export function Inspector({ part, label, profile, host, settings, set, onClose, binding }: Props) {
  const p = PARTS[part];
  /* いまのつなぎ方の値を読み書きする */
  const val = (k: ProfileParam) => settings[keyOf(profile, host, k)];

  return (
    <div className="panel-body">
      <div className="panel-head">
        <div>
          <p className="eyebrow">{p.where}</p>
          <h3 className="panel-title">{label}</h3>
        </div>
        <button className="btn icon-btn" onClick={onClose} aria-label="閉じる">
          ×
        </button>
      </div>

      {(SLIDERS[part] ?? []).map((s) => {
        const key = keyOf(profile, host, s.param);
        return (
          <Section key={s.param} title={s.title} note={s.note}>
            {s.curve && <AccelCurve speed={val("speed")} strength={val("accel")} />}
            <Slider
              label={s.label}
              value={settings[key]}
              min={SPECS[key].min}
              max={SPECS[key].max}
              step={1}
              onChange={(v) => set(key, v)}
              format={s.format}
              ends={s.ends}
            />
          </Section>
        );
      })}

      {binding}
    </div>
  );
}

/*
 * 玉の速さと倍率の関係。 ファームの zip_accel（遅いとき 0.33 倍・速いとき 0.57 倍）に、
 * 速さ（曲線ぜんたい）と加速の強さ（上げ幅・50% でそのまま）を掛けた形（src/input_processor_accel.c）
 */
function AccelCurve({ speed, strength }: { speed: number; strength: number }) {
  const MIN = 0.33;
  const SPAN = 0.57 - MIN;
  const lo = (MIN * speed) / 100;
  const hi = ((MIN + (SPAN * strength) / 50) * speed) / 100;
  const TOP = 2.4;
  const X = (s: number) => 8 + s * 104;
  const Y = (f: number) => 52 - (Math.min(f, TOP) / TOP) * 44;
  const curve = (a: number, b: number) => `M${X(0)},${Y(a)} L${X(0.25)},${Y(a)} L${X(0.75)},${Y(b)} L${X(1)},${Y(b)}`;
  return (
    <svg viewBox="0 0 120 60" className="accel-curve" aria-hidden>
      <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(0)} className="axis" />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(TOP)} className="axis" />
      <path d={curve(MIN, 0.57)} className="ghost" />
      <path d={curve(lo, hi)} className="main" />
      <text x={X(1)} y={58} className="axis-label" textAnchor="end">
        速く回す →
      </text>
      <text x={X(0) + 2} y={Y(TOP) + 4} className="axis-label">
        動き
      </text>
    </svg>
  );
}
