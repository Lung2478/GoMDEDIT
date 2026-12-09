"""
GoMDEDIT — Built-in Zero-Dependency stdio MCP Server (JSON-RPC 2.0).
Invoked directly via `GoMDEDIT.exe mcp` (no external Python runtime required).
Executes all 6 GoMDEDIT tools in-process with zero subprocess cold-start overhead.

Tools exposed (GoXEDIT Family Standard — 4 universal core + domain extensions):
  - gomdedit_info         : Query version, Apache-2.0 license, and supported extensions
  - gomdedit_audit        : Read-only encoding, Mojibake, EOL, outline, and issue audit
  - gomdedit_check        : Read-only syntax, relative image, JSON, and HTML/XML check
  - gomdedit_fix_encoding : Restore Mojibake / convert to UTF-8 to a distinct --output path
  - gomdedit_normalize    : Normalize LF/CRLF and strip BOM to a distinct --output path
  - gomdedit_batch        : Recursive folder rebuild (fix + normalize + check) to --output dir
"""
from __future__ import annotations

import json
import sys
from typing import Any, Dict, List, Sequence, Tuple

from api import GoMDEditApi
from cli import (
    APP_VERSION,
    NonOverwriteError,
    cmd_audit,
    cmd_batch,
    cmd_check,
    cmd_fix_encoding,
    cmd_info,
    cmd_normalize,
)

SERVER_NAME = "gomdedit-mcp"
SERVER_VERSION = APP_VERSION
PROTOCOL_VERSION = "2024-11-05"


def is_mcp_invocation(argv: Sequence[str]) -> bool:
    """Returns True when CLI arguments request built-in stdio MCP Server mode."""
    if not argv:
        return False
    return str(argv[0]).strip().lower() == "mcp"


