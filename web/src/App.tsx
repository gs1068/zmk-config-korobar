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

/* ?demo で見本を開く（?demo&part=ball で玉を選んだ状態）。 人に見本を見せるとき用 */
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
  /* どのつなぎ方の振る舞いを見ているか。 設定の値と、割り当てを書く層（基本 / KB接続時）が切り替わる */
  const [profile, setProfile] = useState<Profile>("direct");
  const km = useKeymap(app, mode, report);
  const hosts = useHosts(app, mode);
  /* 直接のとき、どの接続先の設定を見ているか。 選ぶまではいまの接続先 */
  const [hostPick, setHostPick] = useState<HostIndex | null>(null);
  const active = hosts?.hosts?.find((h) => h.active)?.index;
  const host: HostIndex = hostPick ?? (isHostIndex(active) ? active : 0);
  /* つまみの割り当ては、いまのつなぎ方の層に書く */
  const knob = useKnob(app, mode, profile === "linked" ? LAYER_LINKED : LAYER_BASE, report);
  const save = useSaver(report);
  const [colour, setColour] = useState<BodyColour>(savedColour);

  /* 割り当て・つまみ・KOROBAR の設定を出荷時に戻して、読み直す */
  const reset = async () => {
    await save(async () => {
      await resetAll(mode, app.state.connection, knob?.backend ?? null);
      await korobar.reload();
      km.reload();
      knob?.reload();
    });
  };
  useEffect(() => localStorage.setItem(DEMO_KEYS.body, colour), [colour]);

  /* 開いたときに 1 回だけ（startDemo は作り直されない） */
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
