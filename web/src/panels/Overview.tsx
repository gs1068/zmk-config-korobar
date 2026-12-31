import { type KorobarSettings, LEDS, ORIENTS, type SettingKey } from "../korobar/settings";
import type { useHosts } from "../korobar/useHosts";
import { Section, Segmented } from "./controls";
import { HostsSection } from "./Hosts";

interface Props {
  settings: KorobarSettings;
  set: (key: SettingKey, value: number) => void;
  hosts: ReturnType<typeof useHosts>;
  onReset: () => Promise<void>;
}

export function Overview({ settings, set, hosts, onReset }: Props) {
  return (
    <div className="panel-body">
      <Section title="置き方" note="選ぶと、ボタンの役割と玉の向きがその置き方に合わせて入れ替わります。">
        <div className="orient-row" role="radiogroup" aria-label="置き方">
          {ORIENTS.map((o) => (
            <button
              key={o.value}
              role="radio"
              aria-checked={settings.orient === o.value}
              className={`orient-mini${settings.orient === o.value ? " on" : ""}`}
              onClick={() => set("orient", o.value)}
              title={o.hint}
            >
              <OrientPicture orient={o.value} />
              <span>{o.label}</span>
            </button>
          ))}
        </div>
      </Section>
      {hosts && <HostsSection hosts={hosts} />}
      <Section
        title="状態の LED"
        note="ドラッグロック・玉スクロール・精密モードの間の光り方。充電中と設定の層は別に光ります。"
      >
        <div className="led-row">
          <span className={`led-preview led-${settings.led}`} aria-hidden />
          <Segmented label="状態の LED" value={settings.led} options={LEDS} onChange={(v) => set("led", v)} />
        </div>
      </Section>
      <Section
        title="出荷時に戻す"
        note="ボタンの割り当てと、速さ・置き方・LED などの設定をファームの値に戻します。接続先は消えません。"
      >
        <button
          className="btn ghost danger-btn"
          onClick={() => {
            if (window.confirm("割り当てと設定を出荷時に戻します。よろしいですか？")) void onReset();
          }}
        >
          出荷時に戻す
        </button>
      </Section>
    </div>
  );
}

/* 置き方の絵。 キーボード（灰）と KOROBAR（白）、玉（赤） */
function OrientPicture({ orient }: { orient: number }) {
  if (orient === 2) {
    return (
      <svg viewBox="0 0 120 64" className="orient-pic" aria-hidden>
        <rect x="8" y="10" width="42" height="40" rx="5" className="kb" />
        <rect x="70" y="10" width="42" height="40" rx="5" className="kb" />
        <rect x="55" y="12" width="10" height="36" rx="3" className="bar" />
        <circle cx="60" cy="25" r="3" className="ball" />
      </svg>
    );
  }
  const left = orient === 1;
  return (
    <svg viewBox="0 0 120 64" className="orient-pic" aria-hidden>
      <rect x="10" y="6" width="100" height="32" rx="5" className="kb" />
      <g transform={left ? "translate(120 0) scale(-1 1)" : undefined}>
        <rect x="34" y="44" width="52" height="13" rx="4" className="bar" />
        <circle cx="66" cy="50.5" r="4" className="ball" />
        <circle cx="40" cy="50.5" r="3.2" className="knob" />
      </g>
    </svg>
  );
}
