import type { SaveState } from "../korobar/types";

export function SaveBadge({ state }: { state: SaveState }) {
  if (state.kind === "saving") return <span className="save saving">保存中…</span>;
  if (state.kind === "error")
    return (
      <span className="save error" title={state.message}>
        保存できなかった
      </span>
    );
  /* key で作り直して、明るく出してから薄くするアニメーションをやり直す */
  if (state.kind === "saved")
    return (
      <span key={state.at} className="save saved fresh">
        ✓ KOROBAR に保存済み
      </span>
    );
  return <span className="save idle">変えるとすぐ保存されます</span>;
}
