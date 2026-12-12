"""
Automated verification test suite for GoMDEDIT backend_shell API, packaged assets, and Zero-Emoji Policy.
Located in _scripts_and_tool/Testing_and_Debugging/test_suite.py
"""
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

PROJECT_ROOT = os.path.dirname(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
)
sys.path.insert(0, os.path.join(PROJECT_ROOT, "backend_shell"))

from webview.util import parse_file_type
from api import GoMDEditApi, parse_cli_paths
from cli import is_headless_cli_invocation, run_headless_cli
from mcp_server import is_mcp_invocation
from main import (
    start_single_instance_server,
    try_forward_to_running_instance,
    cleanup_instance_lock,
)

EMOJI_REGEX = re.compile(
    "["
    "\U0001F300-\U0001F9FF"  # Miscellaneous Symbols and Pictographs, Emoticons, Transport, Supplemental
    "\U0001FA00-\U0001FAFF"  # Symbols and Pictographs Extended-A
    "\u2600-\u26FF"          # Misc symbols
    "\u2700-\u27BF"          # Dingbats
    "]+",
    flags=re.UNICODE,
)


def check_zero_emojis() -> None:
    scan_targets = [
        os.path.join(PROJECT_ROOT, "AGENTS.md"),
        os.path.join(PROJECT_ROOT, "README.md"),
        os.path.join(PROJECT_ROOT, "Quick_Start.md"),
        os.path.join(PROJECT_ROOT, "backend_shell"),
        os.path.join(PROJECT_ROOT, "interfaces"),
        os.path.join(PROJECT_ROOT, "docs"),
        os.path.join(PROJECT_ROOT, "public_repo"),
        os.path.join(PROJECT_ROOT, "frontend", "src"),
    ]
    text_exts = {".md", ".py", ".ts", ".tsx", ".css", ".html", ".json", ".yml", ".yaml", ".ps1"}
    offenders = []

    for target in scan_targets:
        if not os.path.exists(target):
            continue
        if os.path.isfile(target):
            files_to_check = [target]
        else:
            files_to_check = []
            for root, _, files in os.walk(target):
                for fn in files:
                    if os.path.splitext(fn)[1].lower() in text_exts:
                        files_to_check.append(os.path.join(root, fn))

        for fp in files_to_check:
            with open(fp, "r", encoding="utf-8") as f:
                content = f.read()
            m = EMOJI_REGEX.search(content)
            if m:
                rel = os.path.relpath(fp, PROJECT_ROOT)
                offenders.append(f"{rel} (found {repr(m.group(0))})")

    assert not offenders, f"Zero-Emoji Policy violated in: {', '.join(offenders)}"


