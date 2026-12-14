---
name: gomdedit-operator
description: Operate GoMDEDIT.exe via its built-in MCP server (GoMDEDIT.exe mcp) or Headless CLI to safely audit, validate, fix Mojibake/legacy encodings, normalize line endings, and batch-rebuild Markdown, text, JSON, HTML, and code directories without overwriting original source files.
---

# GoMDEDIT AI Operator Skill

Use this skill whenever the user asks you to audit, check syntax, repair double-encoded UTF-8 Mojibake or Big5/GBK/UTF-16 encodings, normalize line endings, or batch-rebuild document folders using **GoMDEDIT.exe**.

## 1. Execution Channel Priority

1. **Built-in MCP (Preferred when configured)**: Call the 6 native tools directly (`gomdedit_info`, `gomdedit_audit`, `gomdedit_check`, `gomdedit_fix_encoding`, `gomdedit_normalize`, `gomdedit_batch`).
   - Zero Python required on target PC: register `GoMDEDIT.exe` with `"args": ["mcp"]` (see `interfaces/mcp/mcp_config_example.json`).
2. **Headless CLI Fallback (When running in a shell)**: Invoke `GoMDEDIT.exe` directly with top-level subcommands (`info`, `audit`, `check`, `fix-encoding`, `normalize`, `batch`) and `--json --report <report.json>`.

## 2. Mandatory Safety Guardrails (NEVER VIOLATE)

1. **Never overwrite original source files**: `fix-encoding`, `normalize`, and `batch` strictly require a distinct `--output` file path or separate output directory completely outside the source folder. Violating this guardrail returns exit code `2` (`NON_OVERWRITE_VIOLATION`).
2. **Always audit before large batch runs**: Run `audit` first on multi-file directories so the user sees encoding, Mojibake, EOL, and issue counts before rebuilding.
3. **Capture structured reports and verify exit codes**: On Windows shells, pass `--json --report <path.json>` and wait synchronously (`Start-Process -Wait -PassThru` in PowerShell, or `subprocess.run` in Python), then check exit codes:
   - `0`: Success (`status == "ok"`).
   - `1`: Validation issues found (`check`), `FILE_LOCKED` (`retryable: true` — ask the user to close the locking app and retry), or partial file error (`items[]`).
   - `2`: Invalid arguments, missing path, or `NON_OVERWRITE_VIOLATION`.
4. **Respect list truncation (`max_items`)**: MCP scan/batch tools default to `max_items: 50` with problem items prioritized first and report `truncated`, `totalCount`, and `returnedCount`. Pass `max_items: 0` or run CLI `--report <path.json>` when the full item list is required.

## 3. Standard 4-Step Workflow

### Step 1: Verify Executable & Capabilities (`info`)
- MCP: call `gomdedit_info()`.
- CLI:
  ```powershell
  Start-Process -FilePath $exe -ArgumentList 'info','--json','--report','.\info.json' -Wait -PassThru
  Get-Content -Encoding UTF8 .\info.json
  ```

### Step 2: Read-Only Audit (`audit`)
- MCP: call `gomdedit_audit(input_path="<target_dir>", recursive=true)`.
- CLI:
  ```powershell
  & $exe audit "<target_dir>" --json --report ".\audit.json" | Out-Null
  ```
Summarize `summary.total`, `summary.needsAttention`, `summary.mojibakeDetected`, `summary.nonUtf8`, `summary.withBom`, and `summary.skipped`.

### Step 3: Safe Rebuild to Separate Output (`batch` / `fix-encoding` / `normalize`)
- Optional preview first (`dry_run=true` / `--dry-run`).
- MCP all-in-one folder rebuild:
  `gomdedit_batch(input_dir="<source_dir>", output="<separate_output_dir>", eol="lf")`
- CLI all-in-one folder rebuild:
  ```powershell
  & $exe batch "<source_dir>" --output "<separate_output_dir>" --eol lf --json --report ".\batch.json" | Out-Null
  ```
- For single-purpose runs, use `gomdedit_fix_encoding` / `fix-encoding` or `gomdedit_normalize` / `normalize` with a distinct `output` / `--output`.

### Step 4: Final Compatibility Validation (`check`)
- MCP: call `gomdedit_check(input_path="<separate_output_dir>")`.
- CLI:
  ```powershell
  & $exe check "<separate_output_dir>" --json --report ".\check.json" | Out-Null
  ```
Report `summary.totalIssues` and list any remaining `MD_UNCLOSED_FENCE`, `MD_BROKEN_LOCAL_IMAGE`, `JSON_SYNTAX_ERROR`, or `HTML_UNCLOSED_TAG` items.

## 4. Reference & License
- Full CLI / MCP schemas and Markdown authoring rules: `interfaces/AI_INTERFACE.md`.
- Licensed under **Apache License 2.0** (`LICENSE`, `NOTICE`).
