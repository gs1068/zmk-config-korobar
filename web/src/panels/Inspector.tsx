import type { ReactNode } from "react";

import { type PartId, PARTS } from "../korobar/parts";
import {
  keyOf,
  type KorobarSettings,
  type Profile,
  PROFILE_SPECS,
  type ProfileParam,
  type SettingKey,
} from "../korobar/settings";
import { Section, Slider } from "./controls";

interface Props {
  part: PartId;
  label: string;
  profile: Profile;
  settings: KorobarSettings;
  set: (key: SettingKey, value: number) => void;
  onClose: () => void;
  /* 割り当ての欄（キーマップの編集）。 ボタンとつまみだけ */
  binding?: ReactNode;
}

export function Inspector({ part, label, profile, settings, set, onClose, binding }: Props) {
  const p = PARTS[part];
  /* いまのつなぎ方の値を読み書きする */
  const val = (k: ProfileParam) => settings[keyOf(profile, k)];
  const put = (k: ProfileParam) => (v: number) => set(keyOf(profile, k), v);
  const range = (k: ProfileParam) => ({ min: PROFILE_SPECS[k].min, max: PROFILE_SPECS[k].max, step: 1 });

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

      {part === "ball" && (
        <>
          <Section title="速さ">
            <Slider
              label="玉の速さ"
              value={val("speed")}
              {...range("speed")}
              onChange={put("speed")}
              format={(v) => `${v}%`}
              ends={["遅い", "速い"]}
            />
          </Section>
          <Section
            title="加速"
            note="ゆっくり回すと細かく、速く振ると大きく動きます。0% で加速なし。設定の層（奥の左右を同時押し）でつまみを回しても 10% ずつ変わります。"
          >
            <AccelCurve speed={val("speed")} strength={val("accel")} />
            <Slider
              label="加速の強さ"
              value={val("accel")}
              {...range("accel")}
              onChange={put("accel")}
              format={(v) => (v === 0 ? "なし" : `${v}%`)}
              ends={["一定", "強い"]}
            />
          </Section>
          <Section
            title="精密モード"
            note="手前の右のボタンで入る精密モードでは、加速を切って、玉の速さのこの割合で動きます。"
          >
            <Slider
              label="精密モードの速さ"
              value={val("precision")}
              {...range("precision")}
              onChange={put("precision")}
              format={(v) => `${v}%`}
              ends={["細かい", "ふつうに近い"]}
            />
          </Section>
        </>
      )}

      {part === "knob" && (
        <Section title="送り" note="ゆっくり回すと 1 クリックで 1 行。速く回すほど大きく送ります。0% で加速なし。">
          <Slider
            label="つまみの加速"
            value={val("knob_accel")}
            {...range("knob_accel")}
            onChange={put("knob_accel")}
            format={(v) => (v === 0 ? "なし" : `${v}%`)}
            ends={["一定", "強い"]}
          />
        </Section>
      )}

      {part === "left_click" && (
        <Section
          title="ドラッグロック"
          note="玉を動かさずに長押しして離すと、左ボタンを押したままになります。もう一度押すと離します。"
        >
          <Slider
            label="長押しの時間"
            value={val("drag_ms")}
            {...range("drag_ms")}
            onChange={put("drag_ms")}
            format={(v) => `${(v / 1000).toFixed(2)} 秒`}
            ends={["すぐ入る", "誤って入りにくい"]}
          />
        </Section>
      )}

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
