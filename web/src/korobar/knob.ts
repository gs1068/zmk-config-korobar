/*
 * つまみの割り当て（回したときの動き）。 KOROBAR のつまみは ZMK の runtime sensor rotate なので、層ごとに
 * 右へ回す・左へ回すの割り当てを書き換えられる（cormoran_rsr）。 書いていない層はファームの値（スクロール）。
 * ページでは、よく使う組（スクロール・音量など）から選ぶ。
 */
import type { UseZMKAppReturn } from "@cormoran/zmk-studio-react-hook";
import { ZMKCustomSubsystem } from "@cormoran/zmk-studio-react-hook";

import { Request, Response } from "../proto/cormoran/rsr/custom";
import { type Ctx, kpBinding, sameBinding } from "./actions";
import { encodeUsage, PAGE_CONSUMER } from "./hid";
import type { BehaviorBinding } from "./keymap";

export interface KnobBinding {
  cw: BehaviorBinding;
  ccw: BehaviorBinding;
}

/* 何も書いていない（ファームの値を使う） */
export const KNOB_DEFAULT: KnobBinding = {
  cw: { behaviorId: 0, param1: 0, param2: 0 },
  ccw: { behaviorId: 0, param1: 0, param2: 0 },
};

export interface KnobPreset {
  label: string;
  sub: string;
  value: KnobBinding;
}

const SCRL = 10; /* ZMK の SCRL_VAL */
const moveY = (v: number) => v & 0xffff;
const moveX = (v: number) => ((v & 0xffff) << 16) >>> 0;

/* 選べる組。 ファームに behavior が無い組は出さない */
export function knobPresets(ctx: Ctx): KnobPreset[] {
  const find = (n: string) => ctx.behaviors.find((b) => b.displayName === n);
  const msc = find("Mouse Scroll");
  const kp = find("Key Press");
  /* 出荷時はスクロール（config/korobar.keymap の wheel）。 ファームは書いていない層でもこの値を返す */
  const scroll: KnobBinding = msc
    ? {
        cw: { behaviorId: msc.id, param1: moveY(-SCRL), param2: 0 },
        ccw: { behaviorId: msc.id, param1: moveY(SCRL), param2: 0 },
      }
    : KNOB_DEFAULT;
  const out: KnobPreset[] = [{ label: "スクロール", sub: "出荷時", value: scroll }];
  const pair = (label: string, sub: string, cw: BehaviorBinding | null, ccw: BehaviorBinding | null) => {
    if (cw && ccw) out.push({ label, sub, value: { cw, ccw } });
  };
  if (msc) {
    pair(
      "横スクロール",
      "右へ回すと右へ",
      { behaviorId: msc.id, param1: moveX(SCRL), param2: 0 },
      {
        behaviorId: msc.id,
        param1: moveX(-SCRL),
        param2: 0,
      },
    );
  }
  if (kp) {
    const cons = (id: number) => ({
      behaviorId: kp.id,
      param1: encodeUsage({ page: PAGE_CONSUMER, id, mods: 0 }),
      param2: 0,
    });
    pair("音量", "右へ回すと大きく", cons(0xe9), cons(0xea));
    pair("画面の明るさ", "右へ回すと明るく", cons(0x6f), cons(0x70));
  }
  const zoomIn = find("zoom_in");
  const zoomOut = find("zoom_out");
  if (zoomIn && zoomOut) {
    pair(
      "ズーム",
      "Ctrl＋ホイール",
      { behaviorId: zoomOut.id, param1: 0, param2: 0 },
      {
        behaviorId: zoomIn.id,
        param1: 0,
        param2: 0,
      },
    );
  }
  const mac = ctx.os === "mac";
  pair(
    "タブを切り替え",
    mac ? "⌃⇥ / ⌃⇧⇥" : "Ctrl+Tab / Ctrl+Shift+Tab",
    kpBinding(ctx, "Tab", 0x01),
    kpBinding(ctx, "Tab", 0x03),
  );
  pair(
    "元に戻す・やり直す",
    mac ? "右へ ⌘⇧Z・左へ ⌘Z" : "右へ Ctrl+Y・左へ Ctrl+Z",
    mac ? kpBinding(ctx, "KeyZ", 0x0a) : kpBinding(ctx, "KeyY", 0x01),
    kpBinding(ctx, "KeyZ", mac ? 0x08 : 0x01),
  );
  return out;
}

const sameKnob = (a: KnobBinding, b: KnobBinding) => sameBinding(a.cw, b.cw) && sameBinding(a.ccw, b.ccw);

/* いまの割り当てに当たる組。 何も書いていない（見本の初め）なら出荷時の組 */
export function presetOf(presets: KnobPreset[], value: KnobBinding): KnobPreset | undefined {
  return presets.find((p) => sameKnob(p.value, value)) ?? (value.cw.behaviorId === 0 ? presets[0] : undefined);
}

export interface KnobBackend {
  get(layer: number): Promise<KnobBinding>;
  set(layer: number, value: KnobBinding): Promise<void>;
}

export function deviceKnob(app: UseZMKAppReturn): KnobBackend | null {
  const sub = app.findSubsystem("cormoran_rsr");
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
  const toProto = (b: BehaviorBinding) => ({ behaviorId: b.behaviorId, param1: b.param1, param2: b.param2, tapMs: 0 });
  return {
    async get(layer) {
      const r = await call({ getAllLayerBindings: { sensorIndex: 0 } });
      const l = r.getAllLayerBindings?.bindings.find((x) => x.layer === layer);
      const of = (b: { behaviorId: number; param1: number; param2: number } | undefined) =>
        b ? { behaviorId: b.behaviorId, param1: b.param1, param2: b.param2 } : KNOB_DEFAULT.cw;
      return l ? { cw: of(l.cwBinding), ccw: of(l.ccwBinding) } : KNOB_DEFAULT;
    },
    async set(layer, value) {
      const a = await call({ setLayerCwBinding: { sensorIndex: 0, layer, binding: toProto(value.cw) } });
      if (!a.setLayerCwBinding?.success) throw new Error("つまみの割り当てを書けなかった");
      const b = await call({ setLayerCcwBinding: { sensorIndex: 0, layer, binding: toProto(value.ccw) } });
      if (!b.setLayerCcwBinding?.success) throw new Error("つまみの割り当てを書けなかった");
    },
  };
}

export function demoKnob(): KnobBackend {
  const STORE = "korobar-demo-knob";
  const load = (): Record<number, KnobBinding> => {
    try {
      return JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<number, KnobBinding>;
    } catch {
      return {};
    }
  };
  return {
    get(layer) {
      return Promise.resolve(load()[layer] ?? KNOB_DEFAULT);
    },
    async set(layer, value) {
      localStorage.setItem(STORE, JSON.stringify({ ...load(), [layer]: value }));
      await new Promise((r) => setTimeout(r, 120));
    },
  };
}
