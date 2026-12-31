/* protobufjs/minimal を名前付きで出し直す（tools/protobuf-shim.mjs が差し替える先） */
import m from "protobufjs/minimal.js";

export const { Reader, Writer, util, configure } = m;
export default m;
