#!/usr/bin/env python3
"""Verify Toggle's Arcade Workshop Python goldens in real CPython (TEEN_TRACK §3.7).

Usage (from the repo root):
    python3 -I scripts/verify_arcade_python.py [tests/unit/arcade-workshop.python.json]

The fixture lists every Python program the world can show (every Blocks to Python item over all levels × 50 seeds;
tests/unit/arcade-workshop.python.test.ts keeps it in sync with the generator). Each entry is run in a fresh
namespace with stdout captured:
    expect "same"    the program must run without error and print exactly `out` (trailing newline stripped)
    expect "differ"  a distractor version (one wrong line): it must raise an error (SyntaxError, IndentationError, ...)
                     or print something other than `out`, so the line card really is wrong in Python 3
Exit code 0 when every entry holds, 1 otherwise (each mismatch is printed). Runs only the fixture's tiny programs:
they print, add and compare small numbers; there is no input, file or network access.
"""
import contextlib
import io
import json
import sys


def run(code: str) -> tuple[bool, str]:
    buf = io.StringIO()
    try:
        compiled = compile(code, "<arcade>", "exec")
        with contextlib.redirect_stdout(buf):
            exec(compiled, {"__name__": "__arcade__"})
    except Exception as e:  # SyntaxError and IndentationError included
        return False, f"{type(e).__name__}: {e}"
    return True, buf.getvalue().rstrip("\n")


def main() -> int:
    path = sys.argv[1] if len(sys.argv) > 1 else "tests/unit/arcade-workshop.python.json"
    with open(path, encoding="utf-8") as f:
        entries = json.load(f)["programs"]
    bad = []
    for e in entries:
        ok, got = run(e["code"])
        if e["expect"] == "same" and (not ok or got != e["out"]):
            bad.append(f"{e['id']}: expected {e['out']!r}, got {got!r}")
        if e["expect"] == "differ" and ok and got == e["out"]:
            bad.append(f"{e['id']}: the distractor version prints the same output {got!r}")
    for b in bad:
        print(b)
    print(f"{len(entries)} programs checked with Python {sys.version.split()[0]}: {len(bad)} mismatches")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