TOOLS_SCHEMA: List[Dict[str, Any]] = [
    {
        "name": "gomdedit_info",
        "description": (
            "Query GoMDEDIT version, Apache-2.0 license, offline status, non-overwrite "
            "guardrail status, supported text/code extensions, and available commands."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {},
            "additionalProperties": False,
        },
    },
    {
        "name": "gomdedit_audit",
        "description": (
            "Perform a read-only audit on a single file or directory. Reports encoding, "
            "UTF-8 double-encoded Mojibake detection, BOM, EOL style, line/char counts, "
            "Markdown headings, and issue counts without modifying any files."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "input_path": {
                    "type": "string",
                    "description": "Absolute path to a file or directory to inspect.",
                },
                "recursive": {
                    "type": "boolean",
                    "description": "Recursively scan subdirectories (default: true).",
                    "default": True,
                },
                "extensions": {
                    "type": "string",
                    "description": "Optional comma-separated extension filter, e.g. '.md,.txt,.json'.",
                },
            },
            "required": ["input_path"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gomdedit_check",
        "description": (
            "Perform a read-only compatibility and syntax check on a file or directory. "
            "Validates Markdown unclosed code fences, broken relative local image links, "
            "JSON syntax, cross-line HTML/XML tag matching, and encoding health."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "input_path": {
                    "type": "string",
                    "description": "Absolute path to a file or directory to validate.",
                },
                "recursive": {
                    "type": "boolean",
                    "description": "Recursively scan subdirectories (default: true).",
                    "default": True,
                },
                "extensions": {
                    "type": "string",
                    "description": "Optional comma-separated extension filter, e.g. '.md,.json,.html'.",
                },
            },
            "required": ["input_path"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gomdedit_fix_encoding",
        "description": (
            "Restore CP1252/Latin-1 double-encoded UTF-8 Mojibake and convert legacy "
            "Big5/GBK/UTF-16/BOM files to clean UTF-8 written atomically to a distinct "
            "output path or directory. Strictly refuses overwriting original source files."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "input_path": {
                    "type": "string",
                    "description": "Source file or directory path.",
                },
                "output": {
                    "type": "string",
                    "description": "Distinct destination file path or output directory outside input_path.",
                },
                "recursive": {
                    "type": "boolean",
                    "description": "Recursively process subdirectories when input_path is a folder (default: true).",
                    "default": True,
                },
                "extensions": {
                    "type": "string",
                    "description": "Optional comma-separated extension filter, e.g. '.md,.html,.txt'.",
                },
                "dry_run": {
                    "type": "boolean",
                    "description": "Preview planned changes without writing files (default: false).",
                    "default": False,
                },
            },
            "required": ["input_path", "output"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gomdedit_normalize",
        "description": (
            "Normalize line endings (lf or crlf) and strip UTF-8 BOM, writing clean UTF-8 "
            "files atomically to a distinct output path or directory. Strictly refuses "
            "overwriting original source files."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "input_path": {
                    "type": "string",
                    "description": "Source file or directory path.",
                },
                "output": {
                    "type": "string",
                    "description": "Distinct destination file path or output directory outside input_path.",
                },
                "eol": {
                    "type": "string",
                    "enum": ["lf", "crlf"],
                    "description": "Target line ending style (default: 'lf').",
                    "default": "lf",
                },
                "recursive": {
                    "type": "boolean",
                    "description": "Recursively process subdirectories when input_path is a folder (default: true).",
                    "default": True,
                },
                "extensions": {
                    "type": "string",
                    "description": "Optional comma-separated extension filter.",
                },
                "dry_run": {
                    "type": "boolean",
                    "description": "Preview planned changes without writing files (default: false).",
                    "default": False,
                },
            },
            "required": ["input_path", "output"],
            "additionalProperties": False,
        },
    },
    {
        "name": "gomdedit_batch",
        "description": (
            "Recursively batch-rebuild a source folder into a separate output directory: "
            "restores Mojibake, converts legacy encodings to clean UTF-8, normalizes EOL, "
            "strips BOM, and runs post-rebuild compatibility checks. Strictly refuses "
            "outputting onto or inside input_dir and skips ~$* / *.tmp files."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "input_dir": {
                    "type": "string",
                    "description": "Source folder containing Markdown, text, or code files.",
                },
                "output": {
                    "type": "string",
                    "description": "Separate destination directory strictly outside input_dir.",
                },
                "eol": {
                    "type": "string",
                    "enum": ["lf", "crlf"],
                    "description": "Target line ending style (default: 'lf').",
                    "default": "lf",
                },
                "recursive": {
                    "type": "boolean",
                    "description": "Recursively scan subdirectories (default: true).",
                    "default": True,
                },
                "extensions": {
                    "type": "string",
                    "description": "Optional comma-separated extension filter, e.g. '.md,.txt,.json'.",
                },
                "dry_run": {
                    "type": "boolean",
                    "description": "Preview planned rebuild without writing files (default: false).",
                    "default": False,
                },
            },
            "required": ["input_dir", "output"],
            "additionalProperties": False,
        },
    },
]


def _dispatch_tool(
    api: GoMDEditApi, name: str, arguments: Dict[str, Any]
) -> Tuple[Dict[str, Any], int]:
    try:
        if name == "gomdedit_info":
            return cmd_info()

        if name == "gomdedit_audit":
            if "input_path" not in arguments:
                return {"status": "error", "code": "INVALID_ARGUMENTS", "message": "Missing required argument: input_path"}, 2
            return cmd_audit(
                api,
                str(arguments["input_path"]),
                recursive=bool(arguments.get("recursive", True)),
                extensions=arguments.get("extensions"),
            )

        if name == "gomdedit_check":
            if "input_path" not in arguments:
                return {"status": "error", "code": "INVALID_ARGUMENTS", "message": "Missing required argument: input_path"}, 2
            return cmd_check(
                api,
                str(arguments["input_path"]),
                recursive=bool(arguments.get("recursive", True)),
                extensions=arguments.get("extensions"),
            )

        if name == "gomdedit_fix_encoding":
            if "input_path" not in arguments or "output" not in arguments:
                return {
                    "status": "error",
                    "code": "INVALID_ARGUMENTS",
                    "message": "Missing required arguments: input_path and output",
                }, 2
            return cmd_fix_encoding(
                api,
                str(arguments["input_path"]),
                str(arguments["output"]),
                recursive=bool(arguments.get("recursive", True)),
                extensions=arguments.get("extensions"),
                dry_run=bool(arguments.get("dry_run", False)),
            )

        if name == "gomdedit_normalize":
            if "input_path" not in arguments or "output" not in arguments:
                return {
                    "status": "error",
                    "code": "INVALID_ARGUMENTS",
                    "message": "Missing required arguments: input_path and output",
                }, 2
            return cmd_normalize(
                api,
                str(arguments["input_path"]),
                str(arguments["output"]),
                eol=str(arguments.get("eol", "lf")),
                recursive=bool(arguments.get("recursive", True)),
                extensions=arguments.get("extensions"),
                dry_run=bool(arguments.get("dry_run", False)),
            )

        if name == "gomdedit_batch":
            if "input_dir" not in arguments or "output" not in arguments:
                return {
                    "status": "error",
                    "code": "INVALID_ARGUMENTS",
                    "message": "Missing required arguments: input_dir and output",
                }, 2
            return cmd_batch(
                api,
                str(arguments["input_dir"]),
                str(arguments["output"]),
                eol=str(arguments.get("eol", "lf")),
                recursive=bool(arguments.get("recursive", True)),
                extensions=arguments.get("extensions"),
                dry_run=bool(arguments.get("dry_run", False)),
            )

        return {"status": "error", "code": "UNKNOWN_TOOL", "message": f"Unknown tool: {name}"}, 2
    except NonOverwriteError as exc:
        return {"status": "error", "code": "NON_OVERWRITE_VIOLATION", "message": str(exc)}, 2
    except (FileNotFoundError, ValueError) as exc:
        return {"status": "error", "code": "INVALID_INPUT", "message": str(exc)}, 2
    except Exception as exc:
        return {"status": "error", "code": "RUNTIME_ERROR", "message": str(exc)}, 1


def _write_rpc(message: Dict[str, Any]) -> None:
    if sys.stdout is None:
        return
    sys.stdout.write(json.dumps(message, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def serve_stdio() -> None:
    """Runs the newline-delimited JSON-RPC 2.0 MCP Server loop over stdio."""
    if sys.stdin is None or sys.stdout is None:
        return
    if hasattr(sys.stdin, "reconfigure"):
        sys.stdin.reconfigure(encoding="utf-8", errors="replace")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    api = GoMDEditApi()

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except json.JSONDecodeError:
            _write_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": "Parse error"},
                }
            )
            continue

        req_id = req.get("id")
        method = str(req.get("method", ""))
        params = req.get("params") or {}

        # Notifications (no id) require no response
        if req_id is None and method.startswith("notifications/"):
            continue

        if method == "initialize":
            _write_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "protocolVersion": PROTOCOL_VERSION,
                        "capabilities": {"tools": {}},
                        "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                    },
                }
            )
        elif method == "ping":
            _write_rpc({"jsonrpc": "2.0", "id": req_id, "result": {}})
        elif method == "tools/list":
            _write_rpc({"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS_SCHEMA}})
        elif method == "tools/call":
            tool_name = str(params.get("name", ""))
            tool_args = params.get("arguments") or {}
            if not isinstance(tool_args, dict):
                tool_args = {}
            res, exit_code = _dispatch_tool(api, tool_name, tool_args)
            res_with_code = dict(res)
            res_with_code["exitCode"] = exit_code
            is_err = res.get("status") == "error" or exit_code not in (0,)
            _write_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "result": {
                        "content": [
                            {
                                "type": "text",
                                "text": json.dumps(res_with_code, ensure_ascii=False, indent=2),
                            }
                        ],
                        "isError": bool(is_err),
                    },
                }
            )
        else:
            _write_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "error": {"code": -32601, "message": f"Method not found: {method}"},
                }
            )
