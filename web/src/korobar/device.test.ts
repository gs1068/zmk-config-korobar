import type { NotificationSubscription } from "@cormoran/zmk-studio-react-hook";
import type { CustomNotification } from "@zmkfirmware/zmk-studio-ts-client/custom";
import { describe, expect, it } from "vitest";

import { Notification, SettingNotificationKind } from "../proto/cormoran/zmk/custom_settings/custom_settings";
import { deviceBackend } from "./device";
import type { StudioApp } from "./types";

const SETTINGS_INDEX = 2;
const KOROBAR_INDEX = 5;

/* 窓口の一覧と、custom の知らせを配るだけの StudioApp */
function fakeApp() {
  const listeners: { index: number; callback: (n: CustomNotification) => void }[] = [];
  const app: StudioApp = {
    state: {
      connection: {
        label: "fake",
        request_response_readable: new ReadableStream(),
        request_writable: new WritableStream(),
        notification_readable: new ReadableStream(),
        current_request: 0,
      },
    },
    findSubsystem: (identifier) => {
      if (identifier === "cormoran_custom_settings") return { index: SETTINGS_INDEX, identifier };
      if (identifier === "korobar") return { index: KOROBAR_INDEX, identifier };
      return null;
    },
    onNotification: (s: NotificationSubscription) => {
      if (s.type !== "custom") return () => undefined;
      const entry = { index: s.subsystemIndex, callback: s.callback };
      listeners.push(entry);
      return () => {
        listeners.splice(listeners.indexOf(entry), 1);
      };
    },
  };
  const send = (subsystemIndex: number, payload: Uint8Array) => {
    for (const l of listeners.filter((x) => x.index === subsystemIndex)) l.callback({ subsystemIndex, payload });
  };
  return { app, send, listeners };
}

const change = (customSubsystemIndex: number, key: string, int32Value: number) =>
  Notification.encode({
    setting: {
      kind: SettingNotificationKind.SETTING_NOTIFICATION_KIND_VALUE_UPDATED,
      setting: { customSubsystemIndex, key, hasUnsavedValue: false, value: { int32Value }, source: 0 },
    },
  }).finish();

describe("deviceBackend の知らせ", () => {
  it("KOROBAR の設定の変更だけを、範囲に丸めて渡す", () => {
    const { app, send } = fakeApp();
    const got: [string, number][] = [];
    deviceBackend(app).subscribe((key, value) => got.push([key, value]));
    send(SETTINGS_INDEX, change(KOROBAR_INDEX, "knob_accel", 60));
    send(SETTINGS_INDEX, change(KOROBAR_INDEX, "speed", 9999));
    send(SETTINGS_INDEX, change(KOROBAR_INDEX + 1, "speed", 100)); /* ほかの subsystem の設定 */
    send(SETTINGS_INDEX, change(KOROBAR_INDEX, "unknown", 1)); /* 知らない鍵 */
    send(SETTINGS_INDEX, new Uint8Array([0xff, 0xff, 0xff])); /* 読めない知らせ */
    expect(got).toEqual([
      ["knob_accel", 60],
      ["speed", 400],
    ]);
  });

  it("外すと受けない", () => {
    const { app, send, listeners } = fakeApp();
    const got: string[] = [];
    const off = deviceBackend(app).subscribe((key) => got.push(key));
    off();
    send(SETTINGS_INDEX, change(KOROBAR_INDEX, "led", 2));
    expect(got).toEqual([]);
    expect(listeners).toHaveLength(0);
  });

  it("KOROBAR の設定の窓口が無ければ投げる", () => {
    const { app } = fakeApp();
    expect(() => deviceBackend({ ...app, findSubsystem: () => null })).toThrow(/KOROBAR ではない/);
  });
});
