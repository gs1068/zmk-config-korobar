import { useCallback, useEffect, useState } from "react";

import { errorMessage } from "./types";

export interface Resource<T> {
  /* 読めた値。 まだ読めていない・相手が替わった直後は null */
  value: T | null;
  /* 最後に読んだときの失敗 */
  error: string | null;
  /* 読み直す（読めるまでは前の値を出したまま） */
  reload: () => void;
  /* 書く前に、出している値を先に替える */
  update: (f: (value: T | null) => T | null) => void;
}

interface Held<T> {
  from: () => Promise<T>;
  value: T | null;
  error: string | null;
}

/*
 * 読み書きの相手から値を読んで持つ。 load は相手（と読む所）が替わったときだけ作り直す関数で、読んだ値は
 * どの load で読んだかと一緒に持つ。 load が替わったら古い値は出さず、遅れて届いた古い返事は捨てる。
 * pollMs を渡すと、その間隔で読み直す。
 */
export function useResource<T>(load: (() => Promise<T>) | null, pollMs?: number): Resource<T> {
  const [held, setHeld] = useState<Held<T> | null>(null);
  /* 数を進めると読み直す */
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!load) return;
    let live = true;
    const run = () =>
      load().then(
        (value) => {
          if (live) setHeld({ from: load, value, error: null });
        },
        (e: unknown) => {
          if (live) setHeld((h) => ({ from: load, value: h?.from === load ? h.value : null, error: errorMessage(e) }));
        },
      );
    void run();
    const timer = pollMs === undefined ? undefined : setInterval(() => void run(), pollMs);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [load, nonce, pollMs]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const update = useCallback(
    (f: (value: T | null) => T | null) => {
      if (load) setHeld((h) => ({ from: load, value: f(h?.from === load ? h.value : null), error: null }));
    },
    [load],
  );

  const mine = load && held?.from === load ? held : null;
  return { value: mine?.value ?? null, error: mine?.error ?? null, reload, update };
}
