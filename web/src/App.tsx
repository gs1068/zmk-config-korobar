import { useZMKApp } from "@cormoran/zmk-studio-react-hook";
import { useEffect, useState } from "react";

import type { BodyColour } from "./device/views";
import { deviceKnob } from "./korobar/knob";
import { type PartId, PARTS } from "./korobar/parts";
import { resetAll } from "./korobar/reset";
import { useHosts } from "./korobar/useHosts";
import { useKeymap } from "./korobar/useKeymap";
import { useKorobar } from "./korobar/useKorobar";
import { SaveBadge } from "./panels/SaveBadge";
import { Welcome } from "./screens/Welcome";
import { Workspace } from "./screens/Workspace";

/* ?demo で見本を開く（?demo&part=ball で玉を選んだ状態）。 人に見本を見せるとき用 */
const query = new URLSearchParams(location.search);
const DEMO = query.has("demo");
const DEMO_PART = ((p) => (DEMO && p && p in PARTS ? (p as PartId) : null))(query.get("part"));

function savedColour(): BodyColour {
  return localStorage.getItem("korobar-body") === "white" ? "white" : "black";
}

export default function App() {
  const app = useZMKApp();
  const korobar = useKorobar(app);
  const km = useKeymap(app, korobar.mode, korobar.report);
  const hosts = useHosts(app, korobar.mode);
  const [colour, setColour] = useState<BodyColour>(savedColour);
  /* 割り当てと KOROBAR の設定を出荷時に戻して、読み直す */
  const reset = async () => {
    korobar.report({ kind: "saving" });
    try {
      await resetAll(korobar.mode, app.state.connection, korobar.mode === "device" ? deviceKnob(app) : null);
      await korobar.reload();
      km.reload();
      korobar.report({ kind: "saved", at: Date.now() });
    } catch (e) {
      korobar.report({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  };
  useEffect(() => localStorage.setItem("korobar-body", colour), [colour]);

  useEffect(() => {
    if (DEMO) void korobar.startDemo();
    // 開いたときに 1 回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const live = korobar.mode !== "none";
  const deviceName = korobar.mode === "demo" ? "見本" : (app.state.deviceInfo?.name ?? "KOROBAR");

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="wordmark">KOROBAR</span>
          <span className="brand-sub">設定</span>
        </div>
        {live && (
          <div className="topbar-right">
            <SaveBadge state={korobar.save} />
            <span className={`chip ${korobar.mode}`}>
              <span className="dot" />
              {deviceName}
            </span>
            <button className="btn ghost" onClick={korobar.leave}>
              {korobar.mode === "demo" ? "見本を閉じる" : "切る"}
            </button>
          </div>
        )}
      </header>

      {live ? (
        <Workspace
          app={app}
          korobar={korobar}
          km={km}
          hosts={hosts}
          onReset={reset}
          colour={colour}
          setColour={setColour}
          initialPart={DEMO_PART}
        />
      ) : (
        <Welcome app={app} colour={colour} loadError={korobar.loadError} onDemo={() => void korobar.startDemo()} />
      )}
    </div>
  );
}
