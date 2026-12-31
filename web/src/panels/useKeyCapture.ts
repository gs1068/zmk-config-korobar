import { useEffect, useState } from "react";

import { isModifierKey, usageFromEvent } from "../korobar/hid";

/*
 * ブラウザの既定の動き（ショートカット）を止めるキーの出来事。
 *   taken    受け取る出来事だけ（ほかのキーを押した・修飾キーを離した）
 *   keydown  押した出来事は全部（修飾キーを押し始めたときも）。 離した出来事は止めない
 */
type Prevent = "taken" | "keydown";

/*
 * 自分のキーボードで押したキーを ZMK の値にして受け取る。 修飾キーだけを押している間は待ち、
 * ほかのキーを押したらそのキー（修飾付き）、修飾キーを離したら修飾キーそのものにする。 受け取ったら待つのをやめる。
 */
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
