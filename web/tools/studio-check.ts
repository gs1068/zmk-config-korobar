/*
 * 設定ページの読み書きのコード（src/korobar/device.ts・keymap.ts）を、パソコンの上の KOROBAR（native_sim・
 * tests/studio）に TCP でつないで照合する。 task test:studio が 2 回呼ぶ:
 *   write   既定の値を読む → 書く → 読み直す、割り当てを書いて残す
 *   verify  立ち上げ直した KOROBAR から、書いた値と割り当てが残っているかを読む
 */
import { connect } from "node:net";

import { call_rpc, create_rpc_connection, type RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";
import type { CustomNotification } from "@zmkfirmware/zmk-studio-ts-client/custom";

import { deviceBackend } from "../src/korobar/device";
import { CONSUMER, encodeUsage, MOD, PAGE_CONSUMER, PAGE_KEYBOARD } from "../src/korobar/hid";
import { BEHAVIOR, deviceKeymap, findBehavior, LAYER_BASE, LAYER_LINKED } from "../src/korobar/keymap";
import { deviceKnob, isScroll, KNOB_DEFAULT, type KnobBinding, sameKnob } from "../src/korobar/knob";
import { convertKeymap, osOfKeymap } from "../src/korobar/os";
import { resetAll } from "../src/korobar/reset";
import { DEFAULTS, KEYS, type SettingKey } from "../src/korobar/settings";
import type { StudioApp } from "../src/korobar/types";

const phase = process.argv[2] ?? "write";
const WRITES: readonly [SettingKey, number][] = [
  ["speed", 175],
  ["h2_speed", 250],
  ["h3_precision", 20],
  ["kb_speed", 60],
  ["accel", 0],
  ["kb_drag_ms", 900],
  ["orient", 1],
  ["led", 2],
];
/* 範囲の外は端に丸めて書く（ページの clamp）。 精密モードの下限は 10 */
const CLAMPED: [SettingKey, number, number] = ["precision", 5, 10];
const KEY_POS = 4;
/* 手前の左に置く Ctrl+Shift+Z（やり直す） */
const USAGE_Z = 0x1d; /* HID のキーボードの Z */
const REDO = encodeUsage({ page: PAGE_KEYBOARD, id: USAGE_Z, mods: MOD.LCTRL | MOD.LSHIFT });
/* つまみ: 層 1（KB接続時）を音量にする（Key Press の id は読んでから入れる） */
const consumerKey = (kp: number, id: number) => ({
  behaviorId: kp,
  param1: encodeUsage({ page: PAGE_CONSUMER, id, mods: 0 }),
  param2: 0,
});
const volume = (kp: number): KnobBinding => ({
  cw: consumerKey(kp, CONSUMER.VOLUME_UP),
  ccw: consumerKey(kp, CONSUMER.VOLUME_DOWN),
});

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
}

function open(): Promise<RpcConnection> {
  return new Promise((resolve, reject) => {
    const sock = connect(7777, "127.0.0.1", () => {
      const readable = new ReadableStream<Uint8Array>({
        start(c) {
          sock.on("data", (d: Buffer) => c.enqueue(new Uint8Array(d)));
          sock.on("end", () => c.close());
        },
      });
      const writable = new WritableStream<Uint8Array>({
        write(chunk) {
          return new Promise((r) => sock.write(chunk, () => r()));
        },
      });
      resolve(
        create_rpc_connection({ label: "native_sim", abortController: new AbortController(), readable, writable }),
      );
    });
    sock.on("error", reject);
  });
}

type CustomListener = (n: CustomNotification) => void;

/* ページの useZMKApp が返すもののうち、読み書きが使う分（StudioApp）を作る。 知らせは useZMKApp と同じく
   notification_readable を読み続け、custom の知らせを購読した相手へ配る */
