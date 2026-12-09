"""
GoMDEDIT — Unified Headless CLI Engine (GoXEDIT Family Standard).
Runs 100% offline with zero GUI / PyWebView overhead, returning structured UTF-8 JSON.

Subcommands:
  - info         : Query version, Apache-2.0 license, supported extensions, and guardrails.
  - audit        : Read-only inspection of encoding, Mojibake, EOL, Markdown headings, and issues.
  - check        : Read-only syntax, relative image link, JSON, HTML/XML, and encoding validation.
  - fix-encoding : Restore Mojibake and convert legacy encodings to UTF-8 (strict --output).
  - normalize    : Normalize line endings (lf|crlf) and strip UTF-8 BOM (strict --output).
  - batch        : Recursive folder rebuild (encoding fix + EOL normalize + check) to --output.

Safety Guardrails (100% aligned with GoXEDIT Family Standard):
  - Strictly forbids overwriting original source files (NON_OVERWRITE_VIOLATION, exit code 2).
  - Automatically skips MS Office/temp lock files (~$*, *.tmp) and hidden/ignored directories.
  - Writes all output files and JSON reports atomically via .gomdedit.tmp + os.replace().
"""
from __future__ import annotations

import argparse
import ctypes
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple

from api import GoMDEditApi, IGNORED_DIRS, SUPPORTED_TEXT_EXTENSIONS

APP_NAME = "GoMDEDIT"
APP_VERSION = "1.3.0"
APP_LICENSE = "Apache-2.0"
APP_COPYRIGHT = "Copyright 2026 GoXEDIT Project (Lung2478)"

CLI_SUBCOMMANDS = frozenset({"info", "audit", "check", "fix-encoding", "normalize", "batch"})
CLI_TOP_FLAGS = frozenset({"--help", "-h", "--version", "-v"})

MARKDOWN_EXTS = {".md", ".markdown", ".mdx"}
HTML_XML_EXTS = {".html", ".htm", ".xml", ".svg"}
VOID_HTML_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}


class NonOverwriteError(ValueError):
    """Raised when an output path would overwrite or reside inside the source path."""


def is_headless_cli_invocation(argv: Sequence[str]) -> bool:
    """Returns True when CLI arguments request Headless CLI execution instead of GUI."""
    if not argv:
        return False
    first = str(argv[0]).strip().lower()
    return first in CLI_SUBCOMMANDS or first in CLI_TOP_FLAGS


def _ensure_windows_console_streams() -> None:
    """
    On Windows PyInstaller --windowed builds, stdout/stderr may be None if not
    redirected via pipes. Attempt to attach to the parent console safely.
    """
    if os.name == "nt":
        if sys.stdout is None or sys.stderr is None:
            try:
                kernel32 = ctypes.windll.kernel32
                if kernel32.AttachConsole(-1):  # ATTACH_PARENT_PROCESS
                    if sys.stdout is None:
                        sys.stdout = open("CONOUT$", "w", encoding="utf-8", errors="replace", buffering=1)
                    if sys.stderr is None:
                        sys.stderr = open("CONOUT$", "w", encoding="utf-8", errors="replace", buffering=1)
            except Exception:
                pass
    for stream in (sys.stdout, sys.stderr):
        if stream is not None and hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _atomic_write_bytes(target_path: Path, data: bytes) -> None:
    abs_target = target_path.expanduser().resolve()
    abs_target.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = Path(f"{abs_target}.gomdedit.tmp")
    with open(tmp_path, "wb") as f:
        f.write(data)
    os.replace(tmp_path, abs_target)


def _atomic_write_json(target_path: Path, payload: Any) -> None:
    content = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    _atomic_write_bytes(target_path, content.encode("utf-8"))


def _emit_output(payload: Any, report_path: Optional[str] = None, as_text: bool = False) -> None:
    text = str(payload) if as_text else json.dumps(payload, ensure_ascii=False, indent=2)
    if report_path:
        rp = Path(report_path).expanduser().resolve()
        if as_text:
            _atomic_write_bytes(rp, (text + "\n").encode("utf-8"))
        else:
            _atomic_write_json(rp, payload)

    _ensure_windows_console_streams()
    if sys.stdout is not None:
        try:
            sys.stdout.write(text + "\n")
            sys.stdout.flush()
        except Exception:
            pass


def _norm_compare_path(path: Path) -> str:
    return os.path.normcase(os.path.realpath(os.path.abspath(str(path))))


