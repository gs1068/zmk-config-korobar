/*
 * つまみの割り当て（回したときの動き）。 KOROBAR のつまみは ZMK の runtime sensor rotate なので、層ごとに
 * 右へ回す・左へ回すの割り当てを書き換えられる（cormoran_rsr）。 書いていない層はファームの値（スクロール）。
 * ページでは、よく使う組（スクロール・音量など）から選ぶ。
 */
import { Request, Response } from "../proto/cormoran/rsr/custom";
import { consumer, type Ctx, kp, sameBinding } from "./actions";
import { DEMO_KEYS, fakeLatency, isRecord, localStore } from "./demoStore";
import { CONSUMER, MOD } from "./hid";
import { BEHAVIOR, type BehaviorBinding, findBehavior, isBinding } from "./keymap";
import { customRpc, ensure } from "./rpc";
import type { StudioApp } from "./types";

const RSR_SUBSYSTEM = "cormoran_rsr";
/* KOROBAR のつまみ（センサーの 0 番） */
const SENSOR = 0;

export interface KnobBinding {
  cw: BehaviorBinding;
  ccw: BehaviorBinding;
}

const UNSET: BehaviorBinding = { behaviorId: 0, param1: 0, param2: 0 };

/* 何も書いていない（ファームの値を使う） */
export const KNOB_DEFAULT: KnobBinding = { cw: UNSET, ccw: UNSET };

export interface KnobPreset {
  label: string;
  sub: string;
  value: KnobBinding;
}

const SCRL = 10; /* ZMK の SCRL_VAL */
/* &msc の引数。 縦は下位 16 ビット、横は上位 16 ビットに、符号付き 16 ビットで入れる */
const moveY = (v: number) => v & 0xffff;
const moveX = (v: number) => ((v & 0xffff) << 16) >>> 0;

/* 選べる組。 ファームに behavior が無い組は出さない */
export function knobPresets(ctx: Ctx): KnobPreset[] {
  const msc = findBehavior(ctx.behaviors, BEHAVIOR.MOUSE_SCROLL);
  const scrollBy = (param1: number): BehaviorBinding | null => (msc ? { behaviorId: msc.id, param1, param2: 0 } : null);
  const zoomIn = findBehavior(ctx.behaviors, BEHAVIOR.ZOOM_IN);
  const zoomOut = findBehavior(ctx.behaviors, BEHAVIOR.ZOOM_OUT);
  const bare = (b: { id: number } | undefined): BehaviorBinding | null =>
    b ? { behaviorId: b.id, param1: 0, param2: 0 } : null;

  /* 出荷時はスクロール（config/korobar.keymap の wheel）。 ファームは書いていない層でもこの値を返す */
  const scrollCw = scrollBy(moveY(-SCRL));
  const scrollCcw = scrollBy(moveY(SCRL));
  const scroll: KnobBinding = scrollCw && scrollCcw ? { cw: scrollCw, ccw: scrollCcw } : KNOB_DEFAULT;
  const out: KnobPreset[] = [{ label: "スクロール", sub: "出荷時", value: scroll }];
  const pair = (label: string, sub: string, cw: BehaviorBinding | null, ccw: BehaviorBinding | null) => {
    if (cw && ccw) out.push({ label, sub, value: { cw, ccw } });
  };
  pair("横スクロール", "右へ回すと右へ", scrollBy(moveX(SCRL)), scrollBy(moveX(-SCRL)));
  pair("音量", "右へ回すと大きく", consumer(ctx, CONSUMER.VOLUME_UP), consumer(ctx, CONSUMER.VOLUME_DOWN));
  pair(
    "画面の明るさ",
    "右へ回すと明るく",
    consumer(ctx, CONSUMER.BRIGHTNESS_UP),
    consumer(ctx, CONSUMER.BRIGHTNESS_DOWN),
  );
  /* 右へ回すとズームアウト（Ctrl＋ホイールの下と同じ向き） */
  pair("ズーム", "Ctrl＋ホイール", bare(zoomOut), bare(zoomIn));
  const mac = ctx.os === "mac";
  const { LCTRL, LSHIFT, LGUI } = MOD;
  pair(
    "タブを切り替え",
    mac ? "⌃⇥ / ⌃⇧⇥" : "Ctrl+Tab / Ctrl+Shift+Tab",
    kp(ctx, "Tab", LCTRL),
    kp(ctx, "Tab", LCTRL | LSHIFT),
  );
  pair(
    "元に戻す・やり直す",
    mac ? "右へ ⌘⇧Z・左へ ⌘Z" : "右へ Ctrl+Y・左へ Ctrl+Z",
    mac ? kp(ctx, "KeyZ", LGUI | LSHIFT) : kp(ctx, "KeyY", LCTRL),
    kp(ctx, "KeyZ", mac ? LGUI : LCTRL),
  );
  return out;
}

