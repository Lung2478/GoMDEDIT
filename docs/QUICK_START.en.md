# GoMDEDIT v2.1.0 Quick Start Guide

[繁體中文](./QUICK_START.zh-TW.md) | [Project Home](../README.md) | [AI Interface Spec](../interfaces/AI_INTERFACE.md) | [License](../LICENSE)

**GoMDEDIT** is a single-file Markdown, note, and code editor for Windows 10 and 11. Run it with no installer, and use its built-in Headless Command-Line Interface (CLI) and Model Context Protocol (MCP, a local interface that lets AI assistants operate files safely) without installing Python.

> Local desktop editing — your files stay on your PC; an internet connection is required for license verification.

---

## 1. Launch in Three Steps

1. **Start immediately**: Double-click `GoMDEDIT.exe`. No installer or Python runtime is needed.
2. **Open files or folders**: Drag `.md` files, code files, or a folder onto the window, or click **File > Open File**. You can open up to 20 files in one batch.
3. **Set as default for `.md` files (optional)**: Right-click any `.md` file, choose **Open with > Choose another app**, pick `GoMDEDIT.exe`, and select **Always**. When a window is already open, double-clicking another file opens it as a new tab in the same window.

---

## 2. Screen Overview and Three Editing Modes

The top-left corner shows the `[MD]` badge and **GoMDEDIT** title. Switch between three editing views at any time:

