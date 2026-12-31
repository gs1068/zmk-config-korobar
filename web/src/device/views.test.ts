import { describe, expect, it } from "vitest";

import { viewOf } from "./views";

describe("viewOf", () => {
  it("選んだ所がある面", () => {
    expect(viewOf(null)).toBe("home");
    expect(viewOf("ball")).toBe("top");
    expect(viewOf("knob")).toBe("top");
    expect(viewOf("left_click")).toBe("top");
    expect(viewOf("near_left")).toBe("near");
    expect(viewOf("forward")).toBe("near");
    expect(viewOf("far_right")).toBe("far");
    expect(viewOf("back")).toBe("far");
  });
});