def run_tests() -> None:
    print("=== Running GoMDEDIT Automated Verification Suite ===")

    with tempfile.TemporaryDirectory() as tmpdir:
        cfg_dir = Path(tmpdir) / ".test_gomdedit_cfg"
        test_md = os.path.join(tmpdir, "sample.md")
        with open(test_md, "w", encoding="utf-8") as f:
            f.write("# Test Heading\n\n> [!NOTE]\n> Offline test content\n")

        api = GoMDEditApi(initial_path=test_md, config_dir=cfg_dir)

        # 1. Test initial state & startup file loading
        init_state = api.get_initial_state()
        assert init_state["startupFile"] is not None, "Startup file should be loaded"
        assert init_state["startupFile"]["name"] == "sample.md"
        assert "Test Heading" in init_state["startupFile"]["content"]
        print("[PASS] 1. Initial state & CLI file loading")

        # 2. Test pywebview parse_file_type filter strings
        all_filters = [
            "Markdown and Text Files (*.md;*.markdown;*.mdx;*.txt;*.json;*.yaml;*.yml;*.toml;*.ini;*.env;*.log;*.py;*.js;*.jsx;*.ts;*.tsx;*.css;*.scss;*.html;*.htm;*.xml;*.svg;*.sql;*.ps1;*.sh;*.bat;*.c;*.cpp;*.h;*.hpp;*.cs;*.java;*.go;*.rs;*.rb;*.php;*.csv)",
            "Markdown Files (*.md;*.markdown;*.mdx)",
            "Source Code Files (*.html;*.htm;*.xml;*.svg;*.css;*.scss;*.py;*.js;*.jsx;*.ts;*.tsx;*.sql;*.ps1;*.sh;*.bat;*.c;*.cpp;*.h;*.hpp;*.cs;*.java;*.go;*.rs;*.rb;*.php)",
            "Plain Text and Config Files (*.txt;*.log;*.csv;*.json;*.yaml;*.yml;*.toml;*.ini;*.env)",
            "Markdown Document (*.md)",
            "Plain Text (*.txt)",
            "Source Code and Markup (*.html;*.xml;*.css;*.py;*.js;*.ts;*.json;*.yaml;*.sql;*.ps1;*.sh;*.c;*.cpp;*.cs;*.java;*.go;*.rs)",
            "HTML Document (*.html)",
            "Image Files (*.png;*.svg;*.jpg;*.jpeg;*.webp;*.gif)",
            "All Files (*.*)",
        ]
        for flt in all_filters:
            desc, ext = parse_file_type(flt)
            assert desc and ext
        print("[PASS] 2. pywebview FileDialog filter regex validation")

        # 3. Test file:/// URI + #L3 line anchor parsing
        file_uri = f"file:///{test_md.replace(os.sep, '/')}#L3"
        read_res = api.read_file(file_uri)
        assert read_res["success"] is True
        assert read_res["lineTarget"] == 3
        print("[PASS] 3. Antigravity file:///path#L3 link & anchor resolution")

        # 4. Test saving file
        save_res = api.save_file(test_md, "# Updated Heading\n\nNew paragraph.")
        assert save_res["success"] is True
        re_read = api.read_file(test_md)
        assert "Updated Heading" in re_read["content"]
        print("[PASS] 4. UTF-8 file saving & re-reading")

        # 5. Test clipboard image saving into ./assets/ and resolving back to Data URL
        tiny_png = (
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        )
        img_res = api.save_clipboard_image(tiny_png, current_file_path=test_md, ext_hint="png")
        assert img_res["success"] is True
        assert img_res["relativePath"].startswith("./assets/img_")
        assert os.path.isfile(img_res["absolutePath"])

        resolved = api.resolve_local_image(img_res["relativePath"], current_file_path=test_md)
        assert resolved["success"] is True
        assert resolved["dataUrl"].startswith("data:image/png;base64,")
        print(f"[PASS] 5. Clipboard image saved to {img_res['relativePath']} & resolved to Data URL")

        # 6. Test folder tree scanning (including code & markup files)
        test_html = os.path.join(tmpdir, "index.html")
        with open(test_html, "w", encoding="utf-8") as f:
            f.write("<div class=\"box\">\n  <p>Hello</p>\n</div>\n")
        tree_res = api.get_folder_tree(tmpdir)
        assert tree_res["success"] is True
        names = [item["name"] for item in tree_res["tree"]]
        assert "sample.md" in names
        assert "index.html" in names
        print("[PASS] 6. Workspace folder tree recursive scanning")

        # 7. Verify frontend syntax highlighting, code assistant, syntax checker, and encoding helper modules
        utils_dir = os.path.join(PROJECT_ROOT, "frontend", "src", "utils")
        for mod_name in (
            "sourceHighlighter.ts",
            "codeAssistant.ts",
            "syntaxChecker.ts",
            "encodingHelper.ts",
        ):
            mod_path = os.path.join(utils_dir, mod_name)
            assert os.path.isfile(mod_path), f"Missing {mod_name}"
        print("[PASS] 7. Programming language syntax highlighter, code assistant, syntax checker & encoding helper modules verified")

        # 8. Test smart UTF-8 double-encoding Mojibake restoration & fault-tolerant decoding
        mojibake_sample = "<title>SampleApp – AIè³‡è½‰æ±‚è\x81·? éŸå™¨</title>"
        restored_text, was_fixed = GoMDEditApi.restore_utf8_mojibake(mojibake_sample)
        assert was_fixed is True
        assert "AI資轉求職" in restored_text
        assert "器</title>" in restored_text

        mojibake_file = os.path.join(tmpdir, "mojibake.html")
        with open(mojibake_file, "wb") as f:
            f.write(mojibake_sample.encode("utf-8"))
        moji_res = api.read_file(mojibake_file)
        assert moji_res["success"] is True
        assert moji_res["mojibakeFixed"] is True
        assert "AI資轉求職" in moji_res["content"]

        big5_file = os.path.join(tmpdir, "big5_doc.html")
        with open(big5_file, "wb") as f:
            f.write("<p>繁體中文測試文件</p>".encode("cp950"))
        big5_res = api.read_file_with_encoding(big5_file, "cp950")
        assert big5_res["success"] is True
        assert "繁體中文測試文件" in big5_res["content"]
        print("[PASS] 8. Smart UTF-8 double-encoded Mojibake restoration & manual encoding reload verified")

        # 9. Verify Carousel HTML placeholder isolation & Split View line-anchored block synchronization
        renderer_path = os.path.join(PROJECT_ROOT, "frontend", "src", "utils", "antigravityRenderer.ts")
        hybrid_path = os.path.join(PROJECT_ROOT, "frontend", "src", "components", "HybridEditor.tsx")
        checker_path = os.path.join(PROJECT_ROOT, "frontend", "src", "utils", "syntaxChecker.ts")
        statusbar_path = os.path.join(PROJECT_ROOT, "frontend", "src", "components", "StatusBar.tsx")
        with open(renderer_path, "r", encoding="utf-8") as f:
            renderer_src = f.read()
        with open(hybrid_path, "r", encoding="utf-8") as f:
            hybrid_src = f.read()
        with open(checker_path, "r", encoding="utf-8") as f:
            checker_src = f.read()
        with open(statusbar_path, "r", encoding="utf-8") as f:
            statusbar_src = f.read()
        assert "@@AGY_HTML_BLOCK_" in renderer_src, "Missing HTML block placeholder isolation in antigravityRenderer.ts"
        assert "buildPreviewLineAnchors" in hybrid_src, "Missing line-anchored Split View scroll synchronization in HybridEditor.tsx"
        assert "gomd-split-block" in hybrid_src, "Missing .gomd-split-block line anchors in HybridEditor.tsx"
        print("[PASS] 9. Carousel HTML placeholder isolation & Split View line-anchored scroll synchronization verified")

        # 10. Verify CRLF normalization, syntax diagnostic suggestions, Quick Fix & interactive diagnostics UI
        assert "applyDiagnosticQuickFix" in checker_src, "Missing applyDiagnosticQuickFix in syntaxChecker.ts"
        assert "suggestionZh" in checker_src and "suggestionEn" in checker_src, "Missing diagnostic suggestions in syntaxChecker.ts"
        assert r"replace(/\r\n?/g, '\n')" in checker_src, "Missing CRLF normalization in syntaxChecker.ts"
        assert "gomd-diag-dropdown" in statusbar_src, "Missing interactive diagnostic popup in StatusBar.tsx"
        assert "gomd-inline-diag-banner" in hybrid_src, "Missing inline diagnostic banner in HybridEditor.tsx"
        print("[PASS] 10. CRLF normalization, syntax diagnostic suggestions, Quick Fix & interactive diagnostics UI verified")

        # 11. Test CLI file argument parsing & Single-Instance multi-tab IPC forwarding
        second_md = os.path.join(tmpdir, "second_clicked.md")
        with open(second_md, "w", encoding="utf-8") as f:
            f.write("# Second Clicked File\n\nOpened via Explorer double-click.\n")

        parsed_args = parse_cli_paths(["--some-flag", f'"{test_md}"', second_md])
        assert len(parsed_args) == 2
        assert os.path.abspath(test_md) in parsed_args
        assert os.path.abspath(second_md) in parsed_args
        assert init_state.get("startupFolderPath") == os.path.abspath(tmpdir)

        ipc_srv = start_single_instance_server(api, config_dir=cfg_dir)
        assert ipc_srv is not None, "Single-Instance IPC server should start"
        try:
            forwarded = try_forward_to_running_instance([second_md], config_dir=cfg_dir)
            assert forwarded is True, "Second instance should forward path to running instance"
            cfg_after = api.get_initial_state()["config"]
            assert os.path.abspath(second_md) in cfg_after["recentFiles"]
        finally:
            cleanup_instance_lock(ipc_srv, config_dir=cfg_dir)
        print("[PASS] 11. CLI path normalization, instant startup & Single-Instance multi-tab IPC forwarding verified")

        # 12. Verify automatic programming language detection & one-click fence generation in Source Mode
        highlighter_path = os.path.join(
            PROJECT_ROOT, "frontend", "src", "utils", "sourceHighlighter.ts"
        )
        with open(highlighter_path, "r", encoding="utf-8") as f:
            highlighter_src = f.read()
        assert "detectCodeLanguage" in highlighter_src, "Missing detectCodeLanguage in sourceHighlighter.ts"
        assert "analyzeDocumentCodeLanguage" in highlighter_src, "Missing analyzeDocumentCodeLanguage in sourceHighlighter.ts"
        assert "applyDetectedCodeFence" in highlighter_src, "Missing applyDetectedCodeFence in sourceHighlighter.ts"
        assert "gomd-detected-lang-pill" in hybrid_src, "Missing floating detected language pill in HybridEditor.tsx"
        assert "gomd-detected-status-btn" in statusbar_src, "Missing detected language badge in StatusBar.tsx"
        print("[PASS] 12. Automatic programming language detection & one-click Markdown code fence generation verified")

        # 13. Verify Ctrl+P & Ctrl+H shortcut bindings, MD logo badge & native WebView2 print dialog bridge
        app_tsx_path = os.path.join(PROJECT_ROOT, "frontend", "src", "App.tsx")
        navbar_tsx_path = os.path.join(PROJECT_ROOT, "frontend", "src", "components", "TopNavbar.tsx")
        bridge_ts_path = os.path.join(PROJECT_ROOT, "frontend", "src", "services", "bridge.ts")
        icon_gen_path = os.path.join(PROJECT_ROOT, "_scripts_and_tool", "Build_and_Packaging", "icon_gen.py")
        with open(app_tsx_path, "r", encoding="utf-8") as f:
            app_tsx_src = f.read()
        with open(navbar_tsx_path, "r", encoding="utf-8") as f:
            navbar_tsx_src = f.read()
        with open(bridge_ts_path, "r", encoding="utf-8") as f:
            bridge_ts_src = f.read()
        with open(icon_gen_path, "r", encoding="utf-8") as f:
            icon_gen_src = f.read()
        assert '<div className="logo-md">MD</div>' in navbar_tsx_src, "TopNavbar logo badge should be MD"
        assert '<div className="logo-md">MD</div>' in app_tsx_src, "Empty workspace logo badge should be MD"
        assert '"MD"' in icon_gen_src, "icon_gen.py should render MD logo"
        assert "key === 'p'" in app_tsx_src and "handlePrintPdf()" in app_tsx_src, "Missing Ctrl+P shortcut handler in App.tsx"
        assert "key === 'h'" in app_tsx_src and "handleOpenSearchOrReplace('replace')" in app_tsx_src, "Missing Ctrl+H shortcut handler in App.tsx"
        assert "printDocument" in bridge_ts_src, "Missing printDocument in bridge.ts"
        assert hasattr(api, "print_document"), "Missing print_document on GoMDEditApi"
        assert hasattr(api, "select_watermark_image"), "Missing select_watermark_image on GoMDEditApi"
        assert "printContainerRef" in hybrid_src, "Missing printContainerRef hydration in HybridEditor.tsx"
        print("[PASS] 13. Ctrl+P & Ctrl+H shortcut bindings, MD logo badge & native WebView2 ShowPrintUI bridge verified")

        # 14. Verify Print & Watermark Modal, SVG watermark renderer & startup enabled=False reset
        wm_renderer_path = os.path.join(
            PROJECT_ROOT, "frontend", "src", "utils", "watermarkRenderer.ts"
        )
        wm_modal_path = os.path.join(
            PROJECT_ROOT, "frontend", "src", "components", "PrintWatermarkModal.tsx"
        )
        assert os.path.isfile(wm_renderer_path), "Missing watermarkRenderer.ts"
        assert os.path.isfile(wm_modal_path), "Missing PrintWatermarkModal.tsx"
        with open(wm_renderer_path, "r", encoding="utf-8") as f:
            wm_renderer_src = f.read()
        assert "buildWatermarkSvgHtml" in wm_renderer_src, "Missing buildWatermarkSvgHtml in watermarkRenderer.ts"
        assert "gomd-print-watermark-overlay" in hybrid_src, "Missing .gomd-print-watermark-overlay in HybridEditor.tsx"

        # Save watermark with enabled=True and custom text, then simulate app restart
        api.save_config(
            {
                "watermark": {
                    "enabled": True,
                    "mode": "text",
                    "text": "DO NOT COPY",
                    "layout": "center",
                    "opacity": 0.22,
                    "rotate": -45,
                    "scale": 1.25,
                    "color": "#dc2626",
                }
            }
        )
        restarted_api = GoMDEditApi(config_dir=cfg_dir)
        restarted_wm = restarted_api.get_initial_state()["config"]["watermark"]
        assert restarted_wm["enabled"] is False, "Watermark enabled must reset to False on startup"
        assert restarted_wm["text"] == "DO NOT COPY", "Saved watermark text should persist across restarts"
        assert restarted_wm["layout"] == "center", "Saved watermark layout should persist across restarts"
        assert restarted_wm["rotate"] == -45, "Saved watermark rotation should persist across restarts"
        print("[PASS] 14. Print & Watermark Modal, SVG overlay & startup enabled=False persistence verified")

        # 15. Verify MS Office clipboard paste disambiguation & Excel/Word table-to-Markdown conversion
        clipboard_helper_path = os.path.join(
            PROJECT_ROOT, "frontend", "src", "utils", "clipboardHelper.ts"
        )
        assert os.path.isfile(clipboard_helper_path), "Missing clipboardHelper.ts"
        with open(clipboard_helper_path, "r", encoding="utf-8") as f:
            clipboard_helper_src = f.read()
        assert "resolveClipboardPasteAction" in clipboard_helper_src, "Missing resolveClipboardPasteAction in clipboardHelper.ts"
        assert "extractTableFromHtml" in clipboard_helper_src, "Missing extractTableFromHtml in clipboardHelper.ts"
        assert "extractTableFromTsv" in clipboard_helper_src, "Missing extractTableFromTsv in clipboardHelper.ts"
        assert "formatMatrixAsMarkdownTable" in clipboard_helper_src, "Missing formatMatrixAsMarkdownTable in clipboardHelper.ts"
        assert "insertMarkdownTableAtSelection" in clipboard_helper_src, "Missing insertMarkdownTableAtSelection in clipboardHelper.ts"
        assert "totalCells < 2" in clipboard_helper_src, "1x1 single cell exclusion rule missing in clipboardHelper.ts"
        assert "resolveClipboardPasteAction" in hybrid_src, "HybridEditor.tsx must use resolveClipboardPasteAction"
        assert "clipboardData.getData('text/plain')" in hybrid_src, "HybridEditor.tsx must inspect text/plain before image items"
        assert "clipboardData.getData('text/html')" in hybrid_src, "HybridEditor.tsx must inspect text/html for Office tables"
        print("[PASS] 15. MS Office clipboard text/image disambiguation & Excel/Word table-to-Markdown conversion verified")

        # 16. Verify Unified Headless CLI (info, audit, check, fix-encoding, normalize, batch & strict NON_OVERWRITE_VIOLATION)
        assert is_headless_cli_invocation(["info"]) is True
        assert is_headless_cli_invocation(["audit", tmpdir]) is True
        assert is_headless_cli_invocation(["check", tmpdir]) is True
        assert is_headless_cli_invocation(["fix-encoding", tmpdir]) is True
        assert is_headless_cli_invocation(["normalize", tmpdir]) is True
        assert is_headless_cli_invocation(["batch", tmpdir]) is True
        assert is_headless_cli_invocation(["--version"]) is True
        assert is_headless_cli_invocation(["--help"]) is True
        assert is_headless_cli_invocation(["--cli", "audit", tmpdir]) is False, "Legacy --cli prefix must be removed"
        assert is_headless_cli_invocation(["inspect", tmpdir]) is False, "Legacy inspect command must be removed"
        assert is_headless_cli_invocation(["sample.md"]) is False
        assert is_mcp_invocation(["mcp"]) is True
        assert is_mcp_invocation(["sample.md"]) is False

        cli_src_dir = os.path.join(tmpdir, "cli_source")
        os.makedirs(os.path.join(cli_src_dir, "nested"), exist_ok=True)
        cli_moji_file = os.path.join(cli_src_dir, "nested", "legacy_moji.md")
        moji_orig_bytes = "# SampleApp – AIè³‡è½‰æ±‚è\x81·\r\n\r\n```python\r\nprint(1)\r\n```\r\n".encode("utf-8")
        with open(cli_moji_file, "wb") as f:
            f.write(moji_orig_bytes)
        cli_bad_json = os.path.join(cli_src_dir, "broken.json")
        with open(cli_bad_json, "w", encoding="utf-8") as f:
            f.write('{"a": 1, }')
        # Skippable lock & temp files must be ignored automatically
        with open(os.path.join(cli_src_dir, "~$locked.md"), "w", encoding="utf-8") as f:
            f.write("# lock\n")
        with open(os.path.join(cli_src_dir, "scratch.tmp"), "w", encoding="utf-8") as f:
            f.write("temp")

        info_report = os.path.join(tmpdir, "info_report.json")
        assert run_headless_cli(["info", "--json", "--report", info_report]) == 0
        info_data = json.loads(Path(info_report).read_text(encoding="utf-8"))
        assert info_data["app"] == "GoMDEDIT" and info_data["offline"] is True
        assert info_data["version"] == "2.0.0"
        assert info_data["license"] == "Apache-2.0"
        assert info_data["nonOverwriteGuardrail"] is True
        assert info_data["mcpCommand"] == ["GoMDEDIT.exe", "mcp"]

        audit_report = os.path.join(tmpdir, "audit_report.json")
        assert run_headless_cli(["audit", cli_src_dir, "--json", "--report", audit_report]) == 0
        audit_data = json.loads(Path(audit_report).read_text(encoding="utf-8"))
        assert audit_data["summary"]["total"] == 2
        assert audit_data["summary"]["skipped"] >= 2
        assert audit_data["summary"]["mojibakeDetected"] == 1
        moji_entry = [x for x in audit_data["items"] if x["name"] == "legacy_moji.md"][0]
        assert moji_entry["mojibakeDetected"] is True
        assert moji_entry["eol"] == "CRLF"

        # Strict Non-Overwrite Guardrail: same-file overwrite -> exit code 2
        ow_file_report = os.path.join(tmpdir, "ow_file.json")
        assert run_headless_cli(["fix-encoding", cli_moji_file, "--output", cli_moji_file, "--report", ow_file_report]) == 2
        assert json.loads(Path(ow_file_report).read_text(encoding="utf-8"))["code"] == "NON_OVERWRITE_VIOLATION"

        # Strict Non-Overwrite Guardrail: batch output inside source -> exit code 2
        ow_dir_report = os.path.join(tmpdir, "ow_dir.json")
        assert run_headless_cli(["batch", cli_src_dir, "--output", os.path.join(cli_src_dir, "out_inside"), "--report", ow_dir_report]) == 2
        assert json.loads(Path(ow_dir_report).read_text(encoding="utf-8"))["code"] == "NON_OVERWRITE_VIOLATION"

        # Dry-run fix-encoding must not create output file
        fixed_single_out = os.path.join(tmpdir, "fixed_single.md")
        dry_report = os.path.join(tmpdir, "fix_dry.json")
        assert run_headless_cli(["fix-encoding", cli_moji_file, "--output", fixed_single_out, "--dry-run", "--report", dry_report]) == 0
        assert not os.path.exists(fixed_single_out)
        assert json.loads(Path(dry_report).read_text(encoding="utf-8"))["summary"]["written"] == 0

        # Real fix-encoding writes clean UTF-8 to separate output, leaving original untouched
        fix_report = os.path.join(tmpdir, "fix_apply.json")
        assert run_headless_cli(["fix-encoding", cli_moji_file, "--output", fixed_single_out, "--report", fix_report]) == 0
        assert "AI資轉求職" in Path(fixed_single_out).read_text(encoding="utf-8")
        assert Path(cli_moji_file).read_bytes() == moji_orig_bytes, "Original file must never be modified"

        # Normalize to separate output
        norm_single_out = os.path.join(tmpdir, "norm_single.md")
        norm_report = os.path.join(tmpdir, "norm.json")
        assert run_headless_cli(["normalize", fixed_single_out, "--output", norm_single_out, "--eol", "lf", "--report", norm_report]) == 0
        assert b"\r\n" not in Path(norm_single_out).read_bytes()

        # All-in-one safe batch rebuild with --extensions filter
        batch_out_dir = os.path.join(tmpdir, "cli_batch_rebuilt")
        batch_report = os.path.join(tmpdir, "batch.json")
        assert run_headless_cli(["batch", cli_src_dir, "--output", batch_out_dir, "--eol", "lf", "--extensions", ".md", "--report", batch_report]) == 0
        batch_data = json.loads(Path(batch_report).read_text(encoding="utf-8"))
        assert batch_data["summary"]["total"] == 1
        assert batch_data["summary"]["written"] == 1
        assert batch_data["summary"]["mojibakeRestored"] == 1
        rebuilt_md = Path(batch_out_dir) / "nested" / "legacy_moji.md"
        assert rebuilt_md.is_file()
        assert "AI資轉求職" in rebuilt_md.read_text(encoding="utf-8")
        assert b"\r\n" not in rebuilt_md.read_bytes()
        assert Path(cli_moji_file).read_bytes() == moji_orig_bytes

        # Check catches JSON syntax error (exit code 1) and passes on rebuilt clean Markdown (exit code 0)
        check_bad_report = os.path.join(tmpdir, "check_bad.json")
        assert run_headless_cli(["check", cli_bad_json, "--report", check_bad_report]) == 1
        check_bad_data = json.loads(Path(check_bad_report).read_text(encoding="utf-8"))
        assert check_bad_data["items"][0]["issues"][0]["code"] == "JSON_SYNTAX_ERROR"

        check_ok_report = os.path.join(tmpdir, "check_ok.json")
        assert run_headless_cli(["check", str(rebuilt_md), "--report", check_ok_report]) == 0
        print("[PASS] 16. Unified Headless CLI (info/audit/check/fix-encoding/normalize/batch & strict NON_OVERWRITE_VIOLATION) verified")

        # 17. Verify Built-in Zero-Dependency stdio MCP Server (JSON-RPC 2.0) end-to-end
        main_py = os.path.join(PROJECT_ROOT, "backend_shell", "main.py")
        mcp_out_dir = os.path.join(tmpdir, "mcp_batch_out")
        mcp_requests = [
            {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05"}},
            {"jsonrpc": "2.0", "method": "notifications/initialized"},
            {"jsonrpc": "2.0", "id": 2, "method": "ping"},
            {"jsonrpc": "2.0", "id": 3, "method": "tools/list"},
            {"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "gomdedit_info", "arguments": {}}},
            {"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {"name": "gomdedit_audit", "arguments": {"input_path": cli_src_dir}}},
            {"jsonrpc": "2.0", "id": 6, "method": "tools/call", "params": {"name": "gomdedit_batch", "arguments": {"input_dir": cli_src_dir, "output": mcp_out_dir, "extensions": ".md", "eol": "lf"}}},
            {"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "gomdedit_batch", "arguments": {"input_dir": cli_src_dir, "output": cli_src_dir}}},
        ]
        mcp_stdin = "\n".join(json.dumps(r, ensure_ascii=False) for r in mcp_requests) + "\n"
        proc = subprocess.run(
            [sys.executable, main_py, "mcp"],
            input=mcp_stdin,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=30,
            check=True,
        )
        rpc_resps = {
            json.loads(line)["id"]: json.loads(line)
            for line in proc.stdout.splitlines()
            if line.strip()
        }
        assert rpc_resps[1]["result"]["serverInfo"]["name"] == "gomdedit-mcp"
        assert rpc_resps[1]["result"]["serverInfo"]["version"] == "2.0.0"
        assert rpc_resps[2]["result"] == {}
        tool_names = [t["name"] for t in rpc_resps[3]["result"]["tools"]]
        assert tool_names == [
            "gomdedit_info",
            "gomdedit_audit",
            "gomdedit_check",
            "gomdedit_fix_encoding",
            "gomdedit_normalize",
            "gomdedit_batch",
        ]
        info_mcp = json.loads(rpc_resps[4]["result"]["content"][0]["text"])
        assert rpc_resps[4]["result"]["isError"] is False
        assert info_mcp["license"] == "Apache-2.0"
        audit_mcp = json.loads(rpc_resps[5]["result"]["content"][0]["text"])
        assert audit_mcp["summary"]["total"] == 2
        batch_mcp = json.loads(rpc_resps[6]["result"]["content"][0]["text"])
        assert rpc_resps[6]["result"]["isError"] is False
        assert batch_mcp["summary"]["written"] == 1
        assert (Path(mcp_out_dir) / "nested" / "legacy_moji.md").is_file()
        ow_mcp = json.loads(rpc_resps[7]["result"]["content"][0]["text"])
        assert rpc_resps[7]["result"]["isError"] is True
        assert ow_mcp["code"] == "NON_OVERWRITE_VIOLATION"
        print("[PASS] 17. Built-in stdio MCP Server (initialize, ping, 6 tools, batch & NON_OVERWRITE_VIOLATION) verified")

        # 18. Verify Frontend Modern Web Security, Performance, Native <dialog> & A11y Upgrades (P0-P3)
        sanitizer_path = os.path.join(PROJECT_ROOT, "frontend", "src", "utils", "htmlSanitizer.ts")
        assert os.path.isfile(sanitizer_path), "htmlSanitizer.ts must exist"
        sanitizer_src = Path(sanitizer_path).read_text(encoding="utf-8")
        assert "sanitizeRenderedHtml" in sanitizer_src
        assert "'script'" in sanitizer_src and "'iframe'" in sanitizer_src
        assert "javascript:" in sanitizer_src

        renderer_src = Path(PROJECT_ROOT, "frontend", "src", "utils", "antigravityRenderer.ts").read_text(encoding="utf-8")
        assert "sanitizeRenderedHtml" in renderer_src

        searchbar_src = Path(PROJECT_ROOT, "frontend", "src", "components", "SearchBar.tsx").read_text(encoding="utf-8")
        assert "isComposing" in searchbar_src and "keyCode === 229" in searchbar_src
        assert "useMemo" in searchbar_src and 'role="search"' in searchbar_src

        hybrid_src = Path(PROJECT_ROOT, "frontend", "src", "components", "HybridEditor.tsx").read_text(encoding="utf-8")
        assert "RenderedMarkdownBlock" in hybrid_src
        assert "printActive" in hybrid_src
        assert "stage.replaceChildren(pre)" in hybrid_src
        assert "<dialog" in hybrid_src and "dialog.showModal()" in hybrid_src
        assert "prefers-reduced-motion: reduce" in hybrid_src

        wm_modal_src = Path(PROJECT_ROOT, "frontend", "src", "components", "PrintWatermarkModal.tsx").read_text(encoding="utf-8")
        assert "<dialog" in wm_modal_src and "dialog.showModal()" in wm_modal_src
        assert "closedby" in wm_modal_src and "aria-labelledby" in wm_modal_src
        assert "isComposing" in wm_modal_src

        navbar_src = Path(PROJECT_ROOT, "frontend", "src", "components", "TopNavbar.tsx").read_text(encoding="utf-8")
        assert "aria-label=" in navbar_src and "aria-expanded={menuOpen}" in navbar_src and "aria-pressed=" in navbar_src

        statusbar_src = Path(PROJECT_ROOT, "frontend", "src", "components", "StatusBar.tsx").read_text(encoding="utf-8")
        assert "useMemo" in statusbar_src and "aria-pressed=" in statusbar_src and "aria-expanded={encMenuOpen}" in statusbar_src

        tabbar_src = Path(PROJECT_ROOT, "frontend", "src", "components", "TabBar.tsx").read_text(encoding="utf-8")
        assert 'role="tablist"' in tabbar_src and 'role="tab"' in tabbar_src and "aria-selected={isActive}" in tabbar_src

        sidebar_src = Path(PROJECT_ROOT, "frontend", "src", "components", "Sidebar.tsx").read_text(encoding="utf-8")
        assert 'role="tablist"' in sidebar_src and "aria-expanded={expanded}" in sidebar_src

        css_src = Path(PROJECT_ROOT, "frontend", "src", "index.css").read_text(encoding="utf-8")
        assert "color-scheme: light;" in css_src and "color-scheme: dark;" in css_src
        assert "content-visibility: auto;" in css_src
        assert "overscroll-behavior: contain;" in css_src
        assert ":focus-visible" in css_src
        assert "prefers-reduced-motion: reduce" in css_src
        print("[PASS] 18. Frontend Modern Web Security, Performance, Native <dialog>, A11y & Theme Contrast checks verified")

        # 19. Test Zero-Emoji Policy across source, interfaces, docs & public_repo
        check_zero_emojis()
        print("[PASS] 19. Project-wide Zero-Emoji Policy verification (100% Line-Art SVG / Clean Text)")

    print("=== ALL GoMDEDIT TESTS PASSED SUCCESSFULLY! ===")


if __name__ == "__main__":
    run_tests()