export function sameKnob(a: KnobBinding, b: KnobBinding): boolean {
  return sameBinding(a.cw, b.cw) && sameBinding(a.ccw, b.ccw);
}

/* 出荷時のスクロール（&msc SCRL_DOWN / SCRL_UP）か */
export function isScroll(k: KnobBinding): boolean {
  return k.cw.param1 === moveY(-SCRL) && k.ccw.param1 === moveY(SCRL);
}

/* いまの割り当てに当たる組。 何も書いていない（見本の初め）なら出荷時の組 */
export function presetOf(presets: readonly KnobPreset[], value: KnobBinding): KnobPreset | undefined {
  return presets.find((p) => sameKnob(p.value, value)) ?? (value.cw.behaviorId === 0 ? presets[0] : undefined);
}

export interface KnobBackend {
  get(layer: number): Promise<KnobBinding>;
  set(layer: number, value: KnobBinding): Promise<void>;
}

export function deviceKnob(app: StudioApp): KnobBackend | null {
  const rpc = customRpc(app, RSR_SUBSYSTEM, { Request, Response });
  if (!rpc) return null;
  const toProto = (b: BehaviorBinding) => ({ behaviorId: b.behaviorId, param1: b.param1, param2: b.param2, tapMs: 0 });
  const of = (b: BehaviorBinding | undefined): BehaviorBinding =>
    b ? { behaviorId: b.behaviorId, param1: b.param1, param2: b.param2 } : UNSET;
  const FAILED = "つまみの割り当てを書けなかった";
  return {
    async get(layer) {
      const r = await rpc.call({ getAllLayerBindings: { sensorIndex: SENSOR } });
      const l = r.getAllLayerBindings?.bindings.find((x) => x.layer === layer);
      return l ? { cw: of(l.cwBinding), ccw: of(l.ccwBinding) } : KNOB_DEFAULT;
    },
    async set(layer, value) {
      const cw = await rpc.call({ setLayerCwBinding: { sensorIndex: SENSOR, layer, binding: toProto(value.cw) } });
      ensure(cw.setLayerCwBinding?.success, FAILED);
      const ccw = await rpc.call({ setLayerCcwBinding: { sensorIndex: SENSOR, layer, binding: toProto(value.ccw) } });
      ensure(ccw.setLayerCcwBinding?.success, FAILED);
    },
  };
}

function isKnobBinding(x: unknown): x is KnobBinding {
  return isRecord(x) && isBinding(x.cw) && isBinding(x.ccw);
}

/* 残した値（層の番号 → つまみの割り当て）を読む。 形が違う層は捨てる */
function parseKnobStore(raw: unknown): Record<number, KnobBinding> | null {
  if (!isRecord(raw)) return null;
  const out: Record<number, KnobBinding> = {};
  for (const [layer, v] of Object.entries(raw)) if (isKnobBinding(v)) out[Number(layer)] = v;
  return out;
}

export function demoKnob(): KnobBackend {
  const store = localStore(DEMO_KEYS.knob, parseKnobStore, (): Record<number, KnobBinding> => ({}));
  return {
    get(layer) {
      return Promise.resolve(store.load()[layer] ?? KNOB_DEFAULT);
    },
    async set(layer, value) {
      store.save({ ...store.load(), [layer]: value });
      await fakeLatency();
    },
  };
}
