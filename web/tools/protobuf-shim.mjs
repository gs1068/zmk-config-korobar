/*
 * studio-check.ts を Node で動かすためのフック。 ZMK Studio の ts-client は `import * as _m0 from "protobufjs/minimal"`
 * と書くが、Node の ESM では CommonJS の中身が名前付きで出てこない（ブラウザ版は Vite が橋渡しする）。
 * その読み込みだけを tools/protobuf-minimal.mjs に差し替える。
 */
import { register } from "node:module";

const target = new URL("./protobuf-minimal.mjs", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(spec, ctx, next) {
  if (spec === "protobufjs/minimal") return { url: ${JSON.stringify(target)}, shortCircuit: true };
  return next(spec, ctx);
}`),
);