def _is_same_or_subpath(candidate: Path, base_dir: Path) -> bool:
    cand_norm = _norm_compare_path(candidate)
    base_norm = _norm_compare_path(base_dir)
    if cand_norm == base_norm:
        return True
    try:
        return os.path.commonpath([cand_norm, base_norm]) == base_norm
    except ValueError:
        return False


def _validate_non_overwrite(input_path: Path, output_path: Path) -> None:
    """
    Strictly enforces the GoXEDIT Non-Overwrite Guardrail:
    - Single file: output must resolve to a distinct path from input_path.
    - Directory: output must be a directory strictly outside input_path (neither
      equal to nor inside input_path, and not an existing regular file).
    """
    if input_path.is_file():
        resolved_out = (output_path / input_path.name) if output_path.is_dir() else output_path
        if _norm_compare_path(resolved_out) == _norm_compare_path(input_path):
            raise NonOverwriteError(
                "Refusing to overwrite original input file. "
                "Specify a distinct --output file path or directory."
            )
        return

    if output_path.exists() and output_path.is_file():
        raise NonOverwriteError(
            f"Output path '{output_path}' is an existing file, expected a distinct output directory."
        )
    if _is_same_or_subpath(output_path, input_path):
        raise NonOverwriteError(
            "Refusing to write inside or onto the source directory. "
            "Specify a separate --output directory outside the source folder."
        )


def _parse_extensions_filter(raw_extensions: Optional[str]) -> Optional[Set[str]]:
    if not raw_extensions:
        return None
    allowed: Set[str] = set()
    for part in str(raw_extensions).split(","):
        cleaned = part.strip().lower()
        if not cleaned:
            continue
        if not cleaned.startswith("."):
            cleaned = "." + cleaned
        allowed.add(cleaned)
    return allowed or None


def _is_skippable_filename(name: str) -> bool:
    lower = name.lower()
    return name.startswith("~$") or name.startswith(".") or lower.endswith(".tmp")


def _collect_target_files(
    target: str,
    recursive: bool = True,
    extensions: Optional[str] = None,
) -> Tuple[Path, List[Path], int]:
    p = Path(target).expanduser().resolve()
    if not p.exists():
        raise FileNotFoundError(f"Target path does not exist: {target}")

    ext_filter = _parse_extensions_filter(extensions)
    allowed_exts = ext_filter if ext_filter is not None else SUPPORTED_TEXT_EXTENSIONS

    if p.is_file():
        if _is_skippable_filename(p.name):
            return p, [], 1
        return p, [p], 0

    results: List[Path] = []
    skipped = 0
    if recursive:
        for dirpath, dirnames, filenames in os.walk(p):
            dirnames[:] = sorted(
                d for d in dirnames if d not in IGNORED_DIRS and not d.startswith(".")
            )
            for fn in sorted(filenames):
                if _is_skippable_filename(fn):
                    skipped += 1
                    continue
                fp = Path(dirpath) / fn
                if fp.suffix.lower() in allowed_exts:
                    results.append(fp)
    else:
        for entry in sorted(p.iterdir(), key=lambda x: x.name.lower()):
            if not entry.is_file():
                continue
            if _is_skippable_filename(entry.name):
                skipped += 1
                continue
            if entry.suffix.lower() in allowed_exts:
                results.append(entry)
    return p, results, skipped


def _resolve_output_file_path(
    src_file: Path, input_root: Path, output_root: Path
) -> Path:
    if input_root.is_file():
        if output_root.is_dir():
            return output_root / src_file.name
        return output_root
    rel = src_file.relative_to(input_root)
    return output_root / rel


def _detect_eol(raw: bytes) -> str:
    crlf = raw.count(b"\r\n")
    lf_only = raw.count(b"\n") - crlf
    if crlf > 0 and lf_only > 0:
        return "MIXED"
    if crlf > 0:
        return "CRLF"
    if lf_only > 0:
        return "LF"
    return "NONE"


