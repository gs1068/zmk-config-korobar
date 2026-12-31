import { useCallback } from "react";

import { errorMessage, type ReportSave } from "./types";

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
