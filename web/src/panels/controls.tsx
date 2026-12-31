import type { ReactNode } from "react";

/* スライダーの埋まった割合（index.css の .slider が使う） */
declare module "react" {
  interface CSSProperties {
    "--p"?: string;
  }
}

export function Section({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="section">
      <h3>{title}</h3>
      {children}
      {note && <p className="section-note">{note}</p>}
    </section>
  );
}

export interface RadioOption<T> {
  value: T;
  /* ボタンの中身（色の見本のように空のこともある） */
  label?: ReactNode;
  title?: string | undefined;
}

/* 1 つだけ選ぶボタンの並び。 選んだボタンは itemClassName で見分ける（既定は "on"） */
export function RadioGroup<T extends number | string>({
  label,
  value,
  options,
  onChange,
  className,
  itemClassName = (_, on) => (on ? "on" : ""),
}: {
  label: string;
  value: T;
  options: readonly RadioOption<T>[];
  onChange: (v: T) => void;
  className: string;
  itemClassName?: (value: T, on: boolean) => string;
}) {
  return (
    <div className={className} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={on}
            className={itemClassName(o.value, on)}
            onClick={() => onChange(o.value)}
            title={o.title}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented<T extends number | string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const current = options.find((o) => o.value === value);
  return (
    <div>
      <RadioGroup className="segmented" label={label} value={value} options={options} onChange={onChange} />
      {current?.hint && <p className="hint">{current.hint}</p>}
    </div>
  );
}

export function Slider({
  value,
  min,
  max,
  step,
  onChange,
  format,
  label,
  ends,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
  label: string;
  ends?: readonly [string, string];
}) {
  const filled = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="slider">
      <div className="slider-head">
        <span>{label}</span>
        <output>{format(value)}</output>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--p": `${filled}%` }}
      />
      {ends && (
        <div className="slider-ends">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}
