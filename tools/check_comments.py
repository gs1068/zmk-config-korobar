from __future__ import annotations

import ast
import io
import re
import subprocess
import sys
import tokenize
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LINES_PER_COMMENT = 30
MIN_BUDGET = 2

C_LIKE = {
    ".c",
    ".h",
    ".ts",
    ".tsx",
    ".js",
    ".mjs",
    ".css",
    ".dts",
    ".dtsi",
    ".overlay",
    ".keymap",
    ".jsonc",
    ".proto",
}
HASH = {".yml", ".yaml", ".conf", ".cmake", ".sh", ".toml"}
HASH_NAMES = {
    "CMakeLists.txt",
    "Kconfig",
    "Kconfig.defconfig",
    "Kconfig.shield",
    ".clang-format",
    ".gitignore",
    "devices",
}
SKIP = re.compile(
    r"^(LICENSES/|build/|web/node_modules/|web/dist/|web/src/proto/|web/public/|web/proto/|tests/.*\.snapshot$"
    r"|tests/.*events\.patterns$|.*\.md$|.*\.json$|.*package-lock)"
)
EXEMPT = re.compile(
    r"SPDX|Copyright|Licen[cs]e|eslint-|@ts-|prettier-ignore|clang-format (?:off|on)|noqa|type: ignore|NOLINT"
    r"|stylelint-|fmt: (?:skip|off|on)|pylint:|shellcheck|c8 ignore|\$schema|yaml-language-server|^!",
    re.I,
)


@dataclass
class Unit:
    first: int
    lines: list[str]

    @property
    def exempt(self) -> bool:
        return any(EXEMPT.search(t) for t in self.lines)


def strip_strings(line: str) -> str:
    return re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|`(?:\\.|[^`\\])*`', '""', line)


def c_like(text: str) -> tuple[list[Unit], int]:
    units: list[Unit] = []
    code = 0
    in_block: Unit | None = None
    last_line_comment = -2
    for n, raw in enumerate(text.splitlines(), 1):
        line = strip_strings(raw)
        has_code = False
        rest = line
        while rest:
            if in_block:
                end = rest.find("*/")
                in_block.lines.append(rest if end < 0 else rest[:end])
                if end < 0:
                    rest = ""
                    break
                in_block = None
                rest = rest[end + 2 :]
                continue
            i_block = rest.find("/*")
            i_line = rest.find("//")
            if i_block < 0 and i_line < 0:
                has_code |= bool(rest.strip())
                break
            if i_line >= 0 and (i_block < 0 or i_line < i_block):
                has_code |= bool(rest[:i_line].strip())
                body = rest[i_line + 2 :]
                if last_line_comment == n - 1 and not has_code and units:
                    units[-1].lines.append(body)
                else:
                    units.append(Unit(n, [body]))
                if not has_code:
                    last_line_comment = n
                break
            has_code |= bool(rest[:i_block].strip())
            in_block = Unit(n, [])
            units.append(in_block)
            rest = rest[i_block + 2 :]
        if has_code:
            code += 1
    for u in units:
        u.lines = [t.strip(" *") for t in u.lines if t.strip(" *")] or [""]
    return units, code


def hashed(text: str) -> tuple[list[Unit], int]:
    units: list[Unit] = []
    code = 0
    prev = -2
    for n, raw in enumerate(text.splitlines(), 1):
        stripped = raw.strip()
        if stripped.startswith("#"):
            if prev == n - 1 and units:
                units[-1].lines.append(stripped[1:])
            else:
                units.append(Unit(n, [stripped[1:]]))
            prev = n
            continue
        if stripped:
            code += 1
            m = re.search(r"\s#\s", strip_strings(raw))
            if m:
                units.append(Unit(n, [raw[m.end() :]]))
    return units, code


def python(text: str) -> tuple[list[Unit], int]:
    units: list[Unit] = []
    prev = -2
    code_lines: set[int] = set()
    for tok in tokenize.generate_tokens(io.StringIO(text).readline):
        if tok.type == tokenize.COMMENT:
            line = tok.start[0]
            if prev == line - 1 and units and line not in code_lines:
                units[-1].lines.append(tok.string[1:])
            else:
                units.append(Unit(line, [tok.string[1:]]))
            prev = line
        elif tok.type not in (
            tokenize.NL,
            tokenize.NEWLINE,
            tokenize.INDENT,
            tokenize.DEDENT,
            tokenize.ENDMARKER,
        ):
            code_lines.update(range(tok.start[0], tok.end[0] + 1))
    for node in ast.walk(ast.parse(text)):
        if isinstance(node, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            first = node.body[0] if node.body else None
            if (
                isinstance(first, ast.Expr)
                and isinstance(first.value, ast.Constant)
                and isinstance(first.value.value, str)
            ):
                doc = first.value
                units.append(Unit(doc.lineno, str(doc.value).strip().splitlines() or [""]))
    return units, len(code_lines)


def scan(path: Path) -> tuple[list[Unit], int] | None:
    text = path.read_text(errors="replace")
    if path.suffix == ".py":
        return python(text)
    if path.suffix in C_LIKE:
        return c_like(text)
    if path.suffix in HASH or path.name in HASH_NAMES:
        return hashed(text)
    return None


def first_code_line(text: str) -> int:
    for n, ln in enumerate(text.splitlines(), 1):
        if ln.strip() and not ln.startswith("#!"):
            return n
    return 0


def describes_file(lines: list[str], unit: Unit) -> bool:
    after = unit.first - 1 + len(unit.lines)
    return len(unit.lines) > 1 or after >= len(lines) or not lines[after].strip()


def check(path: Path) -> list[str]:
    result = scan(path)
    if result is None:
        return []
    units, code = result
    rel = path.relative_to(ROOT)
    out: list[str] = []
    counted = [u for u in units if not u.exempt]
    text_lines = path.read_text(errors="replace").splitlines()
    head = first_code_line(path.read_text(errors="replace"))
    for u in counted:
        if u.first == head and describes_file(text_lines, u):
            out.append(f"{rel}:{u.first}: ファイルの頭に説明のコメントを書かない（名前で分かるようにする）")
        elif len(u.lines) > 1:
            out.append(f"{rel}:{u.first}: コメントは 1 行まで（{len(u.lines)} 行）。 要る理由だけを 1 行に")
    budget = max(MIN_BUDGET, code // LINES_PER_COMMENT)
    if len(counted) > budget:
        out.append(f"{rel}: コメントが {len(counted)} 個（上限 {budget}・コード {LINES_PER_COMMENT} 行に 1 個）")
    return out


def tracked(args: list[str]) -> list[Path]:
    if args:
        return [ROOT / a if not Path(a).is_absolute() else Path(a) for a in args]
    files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [ROOT / f for f in files.splitlines()]


def main() -> None:
    errors: list[str] = []
    for path in tracked(sys.argv[1:]):
        rel = path.relative_to(ROOT).as_posix()
        if SKIP.match(rel) or not path.is_file():
            continue
        errors += check(path)
    if errors:
        print("\n".join(errors))
        print(f"\n{len(errors)} 件。 決まりは CLAUDE.md の「コメント」")
        sys.exit(1)


if __name__ == "__main__":
    main()