async function appOf(connection: RpcConnection): Promise<StudioApp> {
  const list = (await call_rpc(connection, { custom: { listCustomSubsystems: {} } })).custom?.listCustomSubsystems;
  const subsystems = list?.subsystems ?? [];
  const listeners = new Map<number, Set<CustomListener>>();
  void (async () => {
    const reader = connection.notification_readable.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      const n = value.custom?.customNotification;
      if (n) listeners.get(n.subsystemIndex)?.forEach((cb) => cb(n));
    }
  })();
  return {
    state: { connection },
    findSubsystem: (id: string) => {
      const s = subsystems.find((x) => x.identifier === id);
      return s ? { index: s.index, identifier: s.identifier } : null;
    },
    onNotification: (subscription) => {
      /* core と keymap の知らせは使わない */
      if (subscription.type !== "custom") return () => undefined;
      const { subsystemIndex, callback } = subscription;
      const set = listeners.get(subsystemIndex) ?? new Set<CustomListener>();
      set.add(callback);
      listeners.set(subsystemIndex, set);
      return () => {
        set.delete(callback);
      };
    },
  };
}

type Settings = ReturnType<typeof deviceBackend>;
type KeymapRpc = ReturnType<typeof deviceKeymap>;

/* 既定の値を読む → 書く → 読み直す */
async function writeSettings(settings: Settings) {
  const before = await settings.readAll();
  const diff = KEYS.filter((k) => before[k] !== DEFAULTS[k]);
  check(
    "既定の値がページとファームで同じ",
    diff.length === 0,
    diff.map((k) => `${k}=${before[k]}≠${DEFAULTS[k]}`).join(" "),
  );
  for (const [k, v] of WRITES) await settings.write(k, v);
  await settings.write(CLAMPED[0], CLAMPED[1]);
  const after = await settings.readAll();
  for (const [k, v] of WRITES) check(`書いて読める ${k}`, after[k] === v, `${after[k]}`);
  check(`範囲の外は端に丸まる ${CLAMPED[0]}`, after[CLAMPED[0]] === CLAMPED[2], `${after[CLAMPED[0]]}`);
  check(
    "接続先ごとと、キーボードの子機が別々に残る",
    after.speed === 175 && after.h2_speed === 250 && after.h3_speed === DEFAULTS.h3_speed && after.kb_speed === 60,
  );
}

/* 割り当てを書いて残す。 Key Press の behavior を返す */
async function writeKeymap(keymap: KeymapRpc) {
  const km = await keymap.load();
  check(
    "層の並びがページの想定どおり",
    km.keymap.layers[LAYER_BASE]?.name === "基本" && km.keymap.layers[LAYER_LINKED]?.name === "KB接続時",
    km.keymap.layers.map((l) => l.name).join(","),
  );
  const kp = findBehavior(km.behaviors, BEHAVIOR.KEY_PRESS);
  check("behavior の一覧が読める", Boolean(kp), `${km.behaviors.length} 個`);
  const linked = km.keymap.layers[LAYER_LINKED];
  if (kp && linked) {
    await checkOsSwap(keymap);
    /* 層 1（KB接続時）の手前の左に Ctrl+Shift+Z（やり直す）を置いて残す */
    const binding = { behaviorId: kp.id, param1: REDO, param2: 0 };
    await keymap.setBinding(linked.id, KEY_POS, binding);
    const again = await keymap.load();
    const b = again.keymap.layers[LAYER_LINKED]?.bindings[KEY_POS];
    check("割り当てを書いて読める", b?.behaviorId === kp.id && b.param1 === binding.param1, JSON.stringify(b));
  }
  return kp;
}

/* 「使う OS」: Ctrl と ⌘ を入れ替えて書き、もう一度入れ替えて戻す */
async function checkOsSwap(keymap: KeymapRpc) {
  const km = await keymap.load();
  const before = osOfKeymap(km.keymap, km.behaviors);
  const apply = async (k: typeof km, os: "mac" | "win") => {
    for (const c of convertKeymap(k.keymap, k.behaviors, os)) await keymap.setBinding(c.layerId, c.position, c.binding);
  };
  if (!before) {
    check("割り当てから使う OS が読める", false);
    return;
  }
  await apply(km, before === "win" ? "mac" : "win");
  const swapped = await keymap.load();
  const after = osOfKeymap(swapped.keymap, swapped.behaviors);
  check(
    "使う OS を替えると割り当てがその OS の組み合わせになる",
    after !== null && before !== after,
    `${before} → ${after}`,
  );
  await apply(swapped, before);
  const back = await keymap.load();
  const settled = convertKeymap(back.keymap, back.behaviors, before).length === 0;
  check("もう一度替えると元の OS の組み合わせに戻る", osOfKeymap(back.keymap, back.behaviors) === before && settled);
}

