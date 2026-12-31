import { register } from "node:module";

/* ts-client の `import * as _m0 from "protobufjs/minimal"` は Node の ESM で名前付きにならないので差し替える */

const target = new URL("./protobuf-minimal.mjs", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(spec, ctx, next) {
  if (spec === "protobufjs/minimal") return { url: ${JSON.stringify(target)}, shortCircuit: true };
  return next(spec, ctx);
}`),
);
