import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// 純粋な関数の単体テスト（src/**/*.test.ts）。 ZMK Studio の ts-client は protobufjs/minimal を名前付きで読むので、
// Node でも読めるように tools/protobuf-minimal.mjs へ差し替える（tools/protobuf-shim.mjs と同じ理由）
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