def _extract_markdown_headings(content: str) -> List[Dict[str, Any]]:
    headings: List[Dict[str, Any]] = []
    in_fence = False
    fence_char = ""
    fence_len = 0
    for idx, raw_line in enumerate(content.replace("\r\n", "\n").replace("\r", "\n").split("\n"), 1):
        m_fence = re.match(r"^\s*(`{3,}|~{3,})", raw_line)
        if m_fence:
            marker = m_fence.group(1)
            if not in_fence:
                in_fence = True
                fence_char = marker[0]
                fence_len = len(marker)
            elif marker[0] == fence_char and len(marker) >= fence_len and raw_line.strip() == marker:
                in_fence = False
            continue
        if in_fence:
            continue
        m_head = re.match(r"^(#{1,6})\s+(.+?)\s*#*$", raw_line)
        if m_head:
            headings.append({
                "level": len(m_head.group(1)),
                "line": idx,
                "text": m_head.group(2).strip(),
            })
    return headings


def _check_file_issues(
    file_path: Path, content: str, encoding_label: str, mojibake_fixed: bool
) -> List[Dict[str, Any]]:
    issues: List[Dict[str, Any]] = []
    ext = file_path.suffix.lower()
    norm = content.replace("\r\n", "\n").replace("\r", "\n")
    lines = norm.split("\n")

    if mojibake_fixed:
        issues.append({
            "severity": "warning",
            "code": "ENCODING_MOJIBAKE",
            "line": 1,
            "message": (
                "Double-encoded UTF-8 Mojibake detected; run "
                "'GoMDEDIT.exe fix-encoding <input> --output <output>' or 'batch' to restore."
            ),
        })
    elif encoding_label not in ("UTF-8", "UTF-8-BOM"):
        issues.append({
            "severity": "warning",
            "code": "ENCODING_NON_UTF8",
            "line": 1,
            "message": (
                f"Non-UTF-8 encoding detected ({encoding_label}); run "
                "'GoMDEDIT.exe fix-encoding <input> --output <output>' or 'batch' to convert to UTF-8."
            ),
        })

    if ext in MARKDOWN_EXTS:
        open_fence: Optional[Tuple[int, str, int]] = None
        for idx, line in enumerate(lines, 1):
            m = re.match(r"^\s*(`{3,}|~{3,})(.*)$", line)
            if not m:
                continue
            marker = m.group(1)
            rest = m.group(2).strip()
            if open_fence is None:
                open_fence = (idx, marker[0], len(marker))
            else:
                _, ch, flen = open_fence
                if marker[0] == ch and len(marker) >= flen and rest == "":
                    open_fence = None
        if open_fence is not None:
            issues.append({
                "severity": "error",
                "code": "MD_UNCLOSED_FENCE",
                "line": open_fence[0],
                "message": f"Unclosed Markdown code fence opened at line {open_fence[0]}.",
            })

        in_fence = False
        f_ch = ""
        f_len = 0
        for idx, line in enumerate(lines, 1):
            m = re.match(r"^\s*(`{3,}|~{3,})(.*)$", line)
            if m:
                mk, rst = m.group(1), m.group(2).strip()
                if not in_fence:
                    in_fence, f_ch, f_len = True, mk[0], len(mk)
                elif mk[0] == f_ch and len(mk) >= f_len and rst == "":
                    in_fence = False
                continue
            if in_fence:
                continue
            for img_m in re.finditer(r"!\[[^\]]*\]\(([^)]+)\)", line):
                raw_src = img_m.group(1).strip().split()[0].strip("<>")
                if not raw_src or re.match(r"^(?:https?:|data:|file:)", raw_src, re.IGNORECASE):
                    continue
                resolved = (file_path.parent / raw_src).resolve()
                if not resolved.exists():
                    issues.append({
                        "severity": "warning",
                        "code": "MD_BROKEN_LOCAL_IMAGE",
                        "line": idx,
                        "message": f"Local relative image target not found: {raw_src}",
                    })

    elif ext == ".json":
        try:
            json.loads(norm)
        except json.JSONDecodeError as exc:
            issues.append({
                "severity": "error",
                "code": "JSON_SYNTAX_ERROR",
                "line": exc.lineno,
                "column": exc.colno,
                "message": f"Invalid JSON: {exc.msg}",
            })

    elif ext in HTML_XML_EXTS:
        def _mask_newlines(match: re.Match) -> str:
            return re.sub(r"[^\n]", " ", match.group(0))

        masked = re.sub(r"<!--[\s\S]*?-->", _mask_newlines, norm)
        masked = re.sub(
            r"<(script|style)\b[^>]*>[\s\S]*?</\1>", _mask_newlines, masked, flags=re.IGNORECASE
        )
        stack: List[Tuple[str, int]] = []
        for tag_m in re.finditer(r"<(/?)([A-Za-z][A-Za-z0-9:-]*)\b[^>]*?(/?)>", masked):
            is_close = tag_m.group(1) == "/"
            tag_name = tag_m.group(2).lower()
            is_self = tag_m.group(3) == "/"
            line_no = masked.count("\n", 0, tag_m.start()) + 1
            if is_self or tag_name in VOID_HTML_TAGS:
                continue
            if not is_close:
                stack.append((tag_name, line_no))
            else:
                if stack and stack[-1][0] == tag_name:
                    stack.pop()
                else:
                    issues.append({
                        "severity": "error",
                        "code": "HTML_UNMATCHED_CLOSING_TAG",
                        "line": line_no,
                        "message": f"Unexpected closing tag </{tag_name}> at line {line_no}.",
                    })
        for unclosed_tag, unclosed_line in stack[-5:]:
            issues.append({
                "severity": "error",
                "code": "HTML_UNCLOSED_TAG",
                "line": unclosed_line,
                "message": f"Unclosed tag <{unclosed_tag}> opened at line {unclosed_line}.",
            })

    return issues


