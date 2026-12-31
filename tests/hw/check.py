"""ファームの dtsi が korobar の回路（spec/v1/pins.py）と合っているかを確かめる。

korobar の Python で動かす（Taskfile の check:hw）。 合わなければ違いを出して 1 で終わる。
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from kbd.domain.spec.v1 import pins

ROOT = Path(__file__).resolve().parents[2]
DTSI = (ROOT / "boards/shields/korobar/korobar.dtsi").read_text()
OVERLAY = (ROOT / "boards/shields/korobar/korobar.overlay").read_text()

KEYS = (
    "左クリック",
    "右クリック",
    "側面ボタン（手前・左）",
    "側面ボタン（手前・右）",
    "側面ボタン（奥・左）",
    "側面ボタン（奥・右）",
    "進む（手前）",
    "戻る（奥）",
)
"""キー位置 0, 1, … のスイッチ（korobar.dtsi の KOROBAR_KEY_RCS の順）。"""


def _d(use: str) -> int:
    """用途 `use` のピンの D の番号。"""
    (pin,) = (p for p, (u, _) in pins.PINS.items() if u == use)
    return int(pin.removeprefix("D"))


def _port(use: str) -> tuple[int, int]:
    """用途 `use` のピンの nRF52840 の (ポート, 番号)。"""
    (pin,) = (p for p, (u, _) in pins.PINS.items() if u == use)
    port, num = pins.AVAILABLE[pin].removeprefix("P").split(".")
    return int(port), int(num)


def _block(text: str, name: str) -> str:
    m = re.search(rf"{name}[^{{]*\{{(.*?)\n    \}};", text, re.S)
    if not m:
        sys.exit(f"{name} が見つからない")
    return m.group(1)


def main() -> int:
    errors: list[str] = []

    def need(ok: bool, what: str) -> None:
        if not ok:
            errors.append(what)

    # スイッチ: キー位置の (出す線, 読む線)
    rcs = [
        (int(r), int(c))
        for r, c in re.findall(r"KOROBAR_RC\((\d),(\d)\)", DTSI.split("/ {")[0])
    ]
    need(
        set(KEYS) == set(pins.SWITCHES),
        f"スイッチの名前が違う: {sorted(set(KEYS) ^ set(pins.SWITCHES))}",
    )
    need(len(rcs) == len(KEYS), f"KOROBAR_KEY_RCS が {len(rcs)} 個・korobar は {len(KEYS)} 個")
    for name, rc in zip(KEYS, rcs, strict=False):
        if name in pins.SWITCHES:
            out, read = pins.SWITCHES[name]
            want = (pins.SCAN_LINES.index(out), pins.SCAN_LINES.index(read))
            need(rc == want, f"{name}: ファーム RC{rc}・korobar RC{want}（{out} → {read}）")

    # チャーリープレックスの線 1〜4
    lines = [
        int(d) for d in re.findall(r"&xiao_d (\d+)", _block(DTSI, "charlieplex: charlieplex"))
    ]
    need(
        lines == [_d(n) for n in pins.SCAN_LINES],
        f"チャーリープレックスの線: ファーム D{lines}",
    )

    # つまみ
    knob = _block(OVERLAY, "knob: knob")
    for ab in ("A", "B"):
        m = re.search(rf"{ab.lower()}-gpios = <&xiao_d (\d+)", knob)
        need(bool(m) and int(m.group(1)) == _d(f"つまみ {ab}"), f"つまみ {ab} のピン")

    # センサー（MOT・NCS は gpio、SCK・SDIO は pinctrl の NRF_PSEL）
    for use, pattern in (
        ("センサー MOT", r"irq-gpios = <&gpio(\d) (\d+)"),
        ("センサー NCS", r"cs-gpios = <&gpio(\d) (\d+)"),
        ("センサー SCK", r"spi0_default.*?SPIM_SCK, (\d), (\d+)"),
        ("センサー SDIO", r"spi0_default.*?SPIM_MOSI, (\d), (\d+)"),
        ("センサー SDIO", r"spi0_default.*?SPIM_MISO, (\d), (\d+)"),
    ):
        m = re.search(pattern, DTSI, re.S)
        got = (int(m.group(1)), int(m.group(2))) if m else None
        need(got == _port(use), f"{use}: ファーム P{got}・korobar P{_port(use)}")

    # 状態の LED
    m = re.search(r"led_status \{ gpios = <&xiao_d (\d+)", DTSI)
    need(bool(m) and int(m.group(1)) == _d("状態の LED"), "状態の LED のピン")

    for e in errors:
        print(f"合わない: {e}")
    if not errors:
        print(
            f"korobar の pins.py と合っている（スイッチ {len(KEYS)} 個・ピン {len(pins.PINS)} 本）"
        )
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
