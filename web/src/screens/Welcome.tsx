import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { connect as connectGatt } from "@zmkfirmware/zmk-studio-ts-client/transport/gatt";
import { connect as connectSerial } from "@zmkfirmware/zmk-studio-ts-client/transport/serial";

import { Korobar3D } from "../device/Korobar3D";
import type { BodyColour } from "../device/views";
import { SHIPPED_LABELS } from "../korobar/parts";

const hasSerial = typeof navigator !== "undefined" && "serial" in navigator;
const hasBluetooth = typeof navigator !== "undefined" && "bluetooth" in navigator;

interface Props {
  app: UseZMKAppReturn;
  colour: BodyColour;
  loadError: string | null;
  onDemo: () => void;
}

/* はじめの画面。 3D をゆっくり回し、USB・Bluetooth・見本のどれかで始める */
export function Welcome({ app, colour, loadError, onDemo }: Props) {
  const errorText = loadError ?? app.state.error;
  return (
    <main className="welcome">
      <div className="welcome-figure">
        <Korobar3D colour={colour} selected={null} labels={SHIPPED_LABELS} interactive={false} spin />
      </div>
      <div className="welcome-copy">
        <h1>KOROBAR をつなぐ</h1>
        <p className="lead">ボタンの割り当て・玉の速さ・置き方を、その場で変えて KOROBAR の中に残します。</p>
        <div className="connect">
          <button
            className="btn primary"
            disabled={!hasSerial || app.state.isLoading}
            onClick={() => app.connect(connectSerial)}
          >
            <UsbIcon /> USB でつなぐ
          </button>
          <button
            className="btn primary"
            disabled={!hasBluetooth || app.state.isLoading}
            onClick={() => app.connect(connectGatt)}
          >
            <BtIcon /> Bluetooth でつなぐ
          </button>
          <button className="btn ghost" onClick={onDemo}>
            見本で触ってみる
          </button>
        </div>
        {(!hasSerial || !hasBluetooth) && (
          <p className="note">
            このブラウザでは {!hasSerial && "USB"}
            {!hasSerial && !hasBluetooth && "・"}
            {!hasBluetooth && "Bluetooth"} でつなげません。Chrome か Edge で開いてください。
          </p>
        )}
        {app.state.isLoading && <p className="note">つないでいます…</p>}
        {errorText && <p className="error">{errorText}</p>}
      </div>
    </main>
  );
}

function UsbIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden>
      <path
        d="M12 2v14m0 0-3-3m3 3 3-3M7 8v3a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8M12 16v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="21" r="1.6" fill="currentColor" />
    </svg>
  );
}

function BtIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden>
      <path
        d="m7 7 10 10-5 4V3l5 4L7 17"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
