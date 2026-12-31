import { useEffect, useState } from "react";

import { isModifierKey, usageFromEvent } from "../korobar/hid";

/* taken は受け取る出来事だけ、keydown は押した出来事を全部（修飾キーも）既定の動きを止める */
type Prevent = "taken" | "keydown";

export function useKeyCapture(onCapture: (usage: number) => void, prevent: Prevent) {
  const [listening, setListening] = useState(false);

  useEffect(() => {
    if (!listening) return;
    const take = (e: KeyboardEvent, up: boolean) => {
      /* 押したときはほかのキー、離したときは修飾キーだけを受け取る */
      const taken = isModifierKey(e.key) === up;
      if (prevent === "keydown" ? !up : taken) e.preventDefault();
      if (!taken) return;
      const v = usageFromEvent(e);
      if (v === null) return;
      onCapture(v);
      setListening(false);
    };
    const onDown = (e: KeyboardEvent) => take(e, false);
    const onUp = (e: KeyboardEvent) => take(e, true);
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    return () => {
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [listening, onCapture, prevent]);

  return { listening, toggle: () => setListening((x) => !x) };
}
