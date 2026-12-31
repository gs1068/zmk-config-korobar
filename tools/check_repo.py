"""ファームのリポジトリの決まりを機械で見る（task check:repo・pre-commit・CI）。

clang-format とコンパイラの警告では止まらない、名前と置き場所の決まり:
  ・src/ と include/ の C は、頭に何のファイルかを書いたコメントを持つ
  ・LOG のモジュール名は korobar_ で始める
  ・Kconfig の記号は KOROBAR_ で、devicetree の compatible は korobar, で始める（pixart,paw3222 は除く）
  ・dts/bindings の yaml の名前は compatible と同じ
  ・__weak は試験が差し替える korobar_link_active・korobar_active_host だけ（部品の有無は src/korobar.h の static inline で扱う）
  ・src/lib/ は機器に頼らない（zephyr/・zmk/・drivers/ の見出しを読まない）
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
errors: list[str] = []


# 試験が差し替える関数（__weak を許す）
TEST_SEAMS = ("korobar_link_active", "korobar_active_host")

def err(path: Path, line: int, msg: str) -> None:
    errors.append(f"{path.relative_to(ROOT)}:{line}: {msg}")


def c_files() -> list[Path]:
    return sorted([*ROOT.glob("src/**/*.[ch]"), *ROOT.glob("include/**/*.h")])


for f in c_files():
    text = f.read_text()
    if not text.lstrip().startswith("/*"):
        err(f, 1, "頭に何のファイルかを書いたコメントが無い")
    for i, ln in enumerate(text.splitlines(), 1):
        if m := re.search(r"LOG_MODULE_(?:REGISTER|DECLARE)\((\w+)", ln):
            if not m.group(1).startswith("korobar_") and m.group(1) != "paw32xx":
                err(f, i, f"LOG のモジュール名 {m.group(1)} は korobar_ で始める")
        if "__weak" in ln and not any(name in ln for name in TEST_SEAMS):
            err(f, i, "__weak は使わない（src/korobar.h の static inline にする）")
        if f.parent.name == "lib" and re.match(r'#include <(zephyr|zmk|drivers)/', ln):
            err(f, i, "src/lib/ は機器に頼らない（zephyr/・zmk/・drivers/ を読まない）")

for i, ln in enumerate((ROOT / "Kconfig").read_text().splitlines(), 1):
    if m := re.match(r"(?:menu)?config (\w+)", ln):
        if not m.group(1).startswith("KOROBAR_"):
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