def cmd_info() -> Tuple[Dict[str, Any], int]:
    payload: Dict[str, Any] = {
        "status": "ok",
        "command": "info",
        "app": APP_NAME,
        "version": APP_VERSION,
        "license": APP_LICENSE,
        "copyright": APP_COPYRIGHT,
        "offline": True,
        "nonOverwriteGuardrail": True,
        "mcpCommand": ["GoMDEDIT.exe", "mcp"],
        "subcommands": ["info", "audit", "check", "fix-encoding", "normalize", "batch", "mcp"],
        "supportedExtensions": sorted(SUPPORTED_TEXT_EXTENSIONS),
    }
    return payload, 0


def cmd_audit(
    api: GoMDEditApi,
    target: str,
    recursive: bool = True,
    extensions: Optional[str] = None,
) -> Tuple[Dict[str, Any], int]:
    input_root, files, skipped = _collect_target_files(target, recursive=recursive, extensions=extensions)
    items: List[Dict[str, Any]] = []
    mojibake_count = 0
    non_utf8_count = 0
    bom_count = 0
    needs_attention = 0
    failed = 0

    for fp in files:
        try:
            raw = fp.read_bytes()
            content, encoding_label, mojibake_fixed = api._decode_file_bytes(raw)
            norm = content.replace("\r\n", "\n").replace("\r", "\n")
            issues = _check_file_issues(fp, content, encoding_label, mojibake_fixed)
            has_bom = raw.startswith(b"\xef\xbb\xbf")
            eol = _detect_eol(raw)
            if mojibake_fixed:
                mojibake_count += 1
            if encoding_label not in ("UTF-8", "UTF-8-BOM"):
                non_utf8_count += 1
            if has_bom:
                bom_count += 1
            if mojibake_fixed or has_bom or encoding_label != "UTF-8" or eol == "MIXED" or issues:
                needs_attention += 1

            item: Dict[str, Any] = {
                "status": "ok",
                "path": str(fp),
                "name": fp.name,
                "sizeBytes": len(raw),
                "encoding": encoding_label,
                "mojibakeDetected": mojibake_fixed,
                "hasBom": has_bom,
                "eol": eol,
                "lines": norm.count("\n") + 1 if norm else 0,
                "chars": len(norm),
                "issueCount": len(issues),
            }
            if fp.suffix.lower() in MARKDOWN_EXTS:
                item["headings"] = _extract_markdown_headings(norm)
            items.append(item)
        except Exception as exc:
            failed += 1
            items.append({"status": "error", "path": str(fp), "name": fp.name, "error": str(exc)})

    overall_status = "ok" if failed == 0 else "partial_error"
    payload = {
        "status": overall_status,
        "command": "audit",
        "app": APP_NAME,
        "version": APP_VERSION,
        "target": str(input_root),
        "recursive": recursive,
        "summary": {
            "total": len(files),
            "succeeded": len(files) - failed,
            "needsAttention": needs_attention,
            "clean": (len(files) - failed) - needs_attention,
            "mojibakeDetected": mojibake_count,
            "nonUtf8": non_utf8_count,
            "withBom": bom_count,
            "skipped": skipped,
            "failed": failed,
        },
        "items": items,
    }
    return payload, (0 if failed == 0 else 1)


