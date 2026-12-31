import { useCallback, useEffect, useState } from "react";

import { errorMessage } from "./types";

export interface Resource<T> {
  value: T | null;
  error: string | null;
  reload: () => void;
  update: (f: (value: T | null) => T | null) => void;
}

interface Held<T> {
  from: () => Promise<T>;
  value: T | null;
  error: string | null;
}

/* load が替わったら古い値は出さず、遅れて届いた古い返事は捨てる */
export function useResource<T>(load: (() => Promise<T>) | null, pollMs?: number): Resource<T> {
  const [held, setHeld] = useState<Held<T> | null>(null);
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
