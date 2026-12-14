"""
GoMDEDIT safe batch rebuild example (Python).
Demonstrates invoking GoMDEDIT.exe headlessly (info -> audit -> batch -> check)
strictly into a separate output directory without modifying original source files.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Tuple


def run_cli(exe_path: str, cli_args: List[str], report_path: Path) -> Tuple[int, Dict[str, Any]]:
    cmd = [exe_path, *cli_args, "--json", "--report", str(report_path)]
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    data: Dict[str, Any] = {}
    if report_path.is_file():
        data = json.loads(report_path.read_text(encoding="utf-8"))
    return proc.returncode, data


def main() -> int:
    parser = argparse.ArgumentParser(description="Safe batch rebuild example using GoMDEDIT.exe")
    parser.add_argument("--exe", required=True, help="Path to GoMDEDIT.exe")
    parser.add_argument("--source", required=True, help="Source folder to audit and rebuild")
    parser.add_argument("--output", required=True, help="Separate destination folder outside --source")
    parser.add_argument("--eol", choices=["lf", "crlf"], default="lf")
    parser.add_argument("--extensions", default=None, help="Optional comma-separated extension filter")
    args = parser.parse_args()

    with tempfile.TemporaryDirectory(prefix="gomdedit_example_") as tmpdir:
        rep_dir = Path(tmpdir)

        code, info_data = run_cli(args.exe, ["info"], rep_dir / "info.json")
        if code != 0:
            print(f"[ERROR] info failed (exit={code}): {info_data}")
            return code
        print(f"[1/4] {info_data['app']} v{info_data['version']} ({info_data['license']})")

        audit_args = ["audit", args.source]
        if args.extensions:
            audit_args.extend(["--extensions", args.extensions])
        code, audit_data = run_cli(args.exe, audit_args, rep_dir / "audit.json")
        if code != 0:
            print(f"[ERROR] audit failed (exit={code}): {audit_data}")
            return code
        print(f"[2/4] Audit summary: {json.dumps(audit_data['summary'], ensure_ascii=False)}")

        batch_args = ["batch", args.source, "--output", args.output, "--eol", args.eol]
        if args.extensions:
            batch_args.extend(["--extensions", args.extensions])
        code, batch_data = run_cli(args.exe, batch_args, rep_dir / "batch.json")
        if code != 0:
            print(f"[ERROR] batch failed (exit={code}): {batch_data}")
            return code
        print(f"[3/4] Batch summary: {json.dumps(batch_data['summary'], ensure_ascii=False)}")

        check_args = ["check", args.output]
        if args.extensions:
            check_args.extend(["--extensions", args.extensions])
        code, check_data = run_cli(args.exe, check_args, rep_dir / "check.json")
        print(f"[4/4] Check summary (exit={code}): {json.dumps(check_data.get('summary', {}), ensure_ascii=False)}")
        return code


if __name__ == "__main__":
    sys.exit(main())
