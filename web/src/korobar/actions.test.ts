import { describe, expect, it } from "vitest";

import { type Ctx, groupsOf, TABS } from "./actions";
import type { Behavior } from "./keymap";

const nil = [{ name: "", nil: {} }];
const behavior = (id: number, displayName: string): Behavior => ({
  id,
  displayName,
  metadata: [{ param1: nil, param2: nil }],
});
const BEHAVIORS = ["Key Press", "Mouse Key Press", "drag_lock", "Toggle Layer", "Bluetooth"].map((n, i) =>
  behavior(i + 1, n),
);
const ctx = (os: Ctx["os"]): Ctx => ({
  behaviors: BEHAVIORS,
  keymap: {
    availableLayers: 0,
    maxLayerNameLength: 0,
    layers: [
      { id: 0, name: "基本", bindings: [] },
      { id: 3, name: "", bindings: [] },
    ],
  },
  os,
});
const items = (tab: Parameters<typeof groupsOf>[0], os: Ctx["os"]) => groupsOf(tab, ctx(os)).flatMap((g) => g.items);
const sub = (tab: Parameters<typeof groupsOf>[0], os: Ctx["os"], label: string) =>
  items(tab, os).find((a) => a.label === label)?.sub;

describe("groupsOf", () => {
  it("TABS の id は重ならない", () => {
    expect(new Set(TABS.map((t) => t.id)).size).toBe(TABS.length);
  });
  it("ショートカットの書き方は Mac は記号を続け、Windows は + でつなぐ", () => {
    expect(sub("shortcut", "mac", "やり直す")).toBe("⇧⌘Z");
    expect(sub("shortcut", "win", "やり直す")).toBe("Ctrl+Y");
    expect(sub("shortcut", "win", "書式なしで貼り付け")).toBe("Ctrl+Shift+V");
    expect(sub("shortcut", "win", "読み込み直す")).toBe("F5");
    expect(sub("shortcut", "mac", "音声入力")).toBe("F18（アプリで割り当て）");
  });
  it("よく使うはマウスのボタン 5 つと、ショートカットと同じ組", () => {
    const common = items("common", "win");
    expect(common.slice(0, 5).map((a) => a.label)).toEqual(["左クリック", "右クリック", "中クリック", "戻る", "進む"]);
    expect(common.map((a) => a.label)).not.toContain("ドラッグロック");
    const copy = common.find((a) => a.label === "コピー");
    expect(copy?.binding).toEqual(items("shortcut", "win").find((a) => a.label === "コピー")?.binding);
    expect(sub("common", "mac", "スクリーンショット（範囲）")).toBe(sub("shortcut", "mac", "範囲を撮る"));
  });
  it("マウスのタブにはドラッグロック", () => {
    expect(items("mouse", "win").map((a) => a.label)).toContain("ドラッグロック");
  });
  it("層のタブはファームにある種類だけ・名前の無い層は番号", () => {
    const g = groupsOf("layer", ctx("win"));
    expect(g.map((x) => x.group)).toEqual(["押すたびに入る・出る"]);
    expect(g[0]?.items.map((a) => a.label)).toEqual(["基本", "層 3"]);
  });
  it("本体のタブは behavior のある札だけ", () => {
    expect(items("device", "win").map((a) => a.label)).toEqual([
      "接続先 1",
      "接続先 2",
      "接続先 3",
      "次の接続先",
      "今の接続先を消す",
    ]);
  });
  it("キーボードとすべては別の欄", () => {
    expect(groupsOf("keyboard", ctx("win"))).toEqual([]);
    expect(groupsOf("all", ctx("win"))).toEqual([]);
  });
});
