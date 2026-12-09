"""
GoMDEditApi — Python Native Bridge for PyWebView.
Handles local file I/O, folder tree scanning, clipboard image saving to ./assets/,
local image resolution to Data URLs, HTML export, and persistent user configuration.
"""
from __future__ import annotations

import base64
import datetime
import json
import mimetypes
import os
import re
import sys
import urllib.parse
from pathlib import Path
from typing import TYPE_CHECKING, Any, Dict, List, Optional, Union

if TYPE_CHECKING:
    import webview


def _get_webview():
    import webview as _webview

    return _webview


SUPPORTED_TEXT_EXTENSIONS = {
    ".md", ".markdown", ".mdx", ".txt", ".text", ".log",
    ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf", ".env",
    ".py", ".js", ".jsx", ".ts", ".tsx", ".css", ".scss", ".html", ".htm",
    ".xml", ".svg", ".sql", ".sh", ".bash", ".ps1", ".bat", ".cmd",
    ".csv", ".tsv", ".rst", ".tex", ".c", ".cpp", ".h", ".hpp", ".java",
    ".go", ".rs", ".rb", ".php", ".cs", ".gitignore", ".dockerfile"
}

IGNORED_DIRS = {
    ".git", "node_modules", ".venv", "venv", "__pycache__",
    "dist", "build", ".next", ".idea", ".vscode", "target"
}


def normalize_cli_path_arg(raw_arg: str) -> Optional[str]:
    """
    Cleans a single CLI argument (stripping quotes, file:// URI prefix, URL encoding)
    and returns a normalized absolute path (preserving optional #L<line> anchor)
    if the target file or directory exists on disk.
    """
    if not raw_arg:
        return None
    cleaned = raw_arg.strip().strip('"').strip("'").strip()
    if not cleaned or cleaned.startswith("-"):
        return None

    anchor_suffix = ""
    if "#" in cleaned and not os.path.exists(cleaned):
        base_part, anchor_part = cleaned.split("#", 1)
        if re.match(r"^L\d+$", anchor_part, re.IGNORECASE):
            cleaned = base_part
            anchor_suffix = f"#{anchor_part}"

    if cleaned.startswith("file:///"):
        cleaned = urllib.parse.unquote(cleaned[8:])
        if os.name == "nt":
            cleaned = cleaned.replace("/", "\\")
        else:
            cleaned = "/" + cleaned
    elif cleaned.startswith("file://"):
        cleaned = urllib.parse.unquote(cleaned[7:])

    try:
        abs_p = os.path.abspath(cleaned)
        if os.path.exists(abs_p):
            return f"{abs_p}{anchor_suffix}"
    except Exception:
        pass
    return None


def parse_cli_paths(raw_args: List[str]) -> List[str]:
    """
    Extracts all valid existing file or directory paths from command-line arguments.
    """
    results: List[str] = []
    seen: set[str] = set()
    for arg in raw_args:
        norm = normalize_cli_path_arg(arg)
        if norm and norm not in seen:
            seen.add(norm)
            results.append(norm)
    return results


