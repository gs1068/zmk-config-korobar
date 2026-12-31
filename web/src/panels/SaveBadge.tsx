import type { SaveState } from "../korobar/useKorobar";

/* 変えるとすぐ KOROBAR に残す。 保存の押し忘れが無いので、保存のボタンは置かない */
export function SaveBadge({ state }: { state: SaveState }) {
  if (state.kind === "saving") return <span className="save saving">保存中…</span>;
  if (state.kind === "error")
    return (
      <span className="save error" title={state.message}>
        保存できなかった
      </span>
    );
  /* 保存のたびに作り直し、しばらく明るく出してから薄くする（index.css の save-fresh） */
  if (state.kind === "saved")
    return (
      <span key={state.at} className="save saved fresh">
        ✓ KOROBAR に保存済み
      </span>
    );
  return <span className="save idle">変えるとすぐ保存されます</span>;
}