def cmd_check(
    api: GoMDEditApi,
    target: str,
    recursive: bool = True,
    extensions: Optional[str] = None,
) -> Tuple[Dict[str, Any], int]:
    input_root, files, skipped = _collect_target_files(target, recursive=recursive, extensions=extensions)
    items: List[Dict[str, Any]] = []
    total_issues = 0
    total_errors = 0
    failed = 0

    for fp in files:
        try:
            raw = fp.read_bytes()
            content, encoding_label, mojibake_fixed = api._decode_file_bytes(raw)
            issues = _check_file_issues(fp, content, encoding_label, mojibake_fixed)
            total_issues += len(issues)
            total_errors += sum(1 for item in issues if item.get("severity") == "error")
            items.append({
                "status": "ok" if not issues else "issues_found",
                "path": str(fp),
                "name": fp.name,
                "encoding": encoding_label,
                "issueCount": len(issues),
                "issues": issues,
            })
        except Exception as exc:
            failed += 1
            total_errors += 1
            items.append({"status": "error", "path": str(fp), "name": fp.name, "error": str(exc)})

    exit_code = 0 if (total_issues == 0 and failed == 0) else 1
    payload = {
        "status": "ok" if exit_code == 0 else "issues_found",
        "command": "check",
        "app": APP_NAME,
        "version": APP_VERSION,
        "target": str(input_root),
        "recursive": recursive,
        "summary": {
            "total": len(files),
            "clean": sum(1 for it in items if it["status"] == "ok"),
            "withIssues": sum(1 for it in items if it["status"] == "issues_found"),
            "totalIssues": total_issues,
            "totalErrors": total_errors,
            "skipped": skipped,
            "failed": failed,
        },
        "items": items,
    }
    return payload, exit_code


def cmd_fix_encoding(
    api: GoMDEditApi,
    target: str,
    output: str,
    recursive: bool = True,
    extensions: Optional[str] = None,
    dry_run: bool = False,
) -> Tuple[Dict[str, Any], int]:
    input_root, files, skipped = _collect_target_files(target, recursive=recursive, extensions=extensions)
    output_root = Path(output).expanduser().resolve()
    _validate_non_overwrite(input_root, output_root)

    items: List[Dict[str, Any]] = []
    fixed_count = 0
    written_count = 0
    failed = 0

    for fp in files:
        dest = _resolve_output_file_path(fp, input_root, output_root)
        try:
            raw = fp.read_bytes()
            content, encoding_label, mojibake_fixed = api._decode_file_bytes(raw)
            needs_fix = mojibake_fixed or raw.startswith(b"\xef\xbb\xbf") or encoding_label != "UTF-8"
            out_bytes = content.encode("utf-8")

            if not dry_run:
                _atomic_write_bytes(dest, out_bytes)
                written_count += 1
            if needs_fix:
                fixed_count += 1

            status = (
                ("would_fix" if needs_fix else "would_copy")
                if dry_run
                else ("fixed" if needs_fix else "copied_clean")
            )
            items.append({
                "status": status,
                "inputPath": str(fp),
                "outputPath": str(dest),
                "originalEncoding": encoding_label,
                "mojibakeRestored": mojibake_fixed,
            })
        except Exception as exc:
            failed += 1
            items.append({
                "status": "error",
                "inputPath": str(fp),
                "outputPath": str(dest),
                "error": str(exc),
            })

    payload = {
        "status": "ok" if failed == 0 else "partial_error",
        "command": "fix-encoding",
        "app": APP_NAME,
        "version": APP_VERSION,
        "target": str(input_root),
        "output": str(output_root),
        "dryRun": dry_run,
        "summary": {
            "total": len(files),
            "written": written_count,
            "encodingFixed": fixed_count,
            "skipped": skipped,
            "failed": failed,
        },
        "items": items,
    }
    return payload, (0 if failed == 0 else 1)


