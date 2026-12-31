import { useZMKApp } from "@cormoran/zmk-studio-react-hook";
import { useEffect, useState } from "react";

import type { BodyColour } from "./device/views";
import { DEMO_KEYS } from "./korobar/demoStore";
import { LAYER_BASE, LAYER_LINKED } from "./korobar/keymap";
import { isPartId } from "./korobar/parts";
import { resetAll } from "./korobar/reset";
import { type HostIndex, isHostIndex, type Profile } from "./korobar/settings";
import { useHosts } from "./korobar/useHosts";
import { useKeymap } from "./korobar/useKeymap";
import { useKnob } from "./korobar/useKnob";
import { useKorobar } from "./korobar/useKorobar";
import { useSaver } from "./korobar/useSaver";
import { SaveBadge } from "./panels/SaveBadge";
import { Welcome } from "./screens/Welcome";
import { Workspace } from "./screens/Workspace";

const query = new URLSearchParams(location.search);
const DEMO = query.has("demo");
const DEMO_PART = ((p) => (DEMO && p && isPartId(p) ? p : null))(query.get("part"));

function savedColour(): BodyColour {
  return localStorage.getItem(DEMO_KEYS.body) === "white" ? "white" : "black";
}

export default function App() {
  const app = useZMKApp();
  const korobar = useKorobar(app);
  const { mode, report, startDemo } = korobar;
  const [profile, setProfile] = useState<Profile>("direct");
  const km = useKeymap(app, mode, report);
  const hosts = useHosts(app, mode);
  const [hostPick, setHostPick] = useState<HostIndex | null>(null);
  const active = hosts?.hosts?.find((h) => h.active)?.index;
  const host: HostIndex = hostPick ?? (isHostIndex(active) ? active : 0);
  const knob = useKnob(app, mode, profile === "linked" ? LAYER_LINKED : LAYER_BASE, report);
  const save = useSaver(report);
  const [colour, setColour] = useState<BodyColour>(savedColour);

  const reset = async () => {
    await save(async () => {
      await resetAll(mode, app.state.connection, knob?.backend ?? null);
      await korobar.reload();
      km.reload();
      knob?.reload();
    });
  };
  useEffect(() => localStorage.setItem(DEMO_KEYS.body, colour), [colour]);

  useEffect(() => {
    if (DEMO) void startDemo();
  }, [startDemo]);

  const live = mode !== "none";
  const deviceName = mode === "demo" ? "見本" : (app.state.deviceInfo?.name ?? "KOROBAR");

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
            <span className={`chip ${mode}`}>
              <span className="dot" />
              {deviceName}
            </span>
            <button className="btn ghost" onClick={korobar.leave}>
              {mode === "demo" ? "見本を閉じる" : "切る"}
            </button>
          </div>
        )}
      </header>

      {live ? (
        <Workspace
          korobar={korobar}
          km={km}
          hosts={hosts}
          knob={knob}
          profile={profile}
          setProfile={setProfile}
          host={host}
          setHost={setHostPick}
          onReset={reset}
          colour={colour}
          setColour={setColour}
          initialPart={DEMO_PART}
        />
      ) : (
        <Welcome app={app} colour={colour} loadError={korobar.loadError} onDemo={() => void startDemo()} />
      )}
    </div>
  );
}
