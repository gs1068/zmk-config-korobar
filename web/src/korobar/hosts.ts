/*
 * パソコンやタブレットの接続先（Bluetooth の 1〜3）。 KOROBAR のファームに入っている BLE の管理（cormoran_ble・
 * zmk-module-ble-management）に頼んで、名前・つながっているか・切り替え・消去を扱う。
 * 4 番目より後ろは使わない（KOROBAR の接続先は 3 つ・korobar の policy.operation）。
 */
import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { ZMKCustomSubsystem } from "@cormoran/zmk-studio-react-hook";

import { Request, Response } from "../proto/cormoran/zmk/ble_management/ble_management";

const HOST_COUNT = 3;

export interface Host {
  index: number;
  name: string;
  /* 組んだ相手がいない（空き） */
  open: boolean;
  /* いま選んでいる接続先 */
  active: boolean;
  connected: boolean;
}

export interface HostsBackend {
  list(): Promise<Host[]>;
  select(index: number): Promise<void>;
  forget(index: number): Promise<void>;
  rename(index: number, name: string): Promise<void>;
}

export function deviceHosts(app: UseZMKAppReturn): HostsBackend | null {
  const sub = app.findSubsystem("cormoran_ble");
  const connection = app.state.connection;
  if (!sub || !connection) return null;
  const service = new ZMKCustomSubsystem(connection, sub.index);
  const call = async (request: Request): Promise<Response> => {
    const payload = await service.callRPC(Request.encode(request).finish());
    if (!payload) throw new Error("KOROBAR から返事が無い");
    const r = Response.decode(payload);
    if (r.error) throw new Error(r.error.message);
    return r;
  };
  const ok = (done: boolean | undefined, what: string) => {
    if (!done) throw new Error(`${what}できなかった`);
  };
  return {
    async list() {
      const r = await call({ getProfiles: {} });
      return (r.getProfiles?.profiles ?? [])
        .filter((p) => p.index < HOST_COUNT)
        .map((p) => ({ index: p.index, name: p.name, open: p.isOpen, active: p.isActive, connected: p.isConnected }));
    },
    async select(index) {
      ok((await call({ switchProfile: { index } })).switchProfile?.success, "切り替え");
    },
    async forget(index) {
      ok((await call({ unpairProfile: { index } })).unpairProfile?.success, "消去");
    },
    async rename(index, name) {
      ok((await call({ setProfileName: { index, name } })).setProfileName?.success, "名前を変更");
    },
  };
}

/* 機器が無くても触れる見本 */
export function demoHosts(): HostsBackend {
  const hosts: Host[] = [
    { index: 0, name: "MacBook", open: false, active: true, connected: true },
    { index: 1, name: "iPad", open: false, active: false, connected: false },
    { index: 2, name: "", open: true, active: false, connected: false },
  ];
  const wait = () => new Promise((r) => setTimeout(r, 150));
  return {
    async list() {
      await wait();
      return hosts.map((h) => ({ ...h }));
    },
    async select(index) {
      await wait();
      for (const h of hosts) {
        h.active = h.index === index;
        h.connected = h.active && !h.open;
      }
    },
    async forget(index) {
      await wait();
      Object.assign(hosts[index] ?? {}, { name: "", open: true, connected: false });
    },
    async rename(index, name) {
      await wait();
      Object.assign(hosts[index] ?? {}, { name });
    },
  };
}