def cmd_normalize(
    api: GoMDEditApi,
    target: str,
    output: str,
    eol: str = "lf",
    recursive: bool = True,
    extensions: Optional[str] = None,
    dry_run: bool = False,
) -> Tuple[Dict[str, Any], int]:
    eol_lower = str(eol).strip().lower()
    if eol_lower not in ("lf", "crlf"):
        raise ValueError(f"Unsupported --eol value: '{eol}'. Allowed: lf, crlf")

    input_root, files, skipped = _collect_target_files(target, recursive=recursive, extensions=extensions)
    output_root = Path(output).expanduser().resolve()
    _validate_non_overwrite(input_root, output_root)

    target_nl = "\r\n" if eol_lower == "crlf" else "\n"
    items: List[Dict[str, Any]] = []
    normalized_count = 0
    written_count = 0
    failed = 0

    for fp in files:
        dest = _resolve_output_file_path(fp, input_root, output_root)
        try:
            raw = fp.read_bytes()
            content, encoding_label, _ = api._decode_file_bytes(raw)
            norm_lines = content.replace("\r\n", "\n").replace("\r", "\n")
            target_bytes = norm_lines.replace("\n", target_nl).encode("utf-8")
            changed = target_bytes != raw

            if not dry_run:
                _atomic_write_bytes(dest, target_bytes)
                written_count += 1
            if changed:
                normalized_count += 1

            status = (
                ("would_normalize" if changed else "would_copy")
                if dry_run
                else ("normalized" if changed else "copied_clean")
            )
            items.append({
                "status": status,
                "inputPath": str(fp),
                "outputPath": str(dest),
                "originalEol": _detect_eol(raw),
                "originalEncoding": encoding_label,
                "targetEol": eol_lower.upper(),
            })
        except Exception as exc:
            failed += 1
            items.append({
                "status": "error",
                "inputPath": str(fp),
                "outputPath": str(dest),
                "error": str(exc),
            })

    payload = {
        "status": "ok" if failed == 0 else "partial_error",
        "command": "normalize",
        "app": APP_NAME,
        "version": APP_VERSION,
        "target": str(input_root),
        "output": str(output_root),
        "targetEol": eol_lower.upper(),
        "dryRun": dry_run,
        "summary": {
            "total": len(files),
            "written": written_count,
            "normalized": normalized_count,
            "skipped": skipped,
            "failed": failed,
        },
        "items": items,
    }
    return payload, (0 if failed == 0 else 1)


def cmd_batch(
    api: GoMDEditApi,
    target_dir: str,
    output_dir: str,
    eol: str = "lf",
    recursive: bool = True,
    extensions: Optional[str] = None,
    dry_run: bool = False,
) -> Tuple[Dict[str, Any], int]:
    eol_lower = str(eol).strip().lower()
    if eol_lower not in ("lf", "crlf"):
        raise ValueError(f"Unsupported --eol value: '{eol}'. Allowed: lf, crlf")

    in_path = Path(target_dir).expanduser().resolve()
    if not in_path.exists():
        raise FileNotFoundError(f"Target directory does not exist: {target_dir}")
    if not in_path.is_dir():
        raise ValueError(f"'batch' requires a source directory, got file: {target_dir}")

    output_root = Path(output_dir).expanduser().resolve()
    _validate_non_overwrite(in_path, output_root)

    input_root, files, skipped = _collect_target_files(
        str(in_path), recursive=recursive, extensions=extensions
    )
    target_nl = "\r\n" if eol_lower == "crlf" else "\n"

    items: List[Dict[str, Any]] = []
    written_count = 0
    mojibake_restored_count = 0
    encoding_converted_count = 0
    eol_normalized_count = 0
    with_issues_count = 0
    failed = 0

    for fp in files:
        dest = _resolve_output_file_path(fp, input_root, output_root)
        try:
            raw = fp.read_bytes()
            original_eol = _detect_eol(raw)
            has_bom = raw.startswith(b"\xef\xbb\xbf")
            content, encoding_label, mojibake_fixed = api._decode_file_bytes(raw)
            norm_lines = content.replace("\r\n", "\n").replace("\r", "\n")
            final_text = norm_lines.replace("\n", target_nl)
            final_bytes = final_text.encode("utf-8")

            encoding_changed = mojibake_fixed or has_bom or encoding_label != "UTF-8"
            eol_changed = original_eol not in ("NONE", eol_lower.upper())
            if mojibake_fixed:
                mojibake_restored_count += 1
            if encoding_changed:
                encoding_converted_count += 1
            if eol_changed:
                eol_normalized_count += 1

            post_issues = _check_file_issues(fp, norm_lines, "UTF-8", False)
            if post_issues:
                with_issues_count += 1

            if not dry_run:
                _atomic_write_bytes(dest, final_bytes)
                written_count += 1

            changed = final_bytes != raw
            status = (
                ("would_rebuild" if changed else "would_copy")
                if dry_run
                else ("rebuilt" if changed else "copied_clean")
            )
            items.append({
                "status": status,
                "inputPath": str(fp),
                "outputPath": str(dest),
                "originalEncoding": encoding_label,
                "mojibakeRestored": mojibake_fixed,
                "originalEol": original_eol,
                "targetEol": eol_lower.upper(),
                "issueCount": len(post_issues),
                "issues": post_issues,
            })
        except Exception as exc:
            failed += 1
            items.append({
                "status": "error",
                "inputPath": str(fp),
                "outputPath": str(dest),
                "error": str(exc),
            })

    payload = {
        "status": "ok" if failed == 0 else "partial_error",
        "command": "batch",
        "app": APP_NAME,
        "version": APP_VERSION,
        "target": str(input_root),
        "output": str(output_root),
        "targetEol": eol_lower.upper(),
        "recursive": recursive,
        "dryRun": dry_run,
        "summary": {
            "total": len(files),
            "succeeded": len(files) - failed,
            "written": written_count,
            "mojibakeRestored": mojibake_restored_count,
            "encodingConverted": encoding_converted_count,
            "eolNormalized": eol_normalized_count,
            "withIssues": with_issues_count,
            "skipped": skipped,
            "failed": failed,
        },
        "items": items,
    }
    return payload, (0 if failed == 0 else 1)


