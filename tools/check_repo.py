from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
errors: list[str] = []


TEST_SEAMS = ("korobar_link_active", "korobar_active_host")


def err(path: Path, line: int, msg: str) -> None:
    errors.append(f"{path.relative_to(ROOT)}:{line}: {msg}")


def c_files() -> list[Path]:
    return sorted([*ROOT.glob("src/**/*.[ch]"), *ROOT.glob("include/**/*.h")])


for f in c_files():
    text = f.read_text()
    for i, ln in enumerate(text.splitlines(), 1):
        m = re.search(r"LOG_MODULE_(?:REGISTER|DECLARE)\((\w+)", ln)
        if m and not m.group(1).startswith("korobar_") and m.group(1) != "paw32xx":
            err(f, i, f"LOG のモジュール名 {m.group(1)} は korobar_ で始める")
        if "__weak" in ln and not any(name in ln for name in TEST_SEAMS):
            err(f, i, "__weak は使わない（src/korobar.h の static inline にする）")
        if f.parent.name == "lib" and re.match(r"#include <(zephyr|zmk|drivers)/", ln):
            err(f, i, "src/lib/ は機器に頼らない（zephyr/・zmk/・drivers/ を読まない）")

for i, ln in enumerate((ROOT / "Kconfig").read_text().splitlines(), 1):
    if (m := re.match(r"(?:menu)?config (\w+)", ln)) and not m.group(1).startswith("KOROBAR_"):
        err(ROOT / "Kconfig", i, f"Kconfig の記号 {m.group(1)} は KOROBAR_ で始める")

for y in sorted((ROOT / "dts/bindings").glob("*.yaml")):
    m = re.search(r'^compatible:\s*"([^"]+)"', y.read_text(), re.M)
    if not m:
        err(y, 1, "compatible が無い")
        continue
    if m.group(1) != y.stem:
        err(y, 1, f"ファイル名を compatible（{m.group(1)}）と同じにする")
    if not m.group(1).startswith("korobar,") and m.group(1) != "pixart,paw3222":
        err(y, 1, f"compatible {m.group(1)} は korobar, で始める")

if errors:
    print("\n".join(errors))
    sys.exit(1)
