import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
C = (ROOT / "src/korobar_settings.c").read_text()
TS = (ROOT / "web/src/korobar/settings.ts").read_text()


def c_params() -> dict[str, tuple[int, int, int]]:
    rows = re.findall(r"X\(SLOT\(KOROBAR_P_\w+\),\s*PRE##(\w+),\s*(\d+),\s*(\d+),\s*(\d+)\)", C)
    return {k: (int(a), int(b), int(c)) for k, a, b, c in rows}


def c_prefixes() -> list[str]:
    return [p or "" for p in re.findall(r"KOROBAR_PROFILE_LIST\(X,\s*(?!SLOT)\w+,\s*(\w*)\)", C)]


def ts_params() -> dict[str, tuple[int, int, int]]:
    block = TS[TS.index("const PROFILE_SPECS") :]
    block = block[: block.index("};")]
    rows = re.findall(r"(\w+):\s*\{\s*min:\s*(\d+),\s*max:\s*(\d+),\s*def:\s*(\d+)\s*\}", block)
    return {k: (int(a), int(b), int(c)) for k, a, b, c in rows}


def ts_prefixes() -> set[str]:
    found = set(re.findall(r"^\s+(h\d|kb)_speed:", TS, re.M))
    return {f"{p}_" for p in found} | {""}


def zmk_pins() -> set[str]:
    west = re.findall(r"revision:\s*([0-9a-f]{40})", (ROOT / "config/upstream.west.yml").read_text())
    build = re.findall(r"build-user-config\.yml@([0-9a-f]{40})", (ROOT / ".github/workflows/build.yml").read_text())
    return set(west[:1]) ^ set(build)


def main() -> None:
    errors = []
    if zmk_pins():
        errors.append("build.yml の ZMK の版を config/upstream.west.yml の zmk の revision と同じにする")
    if c_params() != ts_params():
        errors.append(f"つなぎ方ごとの設定の鍵・範囲・既定が違う\n  C : {c_params()}\n  TS: {ts_params()}")
    if set(c_prefixes()) != ts_prefixes():
        errors.append(f"つなぎ方の組が違う  C: {sorted(c_prefixes())}  TS: {sorted(ts_prefixes())}")
    if not c_params():
        errors.append("src/korobar_settings.c の KOROBAR_PROFILE_LIST を読めない")
    if errors:
        print("\n".join(errors))
        sys.exit(1)


if __name__ == "__main__":
    main()
