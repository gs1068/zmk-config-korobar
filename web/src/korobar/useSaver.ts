import { useCallback } from "react";

import { errorMessage, type ReportSave } from "./types";

/*
 * 書く仕事を包み、保存の札を「保存中 → 保存済み / 保存できなかった」と進める。
 * 書けたかを返す（書けなかったら呼ぶ側が値を戻す）。
 */
export function useSaver(report: ReportSave): (task: () => Promise<void>) => Promise<boolean> {
  return useCallback(
    async (task: () => Promise<void>) => {
      report({ kind: "saving" });
      try {
        await task();
        report({ kind: "saved", at: Date.now() });
        return true;
      } catch (e) {
        report({ kind: "error", message: errorMessage(e) });
        return false;
      }
    },
    [report],
  );
}
