import { describe, expect, it } from "vitest";

import { isPartId, PARTS, roleOf } from "./parts";
import { ORIENT } from "./settings";

const KEYS = [0, 1, 2, 3, 4, 5, 6, 7];

describe("roleOf", () => {
  it("横置き・右手はそのまま", () => {
    expect(KEYS.map((k) => roleOf(ORIENT.RIGHT, k))).toEqual(KEYS);
  });
  it("横置き・左手は左右と手前・奥が入れ替わる", () => {
    expect(KEYS.map((k) => roleOf(ORIENT.LEFT, k))).toEqual([1, 0, 4, 5, 2, 3, 7, 6]);
  });
  it("縦置きは両側とも手前の役割", () => {
    expect(KEYS.map((k) => roleOf(ORIENT.VERTICAL, k))).toEqual([0, 1, 2, 3, 2, 3, 6, 7]);
  });
  it("知らない置き方はそのまま・表の外のキーもそのまま", () => {
    expect(KEYS.map((k) => roleOf(9, k))).toEqual(KEYS);
    expect(roleOf(ORIENT.LEFT, 12)).toBe(12);
  });
});

describe("PARTS", () => {
  it("id と鍵がそろい、キー位置は 0〜7 を 1 つずつ", () => {
    for (const [id, part] of Object.entries(PARTS)) expect(part.id).toBe(id);
    const keys = Object.values(PARTS).flatMap((p) => (p.key === undefined ? [] : [p.key]));
    expect([...keys].sort()).toEqual(KEYS);
  });
  it("isPartId", () => {
    expect(isPartId("ball")).toBe(true);
    expect(isPartId("toString")).toBe(false);
    expect(isPartId("")).toBe(false);
  });
});
