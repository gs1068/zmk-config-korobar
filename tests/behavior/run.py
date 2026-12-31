"""パソコンの上の KOROBAR（native_sim）で、KOROBAR の設定が動きを変えるかをログで照合する（task test:behavior）。

ケースごとに tests/behavior/<ケース>/native_sim.keymap を ZMK の fork で組んで動かし、ZMK のテストと同じく
events.patterns で拾ったログを keycode_events.snapshot と比べる。 <ケース>/module/ があれば ZMK のモジュールとして足す。
コンテナの中で動かす。 --accept でスナップショットを書き直す。
"""

from __future__ import annotations

import argparse
import difflib
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODULE = HERE.parents[1]
APP = Path(os.environ.get("ZMK_FORK_APP", "/ws/zmk/app"))
BUILD = Path(os.environ.get("TEST_BUILD_DIR", "/ws/build/tests-behavior"))
# 表明・メモリの誤り（ASAN）・未定義の動作（UBSAN）で止め、KOROBAR のコードは警告もエラーにする
SANITIZE = ["-DCONFIG_ASSERT=y", "-DCONFIG_ASAN=y", "-DCONFIG_UBSAN=y", "-DCONFIG_KOROBAR_WERROR=y"]
# UBSAN は KOROBAR のコード（/src）の行だけを見る。 ZMK の試験用の部品（kscan_mock の 1 << 31 など）は対象外
SANITIZER_ERROR = re.compile(r"^/src/\S+: runtime error:|AddressSanitizer|LeakSanitizer|ASSERTION FAIL")


def run_case(case: Path, accept: bool) -> bool:
    out = BUILD / case.name
    modules = [str(MODULE)] + ([str(case / "module")] if (case / "module").is_dir() else [])
    log = BUILD / f"build-{case.name}.log"
    log.parent.mkdir(parents=True, exist_ok=True)
    with log.open("w") as f:
        r = subprocess.run(
            ["west", "build", "-p", "always", "-s", str(APP), "-d", str(out), "-b", "native_sim//zmk_test_mock",
             "--", *SANITIZE, f"-DZMK_CONFIG={case}", f"-DZMK_EXTRA_MODULES={';'.join(modules)}",
             f"-DEXTRA_CONF_FILE={HERE / 'common.conf'}"],
            stdout=f, stderr=subprocess.STDOUT, check=False,
        )  # fmt: skip
    if r.returncode != 0:
        print(f"FAILED: {case.name} が組めない（{log}）")
        return False
    flash = out / "flash.bin"  # 設定はケースごとに出荷時から始める（前のケースの置き方などを持ち越さない）
    flash.unlink(missing_ok=True)
    full = subprocess.run([str(out / "zephyr" / "zmk.exe"), f"-flash={flash}"],
                          capture_output=True, text=True, timeout=120, check=False)  # fmt: skip
    bad = [ln for ln in (full.stdout + full.stderr).splitlines() if SANITIZER_ERROR.search(ln)]
    if bad:
        (out / "sanitizer.log").write_text(full.stdout + full.stderr)
        print(f"FAILED: {case.name} で検出（{out / 'sanitizer.log'}）")
        print("\n".join(bad[:10]))
        return False
    lines = [re.sub(r".*> ", "", ln) for ln in full.stdout.splitlines()]
    (out / "full.log").write_text("\n".join(lines) + "\n")
    got = subprocess.run(
        ["sed", "-n", "-f", str(case / "events.patterns")], input="\n".join(lines) + "\n",
        capture_output=True, text=True, check=True,
    ).stdout  # fmt: skip
    snap = case / "keycode_events.snapshot"
    if accept or not snap.exists():
        snap.write_text(got)
        print(f"ACCEPT: {case.name}")
        return True
    if got == snap.read_text():
        print(f"PASS: {case.name}")
        return True
    print(f"FAILED: {case.name}")
    sys.stdout.writelines(difflib.unified_diff(snap.read_text().splitlines(True), got.splitlines(True), "snapshot", "now"))
    return False


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("cases", nargs="*")
    ap.add_argument("--accept", action="store_true")
    a = ap.parse_args()
    cases = [HERE / c for c in a.cases] or sorted(p.parent for p in HERE.glob("*/native_sim.keymap"))
    ok = [run_case(c, a.accept) for c in cases]
    sys.exit(0 if all(ok) else 1)


if __name__ == "__main__":
    main()