def _build_help_text() -> str:
    return (
        f"GoMDEDIT v{APP_VERSION} — Offline Markdown & Text Editor (Headless CLI + Built-in MCP)\n"
        f"{APP_COPYRIGHT}\n"
        f"Licensed under the Apache License, Version 2.0 (see LICENSE).\n\n"
        "Usage:\n"
        "  GoMDEDIT.exe [file_or_folder ...]                                 Launch desktop GUI\n"
        "  GoMDEDIT.exe mcp                                                  Start built-in stdio MCP Server\n"
        "  GoMDEDIT.exe info [--json] [--report out.json]                    Show version, license, and capabilities\n"
        "  GoMDEDIT.exe audit <path> [--no-recursive] [--extensions .md] [--json] [--report out.json]\n"
        "  GoMDEDIT.exe check <path> [--no-recursive] [--extensions .md] [--json] [--report out.json]\n"
        "  GoMDEDIT.exe fix-encoding <path> --output <dest> [--no-recursive] [--extensions .md] [--dry-run] [--json] [--report out.json]\n"
        "  GoMDEDIT.exe normalize <path> --output <dest> [--eol lf|crlf] [--no-recursive] [--extensions .md] [--dry-run] [--json] [--report out.json]\n"
        "  GoMDEDIT.exe batch <input_dir> --output <output_dir> [--eol lf|crlf] [--no-recursive] [--extensions .md] [--dry-run] [--json] [--report out.json]\n\n"
        "Safety Guardrails:\n"
        "  - Non-Overwrite: fix-encoding, normalize, and batch strictly require a distinct --output path/directory (exit code 2 on violation).\n"
        "  - Atomic Writes: all outputs and JSON reports write atomically via .gomdedit.tmp + os.replace().\n"
        "  - Exit Codes: 0 = ok, 1 = check issues or partial error, 2 = argument error or NON_OVERWRITE_VIOLATION.\n"
    )


def _add_common_scan_args(subparser: argparse.ArgumentParser) -> None:
    rec_group = subparser.add_mutually_exclusive_group()
    rec_group.add_argument("--recursive", "-r", dest="recursive", action="store_true", default=True)
    rec_group.add_argument("--no-recursive", dest="recursive", action="store_false")
    subparser.add_argument("--extensions", default=None)
    subparser.add_argument("--json", dest="as_json", action="store_true", default=True)
    subparser.add_argument("--report", default=None)


