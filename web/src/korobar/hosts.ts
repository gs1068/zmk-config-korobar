/*
 * パソコンやタブレットの接続先（Bluetooth の 1〜3）。 KOROBAR のファームに入っている BLE の管理（cormoran_ble・
 * zmk-module-ble-management）に頼んで、名前・つながっているか・切り替え・消去を扱う。
 * 4 番目より後ろは使わない（KOROBAR の接続先は 3 つ・korobar の policy.operation）。
 */
import { Request, Response } from "../proto/cormoran/zmk/ble_management/ble_management";
import { fakeLatency } from "./demoStore";
import { customRpc, ensure } from "./rpc";
import type { StudioApp } from "./types";

const BLE_SUBSYSTEM = "cormoran_ble";
const HOST_COUNT = 3;
/* 名前の長さの上限（ZMK の BT の名前の長さ） */
export const HOST_NAME_MAX = 31;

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

/* 接続先の様子を短い言葉で。 選んでいない・組んだ相手がいるがつながっていないときは空 */
export function hostStateLabel(h: Pick<Host, "open" | "active" | "connected">): string {
  if (h.open) return h.active ? "つなぐ相手を待っている" : "空き";
  if (h.connected) return "つながっている";
  return h.active ? "相手を探している" : "";
}

export function deviceHosts(app: StudioApp): HostsBackend | null {
  const rpc = customRpc(app, BLE_SUBSYSTEM, { Request, Response });
  if (!rpc) return null;
  return {
    async list() {
      const r = await rpc.call({ getProfiles: {} });
      return (r.getProfiles?.profiles ?? [])
        .filter((p) => p.index < HOST_COUNT)
        .map((p) => ({ index: p.index, name: p.name, open: p.isOpen, active: p.isActive, connected: p.isConnected }));
    },
    async select(index) {
      ensure((await rpc.call({ switchProfile: { index } })).switchProfile?.success, "切り替えできなかった");
    },
    async forget(index) {
      ensure((await rpc.call({ unpairProfile: { index } })).unpairProfile?.success, "消去できなかった");
    },
    async rename(index, name) {
      ensure((await rpc.call({ setProfileName: { index, name } })).setProfileName?.success, "名前を変更できなかった");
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
  const wait = () => fakeLatency(150);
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
      const h = hosts[index];
      if (h) Object.assign(h, { name: "", open: true, connected: false });
    },
    async rename(index, name) {
      await wait();
      const h = hosts[index];
      if (h) h.name = name;
    },
  };
}
