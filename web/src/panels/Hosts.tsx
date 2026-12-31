import { useEffect, useRef, useState } from "react";

import type { useHosts } from "../korobar/useHosts";
import { Section } from "./controls";

type Hosts = NonNullable<ReturnType<typeof useHosts>>;

/* 接続先 1〜3。 名前を見て、押して切り替える・消す。 名前は押すと書き換えられる */
export function HostsSection({ hosts }: { hosts: Hosts }) {
  return (
    <Section
      title="接続先"
      note="本体では、設定の層で左クリックを押すたびに 1 → 2 → 3 と切り替わります。キーボードの子機のときは、キーボードで切り替えると KOROBAR もついてきます。"
    >
      {hosts.error && <p className="error">{hosts.error}</p>}
      <ul className="host-list">
        {(hosts.hosts ?? []).map((h) => (
          <HostRow
            key={h.index}
            index={h.index}
            name={h.name}
            open={h.open}
            active={h.active}
            connected={h.connected}
            hosts={hosts}
          />
        ))}
      </ul>
    </Section>
  );
}

interface RowProps {
  index: number;
  name: string;
  open: boolean;
  active: boolean;
  connected: boolean;
  hosts: Hosts;
}

function HostRow({ index, name, open, active, connected, hosts }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);
  const state = open
    ? active
      ? "つなぐ相手を待っている"
      : "空き"
    : connected
      ? "つながっている"
      : active
        ? "相手を探している"
        : "";
  const commit = () => {
    setEditing(false);
    if (draft.trim() !== name) void hosts.rename(index, draft.trim());
  };
  return (
    <li className={`host${active ? " on" : ""}`}>
      <button
        className="host-main"
        onClick={() => void hosts.select(index)}
        disabled={active}
        title="この接続先に切り替える"
      >
        <span className="host-num">{index + 1}</span>
        <span className="host-text">
          {editing ? (
            <input
              className="host-name-input"
              value={draft}
              ref={input}
              maxLength={31}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") setEditing(false);
              }}
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className="host-name">{open ? "未使用" : name || `接続先 ${index + 1}`}</span>
          )}
          {state && <span className={`host-state${connected ? " live" : ""}`}>{state}</span>}
        </span>
      </button>
      {!open && (
        <span className="host-actions">
          <button
            className="link-btn"
            onClick={() => {
              setDraft(name);
              setEditing(true);
            }}
          >
            名前
          </button>
          <button
            className="link-btn danger"
            onClick={() => {
              if (window.confirm(`接続先 ${index + 1}（${name || "名前なし"}）との組を消します。よろしいですか？`)) {
                void hosts.forget(index);
              }
            }}
          >
            消す
          </button>
        </span>
      )}
    </li>
  );
}