class GoMDEditApi:
    def __init__(
        self,
        initial_path: Optional[Union[str, List[str]]] = None,
        config_dir: Optional[Path] = None,
    ):
        self._window: Optional[webview.Window] = None
        if isinstance(initial_path, (list, tuple)):
            self.initial_paths: List[str] = [str(p) for p in initial_path if p]
            self.initial_path: Optional[str] = (
                self.initial_paths[0] if self.initial_paths else None
            )
        elif isinstance(initial_path, str) and initial_path.strip():
            self.initial_paths = [initial_path.strip()]
            self.initial_path = initial_path.strip()
        else:
            self.initial_paths = []
            self.initial_path = None

        self.config_dir = config_dir if config_dir else (Path.home() / ".gomdedit")
        self.config_file = self.config_dir / "config.json"
        self._ensure_config()
        self._reset_watermark_enabled_on_startup()

    def set_window(self, window: webview.Window) -> None:
        self._window = window

    @staticmethod
    def _default_watermark_config() -> Dict[str, Any]:
        return {
            "enabled": False,
            "mode": "text",
            "text": "CONFIDENTIAL",
            "includeDate": False,
            "includeFilename": False,
            "imageDataUrl": "",
            "imageName": "",
            "layout": "tiled",
            "density": "normal",
            "opacity": 0.14,
            "rotate": -30,
            "scale": 1.0,
            "color": "#52525b",
        }

    def _reset_watermark_enabled_on_startup(self) -> None:
        try:
            cfg = self._load_config_dict()
            wm = dict(self._default_watermark_config())
            if isinstance(cfg.get("watermark"), dict):
                wm.update(cfg["watermark"])
            wm["enabled"] = False
            cfg["watermark"] = wm
            self.config_file.write_text(
                json.dumps(cfg, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except Exception:
            pass

    def _ensure_config(self) -> None:
        try:
            self.config_dir.mkdir(parents=True, exist_ok=True)
            if not self.config_file.exists():
                default_cfg = {
                    "theme": "light",
                    "language": "zh",
                    "autoSave": True,
                    "editorMode": "live",
                    "focusMode": False,
                    "typewriterMode": False,
                    "sidebarOpen": True,
                    "sidebarTab": "outline",
                    "recentFiles": [],
                    "recentFolders": [],
                    "lastFolder": "",
                    "watermark": self._default_watermark_config(),
                }
                self.config_file.write_text(
                    json.dumps(default_cfg, ensure_ascii=False, indent=2),
                    encoding="utf-8",
                )
        except Exception:
            pass

    def _load_config_dict(self) -> Dict[str, Any]:
        base = {
            "theme": "light",
            "language": "zh",
            "autoSave": True,
            "editorMode": "live",
            "focusMode": False,
            "typewriterMode": False,
            "sidebarOpen": True,
            "sidebarTab": "outline",
            "recentFiles": [],
            "recentFolders": [],
            "lastFolder": "",
            "watermark": self._default_watermark_config(),
        }
        try:
            if self.config_file.exists():
                loaded = json.loads(self.config_file.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    wm = self._default_watermark_config()
                    if isinstance(loaded.get("watermark"), dict):
                        wm.update(loaded["watermark"])
                    base.update(loaded)
                    base["watermark"] = wm
        except Exception:
            pass
        return base

    def _save_config_dict(self, data: Dict[str, Any]) -> None:
        try:
            current = self._load_config_dict()
            if isinstance(data.get("watermark"), dict):
                merged_wm = dict(current.get("watermark") or self._default_watermark_config())
                merged_wm.update(data["watermark"])
                data = {**data, "watermark": merged_wm}
            current.update(data)
            self.config_file.write_text(
                json.dumps(current, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except Exception:
            pass

    def _add_recent_file(self, file_path: str) -> None:
        cfg = self._load_config_dict()
        recents: List[str] = cfg.get("recentFiles", [])
        norm = os.path.abspath(file_path)
        recents = [p for p in recents if os.path.abspath(p) != norm]
        recents.insert(0, norm)
        cfg["recentFiles"] = recents[:15]
        self._save_config_dict(cfg)

    def _add_recent_folder(self, folder_path: str) -> None:
        cfg = self._load_config_dict()
        recents: List[str] = cfg.get("recentFolders", [])
        norm = os.path.abspath(folder_path)
        recents = [p for p in recents if os.path.abspath(p) != norm]
        recents.insert(0, norm)
        cfg["recentFolders"] = recents[:10]
        cfg["lastFolder"] = norm
        self._save_config_dict(cfg)

    @staticmethod
    def _char_to_high_byte(cp: int) -> int:
        if 0x80 <= cp <= 0xFF:
            return cp
        cp1252_map = {
            0x20AC: 0x80,
            0x201A: 0x82,
            0x0192: 0x83,
            0x201E: 0x84,
            0x2026: 0x85,
            0x2020: 0x86,
            0x2021: 0x87,
            0x02C6: 0x88,
            0x2030: 0x89,
            0x0160: 0x8A,
            0x2039: 0x8B,
            0x0152: 0x8C,
            0x017D: 0x8E,
            0x2018: 0x91,
            0x2019: 0x92,
            0x201C: 0x93,
            0x201D: 0x94,
            0x2022: 0x95,
            0x2013: 0x96,
            0x2014: 0x97,
            0x02DC: 0x98,
            0x2122: 0x99,
            0x0161: 0x9A,
            0x203A: 0x9B,
            0x0153: 0x9C,
            0x017E: 0x9E,
            0x0178: 0x9F,
        }
        return cp1252_map.get(cp, -1)

    @classmethod
    def restore_utf8_mojibake(cls, text: str) -> tuple[str, bool]:
        """
        Detects and restores double-encoded UTF-8 Mojibake (where UTF-8 bytes were
        interpreted as Windows-1252 / Latin-1 and re-saved as UTF-8, e.g. 'AIè³‡è½‰...' -> 'AI資轉...').
        Processes valid 2/3/4-byte UTF-8 sequences within high-byte runs while preserving
        standalone punctuation (like en-dash – or copyright ©) and surviving broken '?' bytes.
        """
        if not text:
            return text, False

        out_parts: List[str] = []
        total_fixed = 0
        run_chars: List[str] = []
        run_bytes: List[int] = []

        def flush_run() -> None:
            nonlocal total_fixed
            if not run_chars:
                return
            if len(run_chars) == 1:
                out_parts.append(run_chars[0])
            else:
                i = 0
                n = len(run_bytes)
                while i < n:
                    b0 = run_bytes[i]
                    # 3-byte UTF-8 sequence (CJK & symbols)
                    if (
                        0xE0 <= b0 <= 0xEF
                        and i + 2 < n
                        and (run_bytes[i + 1] & 0xC0) == 0x80
                        and (run_bytes[i + 2] & 0xC0) == 0x80
                    ):
                        try:
                            decoded = bytes(run_bytes[i : i + 3]).decode("utf-8")
                            out_parts.append(decoded)
                            total_fixed += 1
                            i += 3
                            continue
                        except UnicodeDecodeError:
                            pass
                    # 4-byte UTF-8 sequence
                    if (
                        0xF0 <= b0 <= 0xF4
                        and i + 3 < n
                        and (run_bytes[i + 1] & 0xC0) == 0x80
                        and (run_bytes[i + 2] & 0xC0) == 0x80
                        and (run_bytes[i + 3] & 0xC0) == 0x80
                    ):
                        try:
                            decoded = bytes(run_bytes[i : i + 4]).decode("utf-8")
                            out_parts.append(decoded)
                            total_fixed += 1
                            i += 4
                            continue
                        except UnicodeDecodeError:
                            pass
                    # 2-byte UTF-8 sequence
                    if (
                        0xC2 <= b0 <= 0xDF
                        and i + 1 < n
                        and (run_bytes[i + 1] & 0xC0) == 0x80
                    ):
                        try:
                            decoded = bytes(run_bytes[i : i + 2]).decode("utf-8")
                            out_parts.append(decoded)
                            total_fixed += 1
                            i += 2
                            continue
                        except UnicodeDecodeError:
                            pass
                    out_parts.append(run_chars[i])
                    i += 1
            run_chars.clear()
            run_bytes.clear()

        for ch in text:
            hb = cls._char_to_high_byte(ord(ch))
            if hb != -1:
                run_chars.append(ch)
                run_bytes.append(hb)
            else:
                flush_run()
                out_parts.append(ch)
        flush_run()

        if total_fixed == 0:
            return text, False
        return "".join(out_parts), True

    def _decode_file_bytes(self, raw: bytes) -> tuple[str, str, bool]:
        # 1. Explicit BOM checks
        if raw.startswith(b"\xef\xbb\xbf"):
            base_text = raw.decode("utf-8-sig", errors="replace")
            restored, fixed = self.restore_utf8_mojibake(base_text)
            if fixed:
                return restored, "UTF-8 (FIXED)", True
            return base_text, "UTF-8-BOM", False

        if raw.startswith(b"\xff\xfe"):
            return raw[2:].decode("utf-16-le", errors="replace"), "UTF-16LE", False
        if raw.startswith(b"\xfe\xff"):
            return raw[2:].decode("utf-16-be", errors="replace"), "UTF-16BE", False

        # 2. Strict UTF-8 check
        try:
            strict_utf8 = raw.decode("utf-8")
            restored, fixed = self.restore_utf8_mojibake(strict_utf8)
            if fixed:
                return restored, "UTF-8 (FIXED)", True
            return strict_utf8, "UTF-8", False
        except UnicodeDecodeError:
            pass

        # 3. Check if the file is predominantly UTF-8 with a few damaged non-UTF-8 bytes
        # (Prevents falling back to Latin-1 and turning all UTF-8 Chinese characters into mojibake!)
        lossy_utf8 = raw.decode("utf-8", errors="replace")
        replacement_count = lossy_utf8.count("\ufffd")
        cjk_count = sum(1 for c in lossy_utf8 if "\u4e00" <= c <= "\u9fa5")
        declares_utf8 = bool(
            re.search(rb"charset\s*=\s*['\"]?utf-?8", raw[:2048], re.IGNORECASE)
        )

        if declares_utf8 or cjk_count > replacement_count * 2 or replacement_count <= 4:
            restored, fixed = self.restore_utf8_mojibake(lossy_utf8)
            return restored, "UTF-8 (FIXED)" if fixed else "UTF-8", fixed

        # 4. Traditional Chinese Big5 (CP950) / Simplified & Traditional GB18030 / UTF-16 / CP1252
        for enc, label in (
            ("cp950", "BIG5 (CP950)"),
            ("gb18030", "GBK (GB18030)"),
            ("utf-16", "UTF-16"),
            ("cp1252", "WINDOWS-1252"),
            ("latin-1", "LATIN-1"),
        ):
            try:
                decoded = raw.decode(enc)
                restored, fixed = self.restore_utf8_mojibake(decoded)
                if fixed:
                    return restored, "UTF-8 (FIXED)", True
                return decoded, label, False
            except Exception:
                continue

        return lossy_utf8, "UTF-8", False

    def _bring_window_to_front(self) -> None:
        if not self._window:
            return
        try:
            self._window.restore()
        except Exception:
            pass
        try:
            self._window.show()
        except Exception:
            pass
        try:
            self._window.on_top = True
            self._window.on_top = False
        except Exception:
            pass

    def get_initial_state(self) -> Dict[str, Any]:
        cfg = self._load_config_dict()
        startup_files: List[Dict[str, Any]] = []
        startup_file: Optional[Dict[str, Any]] = None
        startup_folder_path: Optional[str] = None
        startup_folder: Optional[Dict[str, Any]] = None

        candidates = list(self.initial_paths)
        if not candidates and self.initial_path:
            candidates = [self.initial_path]

        for raw_cand in candidates:
            norm = normalize_cli_path_arg(raw_cand) or raw_cand.strip()
            base_check = norm.split("#", 1)[0] if "#" in norm and not os.path.exists(norm) else norm
            if os.path.exists(base_check):
                abs_p = os.path.abspath(base_check)
                if os.path.isfile(abs_p):
                    res = self.read_file(norm)
                    if res.get("success"):
                        startup_files.append(res)
                        startup_folder_path = os.path.dirname(abs_p)
                elif os.path.isdir(abs_p):
                    startup_folder_path = abs_p

        if startup_files:
            startup_file = startup_files[-1]
        elif startup_folder_path and os.path.isdir(startup_folder_path):
            startup_folder = self.get_folder_tree(startup_folder_path)
        elif cfg.get("lastFolder") and os.path.isdir(cfg["lastFolder"]):
            startup_folder_path = os.path.abspath(cfg["lastFolder"])

        return {
            "config": self._load_config_dict(),
            "startupFile": startup_file,
            "startupFiles": startup_files,
            "startupFolderPath": startup_folder_path,
            "startupFolder": startup_folder,
        }

    def open_external_paths(self, paths: List[str], focus_window: bool = True) -> Dict[str, Any]:
        """
        Loads one or more external file/folder paths (e.g., from Windows Explorer
        double-click in Single-Instance mode or post-load verification) and pushes
        them directly to the active React frontend tab bar.
        """
        files_loaded: List[Dict[str, Any]] = []
        folder_path: Optional[str] = None

        for raw_p in paths:
            norm = normalize_cli_path_arg(raw_p) or raw_p.strip()
            if not norm:
                continue
            base_check = norm.split("#", 1)[0] if "#" in norm and not os.path.exists(norm) else norm
            if not os.path.exists(base_check):
                continue
            abs_p = os.path.abspath(base_check)
            if os.path.isfile(abs_p):
                info = self.read_file(norm)
                if info.get("success"):
                    files_loaded.append(info)
                    folder_path = os.path.dirname(abs_p)
            elif os.path.isdir(abs_p):
                folder_path = abs_p

        payload = {
            "files": files_loaded,
            "folderPath": folder_path,
            "config": self._load_config_dict(),
        }

        if self._window:
            if focus_window:
                self._bring_window_to_front()
            if files_loaded or folder_path:
                try:
                    js_arg = json.dumps(payload, ensure_ascii=False)
                    self._window.evaluate_js(
                        f"window.__gomdeditOpenExternalFiles && window.__gomdeditOpenExternalFiles({js_arg});"
                    )
                except Exception:
                    pass

        return {"success": True, **payload}

    def save_config(self, partial_config: Dict[str, Any]) -> Dict[str, Any]:
        self._save_config_dict(partial_config)
        return {"success": True, "config": self._load_config_dict()}

    def read_file(self, file_path: str) -> Dict[str, Any]:
        try:
            # Clean file:// URI if passed from a markdown link
            clean_path = file_path.strip()
            line_target = None
            if "#" in clean_path:
                clean_path, anchor = clean_path.split("#", 1)
                m = re.match(r"L(\d+)", anchor, re.IGNORECASE)
                if m:
                    line_target = int(m.group(1))

            if clean_path.startswith("file:///"):
                clean_path = clean_path[8:]
                if os.name == "nt":
                    clean_path = clean_path.replace("/", "\\")
                else:
                    clean_path = "/" + clean_path
            elif clean_path.startswith("file://"):
                clean_path = clean_path[7:]

            abs_path = os.path.abspath(clean_path)
            if not os.path.isfile(abs_path):
                return {"success": False, "error": f"File not found: {abs_path}"}

            raw = Path(abs_path).read_bytes()
            content, encoding, mojibake_fixed = self._decode_file_bytes(raw)
            stat = os.stat(abs_path)
            self._add_recent_file(abs_path)

            return {
                "success": True,
                "path": abs_path,
                "name": os.path.basename(abs_path),
                "baseDir": os.path.dirname(abs_path),
                "content": content,
                "encoding": encoding,
                "mojibakeFixed": mojibake_fixed,
                "mtime": int(stat.st_mtime * 1000),
                "lineTarget": line_target,
                "config": self._load_config_dict(),
            }
        except Exception as e:
            return {"success": False, "error": str(e)}

    def read_file_with_encoding(self, file_path: str, target_encoding: str) -> Dict[str, Any]:
        """
        Re-reads an existing disk file using an explicit user-selected encoding
        ('utf-8', 'cp950', 'gb18030', 'utf-16', 'cp1252', or 'fix-mojibake').
        """
        try:
            abs_path = os.path.abspath(file_path.strip())
            if not os.path.isfile(abs_path):
                return {"success": False, "error": f"File not found: {abs_path}"}

            raw = Path(abs_path).read_bytes()
            enc_key = target_encoding.strip().lower()

            if enc_key in ("mojibake", "fix-mojibake"):
                content, enc_label, was_fixed = self._decode_file_bytes(raw)
                if not was_fixed:
                    content, was_fixed = self.restore_utf8_mojibake(content)
                return {
                    "success": True,
                    "path": abs_path,
                    "name": os.path.basename(abs_path),
                    "content": content,
                    "encoding": "UTF-8 (FIXED)" if was_fixed else enc_label,
                    "mojibakeFixed": was_fixed,
                }

            label_map = {
                "utf-8": ("utf-8-sig" if raw.startswith(b"\xef\xbb\xbf") else "utf-8", "UTF-8"),
                "cp950": ("cp950", "BIG5 (CP950)"),
                "big5": ("cp950", "BIG5 (CP950)"),
                "gb18030": ("gb18030", "GBK (GB18030)"),
                "gbk": ("gb18030", "GBK (GB18030)"),
                "utf-16": ("utf-16", "UTF-16"),
                "cp1252": ("cp1252", "WINDOWS-1252"),
            }
            codec, label = label_map.get(enc_key, ("utf-8", "UTF-8"))
            content = raw.decode(codec, errors="replace")
            return {
                "success": True,
                "path": abs_path,
                "name": os.path.basename(abs_path),
                "content": content,
                "encoding": label,
                "mojibakeFixed": False,
            }
        except Exception as e:
            return {"success": False, "error": str(e)}

    def open_file_dialog(self) -> Dict[str, Any]:
        if not self._window:
            return {"success": False, "cancelled": True}
        # NOTE: pywebview's parse_file_type regex r'^([\w ]+)\(...\)$' only permits
        # alphanumeric characters and spaces in the description (no '&' or '/').
        file_types = (
            "Markdown and Text Files (*.md;*.markdown;*.mdx;*.txt;*.json;*.yaml;*.yml;*.toml;*.ini;*.env;*.log;*.py;*.js;*.jsx;*.ts;*.tsx;*.css;*.scss;*.html;*.htm;*.xml;*.svg;*.sql;*.ps1;*.sh;*.bat;*.c;*.cpp;*.h;*.hpp;*.cs;*.java;*.go;*.rs;*.rb;*.php;*.csv)",
            "Markdown Files (*.md;*.markdown;*.mdx)",
            "Source Code Files (*.html;*.htm;*.xml;*.svg;*.css;*.scss;*.py;*.js;*.jsx;*.ts;*.tsx;*.sql;*.ps1;*.sh;*.bat;*.c;*.cpp;*.h;*.hpp;*.cs;*.java;*.go;*.rs;*.rb;*.php)",
            "Plain Text and Config Files (*.txt;*.log;*.csv;*.json;*.yaml;*.yml;*.toml;*.ini;*.env)",
            "All Files (*.*)",
        )
        wv = _get_webview()
        dialog_open = getattr(getattr(wv, "FileDialog", None), "OPEN", wv.OPEN_DIALOG)
        result = self._window.create_file_dialog(
            dialog_open, allow_multiple=True, file_types=file_types
        )
        if not result:
            return {"success": False, "cancelled": True}

        files_loaded = []
        for fpath in result:
            info = self.read_file(fpath)
            if info.get("success"):
                files_loaded.append(info)

        if not files_loaded:
            return {"success": False, "error": "Unable to read selected file(s)."}

        return {"success": True, "files": files_loaded, "config": self._load_config_dict()}

    def save_file(self, file_path: Optional[str], content: str, suggested_name: str = "Untitled.md") -> Dict[str, Any]:
        try:
            target_path = file_path
            if not target_path:
                return self.save_file_as(suggested_name, content)

            abs_path = os.path.abspath(target_path)
            os.makedirs(os.path.dirname(abs_path), exist_ok=True)
            Path(abs_path).write_text(content, encoding="utf-8")
            stat = os.stat(abs_path)
            self._add_recent_file(abs_path)
            return {
                "success": True,
                "path": abs_path,
                "name": os.path.basename(abs_path),
                "baseDir": os.path.dirname(abs_path),
                "mtime": int(stat.st_mtime * 1000),
                "config": self._load_config_dict(),
            }
        except Exception as e:
            return {"success": False, "error": str(e)}

    def save_file_as(self, default_name: str, content: str) -> Dict[str, Any]:
        if not self._window:
            return {"success": False, "cancelled": True}
        file_types = (
            "Markdown Document (*.md)",
            "Plain Text (*.txt)",
            "Source Code and Markup (*.html;*.xml;*.css;*.py;*.js;*.ts;*.json;*.yaml;*.sql;*.ps1;*.sh;*.c;*.cpp;*.cs;*.java;*.go;*.rs)",
            "All Files (*.*)",
        )
        wv = _get_webview()
        dialog_save = getattr(getattr(wv, "FileDialog", None), "SAVE", wv.SAVE_DIALOG)
        result = self._window.create_file_dialog(
            dialog_save,
            save_filename=default_name or "Untitled.md",
            file_types=file_types,
        )
        if not result:
            return {"success": False, "cancelled": True}

        save_path = result if isinstance(result, str) else result[0]
        return self.save_file(save_path, content, default_name)

    def open_folder_dialog(self) -> Dict[str, Any]:
        if not self._window:
            return {"success": False, "cancelled": True}
        wv = _get_webview()
        dialog_folder = getattr(getattr(wv, "FileDialog", None), "FOLDER", wv.FOLDER_DIALOG)
        result = self._window.create_file_dialog(dialog_folder)
        if not result:
            return {"success": False, "cancelled": True}
        folder_path = result if isinstance(result, str) else result[0]
        return self.get_folder_tree(folder_path)

    def get_folder_tree(
        self, folder_path: str, max_depth: int = 3, max_nodes: int = 600
    ) -> Dict[str, Any]:
        try:
            abs_folder = os.path.abspath(folder_path)
            if not os.path.isdir(abs_folder):
                return {"success": False, "error": f"Directory not found: {abs_folder}"}

            self._add_recent_folder(abs_folder)
            node_count = 0

            def safe_is_dir(entry: os.DirEntry) -> bool:
                try:
                    return entry.is_dir(follow_symlinks=False)
                except OSError:
                    return False

            def safe_is_file(entry: os.DirEntry) -> bool:
                try:
                    return entry.is_file(follow_symlinks=False)
                except OSError:
                    return False

            def scan_dir(current_path: str, depth: int) -> List[Dict[str, Any]]:
                nonlocal node_count
                if depth > max_depth or node_count >= max_nodes:
                    return []
                items: List[Dict[str, Any]] = []
                try:
                    with os.scandir(current_path) as it:
                        raw_entries = list(it)
                    entries = sorted(
                        raw_entries,
                        key=lambda e: (not safe_is_dir(e), e.name.lower()),
                    )
                except OSError:
                    return []

                for entry in entries:
                    if node_count >= max_nodes:
                        break
                    if entry.name.startswith(".") and entry.name not in {".env", ".gitignore"}:
                        continue
                    if safe_is_dir(entry):
                        if entry.name in IGNORED_DIRS:
                            continue
                        node_count += 1
                        children = scan_dir(entry.path, depth + 1)
                        items.append(
                            {
                                "name": entry.name,
                                "path": entry.path,
                                "isDir": True,
                                "children": children,
                            }
                        )
                    elif safe_is_file(entry):
                        ext = os.path.splitext(entry.name)[1].lower()
                        if ext in SUPPORTED_TEXT_EXTENSIONS or entry.name.lower() in {
                            "readme", "license", "makefile", "dockerfile"
                        }:
                            node_count += 1
                            items.append(
                                {
                                    "name": entry.name,
                                    "path": entry.path,
                                    "isDir": False,
                                    "ext": ext,
                                }
                            )
                return items

            tree = scan_dir(abs_folder, 1)
            return {
                "success": True,
                "folderPath": abs_folder,
                "folderName": os.path.basename(abs_folder) or abs_folder,
                "tree": tree,
            }
        except Exception as e:
            return {"success": False, "error": str(e)}

    def create_new_file(
        self, folder_path: str, file_name: str, initial_content: str = ""
    ) -> Dict[str, Any]:
        try:
            if not file_name.strip():
                return {"success": False, "error": "File name cannot be empty."}
            target = os.path.join(os.path.abspath(folder_path), file_name.strip())
            if os.path.exists(target):
                return {"success": False, "error": "File already exists."}
            Path(target).write_text(initial_content, encoding="utf-8")
            return self.read_file(target)
        except Exception as e:
            return {"success": False, "error": str(e)}

    def delete_item(self, target_path: str) -> Dict[str, Any]:
        try:
            abs_p = os.path.abspath(target_path)
            if os.path.isfile(abs_p):
                os.remove(abs_p)
                return {"success": True}
            return {"success": False, "error": "Target file does not exist."}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def save_clipboard_image(
        self,
        base64_data: str,
        current_file_path: Optional[str] = None,
        current_folder_path: Optional[str] = None,
        ext_hint: str = "png",
    ) -> Dict[str, Any]:
        """
        Saves a pasted or dropped image into ./assets/ next to the active Markdown file
        (or in ~/.gomdedit/unsaved_assets/ if the tab is not yet saved).
        Returns the Markdown relative path `./assets/...` and a Data URL for instant preview.
        """
        try:
            raw_b64 = base64_data
            if "," in raw_b64:
                header, raw_b64 = raw_b64.split(",", 1)
                if "jpeg" in header or "jpg" in header:
                    ext_hint = "jpg"
                elif "gif" in header:
                    ext_hint = "gif"
                elif "webp" in header:
                    ext_hint = "webp"

            img_bytes = base64.b64decode(raw_b64)
            ts = datetime.datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:-3]
            fname = f"img_{ts}.{ext_hint}"

            if current_file_path and os.path.isfile(current_file_path):
                base_dir = os.path.dirname(os.path.abspath(current_file_path))
                assets_dir = os.path.join(base_dir, "assets")
                rel_path = f"./assets/{fname}"
            elif current_folder_path and os.path.isdir(current_folder_path):
                base_dir = os.path.abspath(current_folder_path)
                assets_dir = os.path.join(base_dir, "assets")
                rel_path = f"./assets/{fname}"
            else:
                assets_dir = str(self.config_dir / "unsaved_assets")
                rel_path = os.path.join(assets_dir, fname).replace("\\", "/")

            os.makedirs(assets_dir, exist_ok=True)
            abs_img_path = os.path.join(assets_dir, fname)
            Path(abs_img_path).write_bytes(img_bytes)

            mime = f"image/{'jpeg' if ext_hint == 'jpg' else ext_hint}"
            data_url = f"data:{mime};base64,{raw_b64}"

            return {
                "success": True,
                "relativePath": rel_path,
                "absolutePath": abs_img_path,
                "fileName": fname,
                "dataUrl": data_url,
            }
        except Exception as e:
            return {"success": False, "error": str(e)}

    def resolve_local_image(
        self,
        src: str,
        current_file_path: Optional[str] = None,
        current_folder_path: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Resolves a relative or local image path (e.g. ./assets/img.png) into a base64 Data URL
        so WebView2 can display local disk images without CORS or file:// protocol blocks.
        """
        try:
            clean = src.strip()
            if clean.startswith(("http://", "https://", "data:")):
                return {"success": True, "dataUrl": clean}

            if clean.startswith("file:///"):
                clean = clean[8:]
                if os.name == "nt":
                    clean = clean.replace("/", "\\")

            candidates: List[str] = []
            if os.path.isabs(clean):
                candidates.append(clean)
            if current_file_path:
                base_dir = os.path.dirname(os.path.abspath(current_file_path))
                candidates.append(os.path.normpath(os.path.join(base_dir, clean)))
            if current_folder_path:
                candidates.append(
                    os.path.normpath(os.path.join(os.path.abspath(current_folder_path), clean))
                )

            for cand in candidates:
                if os.path.isfile(cand):
                    mime, _ = mimetypes.guess_type(cand)
                    if not mime:
                        mime = "image/png"
                    b64 = base64.b64encode(Path(cand).read_bytes()).decode("ascii")
                    return {
                        "success": True,
                        "dataUrl": f"data:{mime};base64,{b64}",
                        "resolvedPath": cand,
                    }

            return {"success": False, "error": f"Image not found: {src}"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def export_html_dialog(self, default_name: str, html_content: str) -> Dict[str, Any]:
        if not self._window:
            return {"success": False, "cancelled": True}
        stem = os.path.splitext(default_name or "Document")[0]
        file_types = ("HTML Document (*.html)", "All Files (*.*)")
        wv = _get_webview()
        dialog_save = getattr(getattr(wv, "FileDialog", None), "SAVE", wv.SAVE_DIALOG)
        result = self._window.create_file_dialog(
            dialog_save,
            save_filename=f"{stem}.html",
            file_types=file_types,
        )
        if not result:
            return {"success": False, "cancelled": True}

        save_path = result if isinstance(result, str) else result[0]
        try:
            Path(save_path).write_text(html_content, encoding="utf-8")
            return {"success": True, "path": save_path}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def select_watermark_image(self) -> Dict[str, Any]:
        """
        Opens a native file dialog to pick a local PNG/SVG/JPG/WEBP image for the print watermark,
        returning a Base64 Data URL and filename.
        """
        if not self._window:
            return {"success": False, "cancelled": True}
        # NOTE: pywebview's parse_file_type regex r'^([\w ]+)\(...\)$' only permits
        # alphanumeric characters and spaces in the description.
        file_types = (
            "Image Files (*.png;*.svg;*.jpg;*.jpeg;*.webp;*.gif)",
            "All Files (*.*)",
        )
        wv = _get_webview()
        dialog_open = getattr(getattr(wv, "FileDialog", None), "OPEN", wv.OPEN_DIALOG)
        result = self._window.create_file_dialog(
            dialog_open, allow_multiple=False, file_types=file_types
        )
        if not result:
            return {"success": False, "cancelled": True}

        picked_path = result if isinstance(result, str) else result[0]
        try:
            abs_p = os.path.abspath(picked_path)
            if not os.path.isfile(abs_p):
                return {"success": False, "error": f"Image not found: {abs_p}"}
            ext = os.path.splitext(abs_p)[1].lower()
            mime_map = {
                ".png": "image/png",
                ".svg": "image/svg+xml",
                ".jpg": "image/jpeg",
                ".jpeg": "image/jpeg",
                ".webp": "image/webp",
                ".gif": "image/gif",
            }
            mime = mime_map.get(ext) or mimetypes.guess_type(abs_p)[0] or "image/png"
            raw_bytes = Path(abs_p).read_bytes()
            b64 = base64.b64encode(raw_bytes).decode("ascii")
            return {
                "success": True,
                "dataUrl": f"data:{mime};base64,{b64}",
                "name": os.path.basename(abs_p),
                "path": abs_p,
            }
        except Exception as e:
            return {"success": False, "error": str(e)}

    def print_document(self) -> Dict[str, Any]:
        """
        Opens the native WebView2 Print Settings / Print Preview dialog on the UI thread
        via CoreWebView2.ShowPrintUI(). Falls back to window.print() if unavailable.
        """
        if not self._window:
            return {"success": False, "error": "Window not initialized"}
        try:
            native = getattr(self._window, "native", None)
            webview_ctrl = getattr(native, "webview", None) if native else None
            if webview_ctrl is not None:
                from System import Action

                invoked: Dict[str, Any] = {"ok": False, "err": None}

                def _show_print_ui() -> None:
                    try:
                        core = getattr(webview_ctrl, "CoreWebView2", None)
                        if core is not None and hasattr(core, "ShowPrintUI"):
                            try:
                                core.ShowPrintUI()
                                invoked["ok"] = True
                                return
                            except Exception:
                                pass
                        webview_ctrl.ExecuteScriptAsync("window.print();")
                        invoked["ok"] = True
                    except Exception as inner_e:
                        invoked["err"] = str(inner_e)

                webview_ctrl.Invoke(Action(_show_print_ui))
                if invoked["ok"]:
                    return {"success": True}
                if invoked["err"]:
                    return {"success": False, "error": str(invoked["err"])}

            self._window.evaluate_js("window.print();")
            return {"success": True}
        except Exception as e:
            return {"success": False, "error": str(e)}