/* つまみの割り当てを書いて読む */
async function writeKnob(app: StudioApp, kpId: number | undefined) {
  const knob = deviceKnob(app);
  check("つまみの割り当ての窓口がある", Boolean(knob));
  if (!knob || kpId === undefined) return;
  const k0 = await knob.get(LAYER_LINKED);
  /* 出荷時はスクロール（&msc SCRL_DOWN / SCRL_UP） */
  check("つまみは出荷時の割り当て（スクロール）", isScroll(k0), JSON.stringify(k0));
  await knob.set(LAYER_LINKED, volume(kpId));
  check("つまみの割り当てを書いて読める（音量）", sameKnob(await knob.get(LAYER_LINKED), volume(kpId)));
}

async function writePhase(app: StudioApp, settings: Settings, keymap: KeymapRpc) {
  /* 15 秒目に本体でつまみの加速を +10 する（tests/studio/korobar/native_sim.keymap）。 その知らせを待つ */
  const heard = new Promise<number>((resolve) => {
    settings.subscribe((key, value) => {
      if (key === "knob_accel") resolve(value);
    });
  });
  await writeSettings(settings);
  const kp = await writeKeymap(keymap);
  await writeKnob(app, kp?.id);
  const v = await Promise.race([heard, new Promise<null>((r) => setTimeout(() => r(null), 30_000))]);
  check("本体で変えた値がページに届く（つまみの加速 50 → 60）", v === 60, `${v}`);
}

/* 立ち上げ直した KOROBAR に残っているかを読み、ページの「出荷時に戻す」で戻るかを見る */
async function verifyPhase(app: StudioApp, connection: RpcConnection, settings: Settings, keymap: KeymapRpc) {
  const after = await settings.readAll();
  for (const [k, v] of WRITES) check(`立ち上げ直しても残る ${k}`, after[k] === v, `${after[k]}`);
  const km = await keymap.load();
  const b = km.keymap.layers[LAYER_LINKED]?.bindings[KEY_POS];
  check("立ち上げ直しても割り当てが残る", b?.param1 === REDO, JSON.stringify(b));

  const knob = deviceKnob(app);
  const kpId = findBehavior(km.behaviors, BEHAVIOR.KEY_PRESS)?.id ?? 0;
  check(
    "立ち上げ直してもつまみの割り当てが残る",
    knob !== null && sameKnob(await knob.get(LAYER_LINKED), volume(kpId)),
  );

  await resetAll("device", connection, knob);
  const reset = await settings.readAll();
  const left = KEYS.filter((k) => reset[k] !== DEFAULTS[k]);
  check("出荷時に戻すと KOROBAR の設定が既定に戻る", left.length === 0, left.map((k) => `${k}=${reset[k]}`).join(" "));
  const rb = (await keymap.load()).keymap.layers[LAYER_LINKED]?.bindings[KEY_POS];
  check("出荷時に戻すと割り当てが戻る", rb?.param1 !== REDO, JSON.stringify(rb));
  check("出荷時に戻すとつまみの割り当てが戻る", isScroll(knob ? await knob.get(LAYER_LINKED) : KNOB_DEFAULT));
}

async function main() {
  const connection = await open();
  const info = (await call_rpc(connection, { core: { getDeviceInfo: true } })).core?.getDeviceInfo;
  check("KOROBAR とつながる", info?.name === "KOROBAR", `name=${info?.name}`);

  const app = await appOf(connection);
  const settings = deviceBackend(app);
  const keymap = deviceKeymap(connection);
  if (phase === "write") await writePhase(app, settings, keymap);
  else await verifyPhase(app, connection, settings, keymap);
  console.log(failed ? `${failed} 件 FAIL` : "ALL PASS");
  process.exit(failed ? 1 : 0);
}

/* 返事が来ずに固まったら止める */
setTimeout(() => {
  console.error("FAIL  KOROBAR から 2 分返事が無い");
  process.exit(3);
}, 120_000).unref();

main().catch((e: unknown) => {
  console.error(e);
  process.exit(2);
});
