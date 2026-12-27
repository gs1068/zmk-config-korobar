"""BabbleSim で KOROBAR（単体のファーム）・使い手のキーボード・パソコンを BLE で繋ぎ、ログをスナップショットと照合する。

ケースの devices に並べた順に機器の番号（d_00, d_01, …）を振る:
  keyboard_off  14 秒目に KOROBAR を単体に戻すキーボード（離れたときの戻り）
  korobar   tests/ble/korobar の KOROBAR（模擬のボタンと玉）。 DYA Studio に対応した ZMK の fork で組む
  keyboard  tests/ble/keyboard の ZMK キーボード（ZMK 本家・snippet: korobar で KOROBAR を受ける）
  host ...  ZMK のテストのパソコン役（zmk/app/tests/ble/central）。 後ろは引数
コンテナ（task test）の中で動かす。
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODULE = HERE.parents[1]
ZMK_APP = Path(os.environ.get("ZMK_APP", "/ws/zmk/app"))
"""ZMK 本家（キーボード・パソコン役）。"""
ZMK_FORK_APP = Path(os.environ.get("ZMK_FORK_APP", "/ws-fork/zmk/app"))
"""DYA Studio に対応した ZMK の fork（KOROBAR）。 west はこの中で呼ぶと fork のワークスペースを使う。"""
BSIM_OUT = Path(os.environ["BSIM_OUT_PATH"])
BUILD = Path(os.environ.get("TEST_BUILD_DIR", "/ws/build/tests-korobar"))
SIM_LENGTH_US = 30_000_000
TIME = re.compile(r"^d_(\d+): @(\d\d):(\d\d):(\d\d)\.(\d{6})")

FIRMWARES = {
    "keyboard_off": (ZMK_APP, ["-S", "korobar"]),
    "korobar": (ZMK_FORK_APP, []),
    "keyboard": (ZMK_APP, ["-S", "korobar"]),
}


def west(args: list[str], log: Path, app: Path = ZMK_APP) -> None:
    log.parent.mkdir(parents=True, exist_ok=True)
    with log.open("w") as out:
        r = subprocess.run(args, stdout=out, stderr=subprocess.STDOUT, cwd=app, check=False)
    if r.returncode != 0:
        sys.exit(f"FAILED: ビルドできない（{log}）")


def build_firmware(role: str) -> Path:
    out = BUILD / role
    app, extra = FIRMWARES[role]
    west(
        ["west", "build", "-p", "always", "-d", str(out), "-b", "nrf52_bsim//zmk_test_mock",
         *extra, str(app), "--",
         f"-DZMK_CONFIG={HERE / role}", f"-DZMK_EXTRA_MODULES={MODULE}"],
        BUILD / f"build-{role}.log",
        app,
    )  # fmt: skip
    return out / "zephyr" / "zmk.exe"


def build_host() -> Path:
    out = BUILD / "host"
    west(
        ["west", "build", "-p", "always", "-d", str(out), "-b", "nrf52_bsim",
         str(ZMK_APP / "tests" / "ble" / "central")],
        BUILD / "build-host.log",
    )  # fmt: skip
    return out / "zephyr" / "zephyr.exe"


def sim_time(line: str) -> tuple[int, int]:
    m = TIME.match(line)
    if m is None:
        return (sys.maxsize, 0)
    d, h, mi, s, us = (int(g) for g in m.groups())
    return (((h * 60 + mi) * 60 + s) * 1_000_000 + us, d)


def run(case: Path, exes: dict[str, Path], accept: bool) -> bool:
    devices = [
        line.split() for line in (case / "devices").read_text().splitlines() if line.strip()
    ]
    sim_id = f"korobar_{case.name}"
    logs, procs = [], []
    for number, (role, *args) in enumerate(devices):
        log = BUILD / case.name / f"d{number}-{role}.log"
        log.parent.mkdir(parents=True, exist_ok=True)
        with log.open("w") as out:
            procs.append(
                subprocess.Popen(
                    [str(exes[role]), *args, f"-s={sim_id}", f"-d={number}"],
                    stdout=out,
                    stderr=subprocess.STDOUT,
                )
            )
        logs.append(log)
    # ZMK の run-ble-test.sh と同じく、模擬の時間を実時間の 10 倍に抑える機器を足す
    procs.append(
        subprocess.Popen(
            ["./bs_device_handbrake", f"-s={sim_id}", f"-d={len(devices)}", "-r=10"],
            cwd=BSIM_OUT / "bin",
            stdout=subprocess.DEVNULL,
            stderr=subprocess.STDOUT,
        )
    )
    phy = subprocess.run(  # noqa: PLW1510 終了コードは下で読む
        [
            "./bs_2G4_phy_v1",
            f"-s={sim_id}",
            f"-D={len(devices) + 1}",
            f"-sim_length={SIM_LENGTH_US}",
        ],
        cwd=BSIM_OUT / "bin",
        capture_output=True,
        text=True,
    )
    for p in procs:
        p.wait()
    if phy.returncode != 0:
        sys.exit(f"FAILED: {case.name} の電波の模擬が落ちた\n{phy.stdout}{phy.stderr}")

    lines = sorted(
        (line for log in logs for line in log.read_text().splitlines()), key=sim_time
    )
    merged = BUILD / case.name / "merged.log"
    merged.write_text("\n".join(lines) + "\n")
    filtered = subprocess.run(
        ["sed", "-E", "-n", "-f", str(case / "events.patterns"), str(merged)],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    (BUILD / case.name / "filtered.log").write_text(filtered)

    snapshot = case / "snapshot.log"
    if accept:
        snapshot.write_text(filtered)
        print(f"ACCEPTED: {case.name}")
        return True
    if snapshot.exists() and filtered == snapshot.read_text():
        print(f"PASS: {case.name}")
        return True
    diff = subprocess.run(  # noqa: PLW1510 diff は差があると 1 を返す
        ["diff", "-u", str(snapshot), str(BUILD / case.name / "filtered.log")],
        capture_output=True,
        text=True,
    ).stdout
    print(f"FAILED: {case.name}\n{diff}")
    return False


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("cases", nargs="*", help="ケースの名前。 省略で全部")
    parser.add_argument("--accept", action="store_true", help="結果をスナップショットに書く")
    args = parser.parse_args()

    names = args.cases or sorted(p.name for p in HERE.iterdir() if (p / "devices").exists())
    cases = [HERE / n for n in names]
    roles = {
        line.split()[0]
        for c in cases
        for line in (c / "devices").read_text().splitlines()
        if line.strip()
    }
    exes = {role: build_firmware(role) for role in sorted(roles & FIRMWARES.keys())}
    if "host" in roles:
        exes["host"] = build_host()
    results = [run(c, exes, args.accept) for c in cases]
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