def run_headless_cli(argv: Sequence[str]) -> int:
    """Executes headless CLI commands and returns an OS exit code (0/1/2)."""
    arg_list = [str(a) for a in argv]
    if not arg_list:
        _emit_output(_build_help_text(), as_text=True)
        return 0

    first = arg_list[0].strip().lower()
    if first in ("--help", "-h"):
        _emit_output(_build_help_text(), as_text=True)
        return 0

    if first in ("--version", "-v"):
        report_idx = arg_list.index("--report") if "--report" in arg_list else -1
        report_path = (
            arg_list[report_idx + 1]
            if report_idx != -1 and report_idx + 1 < len(arg_list)
            else None
        )
        payload, code = cmd_info()
        _emit_output(payload, report_path=report_path)
        return code

    parser = argparse.ArgumentParser(prog="GoMDEDIT.exe", add_help=False)
    subparsers = parser.add_subparsers(dest="subcommand")

    p_info = subparsers.add_parser("info", add_help=False)
    p_info.add_argument("--json", dest="as_json", action="store_true", default=True)
    p_info.add_argument("--report", default=None)

    p_audit = subparsers.add_parser("audit", add_help=False)
    p_audit.add_argument("target")
    _add_common_scan_args(p_audit)

    p_check = subparsers.add_parser("check", add_help=False)
    p_check.add_argument("target")
    _add_common_scan_args(p_check)

    p_fix = subparsers.add_parser("fix-encoding", add_help=False)
    p_fix.add_argument("target")
    p_fix.add_argument("-o", "--output", required=True)
    p_fix.add_argument("--dry-run", action="store_true")
    _add_common_scan_args(p_fix)

    p_norm = subparsers.add_parser("normalize", add_help=False)
    p_norm.add_argument("target")
    p_norm.add_argument("-o", "--output", required=True)
    p_norm.add_argument("--eol", choices=["lf", "crlf"], default="lf")
    p_norm.add_argument("--dry-run", action="store_true")
    _add_common_scan_args(p_norm)

    p_batch = subparsers.add_parser("batch", add_help=False)
    p_batch.add_argument("target")
    p_batch.add_argument("-o", "--output", required=True)
    p_batch.add_argument("--eol", choices=["lf", "crlf"], default="lf")
    p_batch.add_argument("--dry-run", action="store_true")
    _add_common_scan_args(p_batch)

    report_fallback: Optional[str] = None
    if "--report" in arg_list:
        idx = arg_list.index("--report")
        if idx + 1 < len(arg_list):
            report_fallback = arg_list[idx + 1]

    try:
        args = parser.parse_args(arg_list)
    except SystemExit:
        _emit_output(
            {
                "status": "error",
                "code": "INVALID_ARGUMENTS",
                "message": "Invalid CLI arguments. Run 'GoMDEDIT.exe --help' for usage.",
            },
            report_path=report_fallback,
        )
        return 2

    if not args.subcommand:
        _emit_output(
            {
                "status": "error",
                "code": "MISSING_SUBCOMMAND",
                "message": "Missing CLI subcommand. Run 'GoMDEDIT.exe --help' for usage.",
            },
            report_path=report_fallback,
        )
        return 2

    if args.subcommand == "info":
        payload, code = cmd_info()
        _emit_output(payload, report_path=args.report)
        return code

    api = GoMDEditApi()
    try:
        if args.subcommand == "audit":
            payload, code = cmd_audit(
                api, args.target, recursive=args.recursive, extensions=args.extensions
            )
        elif args.subcommand == "check":
            payload, code = cmd_check(
                api, args.target, recursive=args.recursive, extensions=args.extensions
            )
        elif args.subcommand == "fix-encoding":
            payload, code = cmd_fix_encoding(
                api,
                args.target,
                args.output,
                recursive=args.recursive,
                extensions=args.extensions,
                dry_run=args.dry_run,
            )
        elif args.subcommand == "normalize":
            payload, code = cmd_normalize(
                api,
                args.target,
                args.output,
                eol=args.eol,
                recursive=args.recursive,
                extensions=args.extensions,
                dry_run=args.dry_run,
            )
        elif args.subcommand == "batch":
            payload, code = cmd_batch(
                api,
                args.target,
                args.output,
                eol=args.eol,
                recursive=args.recursive,
                extensions=args.extensions,
                dry_run=args.dry_run,
            )
        else:
            _emit_output(
                {"status": "error", "code": "UNKNOWN_SUBCOMMAND", "message": f"Unknown subcommand: {args.subcommand}"},
                report_path=args.report,
            )
            return 2

        _emit_output(payload, report_path=args.report)
        return code
    except NonOverwriteError as exc:
        _emit_output(
            {
                "status": "error",
                "command": args.subcommand,
                "code": "NON_OVERWRITE_VIOLATION",
                "message": str(exc),
            },
            report_path=args.report,
        )
        return 2
    except (FileNotFoundError, ValueError) as exc:
        _emit_output(
            {
                "status": "error",
                "command": args.subcommand,
                "code": "INVALID_INPUT",
                "message": str(exc),
            },
            report_path=args.report,
        )
        return 2
    except Exception as exc:
        _emit_output(
            {
                "status": "error",
                "command": args.subcommand,
                "code": "RUNTIME_ERROR",
                "message": str(exc),
            },
            report_path=args.report,
        )
        return 1
