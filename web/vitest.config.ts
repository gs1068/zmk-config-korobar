import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// ts-client は protobufjs/minimal を名前付きで読むので、Node でも読める形へ差し替える
export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^protobufjs\/minimal$/,
        replacement: fileURLToPath(new URL("./tools/protobuf-minimal.mjs", import.meta.url)),
      },
    ],
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    server: { deps: { inline: [/@zmkfirmware\/zmk-studio-ts-client/, /@cormoran\/zmk-studio-react-hook/] } },
  },
});