* **Live Preview (`Ctrl + 1`)**: Shows clean formatted output by default. Click any paragraph, table, Mermaid flowchart, or KaTeX math formula to edit its Markdown in place, then press `Esc` or click outside to render again. Use `Ctrl + Wheel` or `Ctrl + (+ / - / 0)` to zoom between `50%` and `200%`.
* **Source Mode (`Ctrl + /`)**: Displays line numbers, indent guides, and syntax highlighting for Markdown and 30+ programming and config languages. It auto-closes HTML `<tag></tag>` pairs and detects unfenced code so you can wrap it in one click.
* **Split View (`Ctrl + \`)**: Shows source code on the left and live preview on the right with bidirectional line-aligned scroll sync.

### Focus Helpers and Sidebar

* **Focus Mode and Typewriter Mode**: Toggle from the bottom-left status bar. Focus Mode dims surrounding paragraphs; Typewriter Mode keeps your active line centered vertically.
* **Files and Outline (`Ctrl + Shift + L`)**: Browse workspace folders, multi-select files to open them together, or click any H1–H6 heading in Outline to jump straight to that section.

---

## 3. Smart Paste, Digital PDF Import, and Mojibake Rescue

* **Smart Office Paste (`Ctrl + V`)**:
  * Pasting text from Word, Excel, or PowerPoint removes Office's bundled bitmap snapshot and pastes clean text.
  * Pasting a multi-cell Excel or Word table converts it into an aligned Markdown table.
  * Pasting a screenshot (such as `Win + Shift + S`) saves the image to `./assets/` beside your document and inserts a relative Markdown image link.
* **Digital PDF to Markdown Import**:
  * Click **File > Import Digital PDF to Markdown...** or drag a `.pdf` file onto the window.
  * The built-in local `pdf-inspector` engine preserves headings, lists, code blocks, multi-column reading order, and tables in a new unsaved Markdown tab without changing the source PDF.
  * Supports digital text-based PDFs only — Optical Character Recognition (OCR) is not included. Pure scanned PDFs are rejected; mixed PDFs keep digital pages and list skipped scanned page numbers at the top.
* **Syntax Diagnostics and Encoding Rescue**:
  * Local syntax checks run within 400 ms to catch unclosed code fences, mismatched brackets or HTML tags, and JSON errors, with one-click quick fixes.
  * Automatically repairs double-encoded UTF-8 Mojibake on open, or click the bottom-right encoding menu to reload in `Big5`, `GBK`, `UTF-16`, or `Windows-1252`.

---

## 4. Export PDF, Print, and Unified Watermark (`Ctrl + P`)

Click **File > Export PDF / Print (`Ctrl + P`)** to open the Print and Watermark dialog. Every control is visible right away:

* **Text or Image Watermark**: Add slate-gray (`#64748B`) text or a local image (`.png`, `.svg`, `.jpg`, `.webp`).
* **5 Quick Presets**: **Confidential**, **Draft**, **Internal**, **Do Not Copy**, and **Title + Date**.
* **6 Placements**: **Center**, **Tiled**, **Top Left**, **Top Right**, **Bottom Left**, and **Bottom Right**.
* **3 Sliders and Live A4 Preview**: Tune **Opacity**, **Scale**, and **Rotation** while inspecting the mini A4 preview on the right.
* **Non-Destructive Output**: Watermarks apply only to print and PDF output and never modify your `.md` source file. The watermark switch resets to off each time you launch the app.

---

## 5. Essential Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + 1` | Switch to Live Preview |
| `Ctrl + /` | Switch to Source Mode |
| `Ctrl + \` | Switch to Split View |
| `Shift + Alt + F` | Auto-format and indent document or code |
| `Ctrl + N` / `Ctrl + O` | New tab / Open file |
| `Ctrl + S` / `Ctrl + Shift + S` | Save / Save As |
| `Ctrl + W` | Close current tab |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | Cycle tabs (or drag tabs to reorder) |
| `Ctrl + F` / `Ctrl + H` | Find / Find and Replace |
| `Ctrl + P` | Open File > Export PDF / Print & Watermark dialog |
| `Ctrl + Shift + L` | Toggle Files and Outline sidebar |
| `Ctrl + (+ / - / 0)` | Adjust or reset Live Preview zoom (`50%–200%`) |
| `Esc` | Finish inline block edit and re-render |

---

## 6. AI Agents (MCP) and Headless CLI

The same `GoMDEDIT.exe` embeds a `stdio` MCP server (`GoMDEDIT.exe mcp`, 7 tools) and a Headless CLI (7 subcommands) with no Python dependency. Every write command requires a separate `--output` path and refuses to overwrite source files (exit code `2`).

The built-in MCP server uses local `stdio` with no open network ports. If you connect a cloud AI model, whether data leaves your network depends on that AI model. See [`interfaces/AI_INTERFACE.md`](../interfaces/AI_INTERFACE.md) and [`interfaces/skills/gomdedit-operator/SKILL.md`](../interfaces/skills/gomdedit-operator/SKILL.md) for full details.

```powershell
# Query version, license, and supported extensions
.\GoMDEDIT.exe info --json --report .\info.json

# Read-only audit for encoding, Mojibake, and issues
.\GoMDEDIT.exe audit .\docs_folder --json --report .\audit.json

# Safe batch rebuild to a separate output folder (never overwrites originals)
.\GoMDEDIT.exe batch .\docs_folder --output .\rebuilt_docs --eol lf --json --report .\batch.json

# Validate Markdown fences, local images, JSON, and HTML tags
.\GoMDEDIT.exe check .\rebuilt_docs --json --report .\check.json

# Convert digital text-based PDFs to Markdown (rejects pure scans)
.\GoMDEDIT.exe import-pdf .\spec.pdf --output .\spec.md --json --report .\pdf_import.json
```

---

## 7. The Five-App GoXEDIT Family

| App | Format | Role | Product Page |
| :--- | :---: | :--- | :--- |
| `GoMDEDIT` | `.md` | Markdown, note, and code editor | `https://mdedit.goxedit.com` |
| `GoSLIDEEDIT` | `.pptx` | PowerPoint & Google Slides intersection presentation editor | `https://slideedit.goxedit.com` |
| `GoDOCXEDIT` | `.docx` | Word & Google Docs intersection document editor | `https://docxedit.goxedit.com` |
| `GoSHEETSEDIT` | `.xlsx` | Excel & Google Sheets intersection spreadsheet editor | `https://sheetsedit.goxedit.com` |
| `GoPROJECTEDIT` | `.xlsx` | Standard `.xlsx` project schedule and Gantt editor | `https://projectedit.goxedit.com` |

---

## 8. Privacy and Dual-Track Licensing

* **Local Files & Network Boundary**: Local desktop editing — your files stay on your PC; an internet connection is required for license verification. Local preferences stay in `%USERPROFILE%\.gomdedit\config.json`.
* **Free Use**: Unmodified single-file binaries are free for **personal, non-commercial use** and **internal use within a single legal organization** (see [`LICENSE`](../LICENSE)). Files in `interfaces/` (CLI specs, MCP configs, Agent Skills, and scripts) are open-source under **Apache License 2.0** (see [`interfaces/LICENSE`](../interfaces/LICENSE)).
* **Commercial License Required**: Paid client delivery by consulting firms or studios, enterprise OV/EV code-signed deployment packs, or OEM / white-label / SaaS embedding require a separate written license (see [`COMMERCIAL_LICENSE.md`](../COMMERCIAL_LICENSE.md) or `https://www.goxedit.com/license`).
* **Repository Scope & Trademarks**: This public repository contains no application source code. `GoXEDIT` and all product names and icons remain trademarks of GoXEDIT Project (Lung2478) (see [`NOTICE`](../NOTICE)). Third-party attributions are listed in [`THIRD_PARTY_NOTICES.txt`](../THIRD_PARTY_NOTICES.txt).
