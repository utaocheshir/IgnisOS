#!/usr/bin/env python3
"""
Apply IgnisOS v0.1 branding metadata to a coldjunction/IronOS-HS02A firmware tree.
Idempotent and intentionally conservative so ARM GCC and WebAssembly builds stay green.
"""
import pathlib
import sys

MARKER = "IGNISOS_BRANDED"
HEADER_BLOCK = f"""
// --- IgnisOS v0.1 branding metadata (applied by scripts/apply_ignisos_patches.py) ---
#ifndef {MARKER}
#define {MARKER} 1
#define IGNISOS_NAME        "IgnisOS"
#define IGNISOS_VERSION     "v0.1"
#define IGNISOS_AUTHOR      "banoku"
#define IGNISOS_DESCRIPTION "Custom IronOS-based firmware for FNIRSI HS-02A"
#endif
"""


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: apply_ignisos_patches.py <firmware-root>", file=sys.stderr)
        return 1

    fw_root = pathlib.Path(sys.argv[1]).resolve()
    cfg = fw_root / "source" / "Core" / "BSP" / "Fnirsi" / "configuration.h"
    if not cfg.is_file():
        print(f"ERROR: {cfg} not found", file=sys.stderr)
        return 1

    text = cfg.read_text(encoding="utf-8")
    if MARKER in text:
        print(f"IgnisOS metadata already present in {cfg}")
    else:
        cfg.write_text(text.rstrip() + "\n" + HEADER_BLOCK, encoding="utf-8")
        print(f"Applied IgnisOS v0.1 metadata to {cfg}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
