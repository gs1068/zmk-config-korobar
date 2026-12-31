import { useEffect, useRef, useState } from "react";

import { type Host, HOST_NAME_MAX, hostStateLabel } from "../korobar/hosts";
import type { HostsState } from "../korobar/useHosts";
import { Section } from "./controls";

/* 接続先 1〜3。 名前を見て、押して切り替える・消す。 名前は押すと書き換えられる */
export function HostsSection({ hosts }: { hosts: HostsState }) {
  return (
    <Section
      title="接続先"
      note="本体では、設定の層で左クリックを押すたびに 1 → 2 → 3 と切り替わります。キーボードの子機のときは、キーボードで切り替えると KOROBAR もついてきます。"
    >
      {hosts.error && <p className="error">{hosts.error}</p>}
      <ul className="host-list">
        {(hosts.hosts ?? []).map((h) => (
          <HostRow key={h.index} host={h} hosts={hosts} />
        ))}
      </ul>
    </Section>
  );
}

function HostRow({ host, hosts }: { host: Host; hosts: HostsState }) {
  const { index, name, open, active, connected } = host;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  /* 書き換え始めたら入力欄に移る（jsx-a11y が autoFocus を止めるので ref で） */
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);
  const state = hostStateLabel(host);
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
              maxLength={HOST_NAME_MAX}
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
