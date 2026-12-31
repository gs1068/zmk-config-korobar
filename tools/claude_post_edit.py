import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    path = Path(json.load(sys.stdin).get("tool_input", {}).get("file_path", ""))
    try:
        rel = path.resolve().relative_to(ROOT)
    except ValueError:
        return
    checks = [["python3", "tools/check_comments.py", str(rel)]]
    if rel.suffix in {".c", ".h"} or rel.parts[0] in {"Kconfig", "dts"}:
        checks.append(["python3", "tools/check_repo.py"])
    failed = [
        r.stdout + r.stderr
        for c in checks
        if (r := subprocess.run(c, check=False, cwd=ROOT, capture_output=True, text=True)).returncode
    ]
    if failed:
        print("".join(failed), file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
