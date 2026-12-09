# GoMDEDIT — 極輕量全能離線筆記與程式碼編輯器 (Ultra-Light Offline Markdown & Text Editor)

> **語言導覽 / Language**：[繁體中文介紹](#一核心特色與下載) | [English Overview](#english-overview) | [快速上手指南 (Quick Start)](./Quick_Start.md) | [AI 自動化與內建 MCP (AI Interface)](./interfaces/AI_INTERFACE.md) | [從原始碼建置](#三從原始碼建置與測試-build-from-source) | [授權條款 (Apache-2.0)](./LICENSE)

**GoMDEDIT** 是 **GoXEDIT** 離線生產力工具家族旗下的開源單一執行檔 Markdown、筆記與程式碼編輯器，採 **Python PyWebView (Edge WebView2) + React 19 + TypeScript + Vite** 打造。**免安裝、100% 離線運作、零雲端遙測**，同時在單一執行檔內直接內建 **無頭命令列接口（Headless CLI）** 與 **零依賴 `stdio` MCP Server（`GoMDEDIT.exe mcp`）**，讓個人、團隊與各類 AI Agent 免裝 Python 即可高效率編輯與安全批次處理文件。

---

## 一、 核心特色與下載

### 直接下載執行檔（Windows 10 / 11）
* 前往本倉庫 **[Releases 頁面](https://github.com/Lung2478/GoMDEDIT/releases/latest)** 下載最新版 **`GoMDEDIT.exe`**（免安裝單一執行檔，雙擊即用）。
* 發行包隨附 `Quick_Start.md`、`LICENSE`、`NOTICE`、`THIRD_PARTY_NOTICES.txt`、`interfaces/`（AI 規格書、Skill、MCP 設定與範例腳本）與 `SHA256SUMS.txt` 校驗檔。

### 核心亮點
1. **三態無縫編輯視角**：
   * **即時預覽 (`Ctrl + 1`)**：點擊任意段落原位展開語法編輯，按 `Esc` 立即渲染。
   * **純原始碼 (`Ctrl + /`)**：行號、縮排輔助線、30+ 種程式語言多彩高亮、18+ 種語言自動偵測與一鍵加圍欄、HTML 對稱標籤補全、400ms 離線語法診斷與一鍵修復。
   * **雙欄同步對照 (`Ctrl + \`)**：左欄原始碼、右欄即時預覽，區塊行號錨點雙向對齊捲動。
2. **離線進階排版引擎**：完整內嵌 GFM 表格、互動式待辦清單、5 種 GitHub Alerts (`[!NOTE]`~`[!CAUTION]`)、````carousel` 互動輪播卡、離線 Mermaid 流程圖與離線 KaTeX 數學公式。
3. **辦公與列印效率增強**：
   * **MS Office 剪貼簿智慧分流 (`Ctrl + V`)**：從 Word / Excel / PowerPoint 複製文字貼上不再誤存為圖片快照；Excel / Word 表格自動轉為對齊 Markdown 表格；純截圖自動落地 `./assets/`。
   * **跨頁向量浮水印列印 (`Ctrl + P`)**：支援文字與本地 Logo 圖片浮水印、滿版交錯平鋪或單一置中、即時迷你 A4 預覽，且每次啟動預設關閉浮水印開關防止誤印。
   * **一鍵還原中文亂碼**：自動修復 CP1252 / Latin-1 雙重編碼 UTF-8 亂碼（Mojibake），並支援 `Big5` / `GBK` / `UTF-16` 手動切換重讀。
4. **AI-Ready 單檔內建 MCP 與無頭 CLI（全面防覆寫原檔）**：
   * **內建 MCP (`GoMDEDIT.exe mcp`)**：免裝 Python，直接於 Antigravity / Claude Desktop / Cursor 掛載 6 個工具（`gomdedit_info`、`gomdedit_audit`、`gomdedit_check`、`gomdedit_fix_encoding`、`gomdedit_normalize`、`gomdedit_batch`）。
   * **統一 Headless CLI**：直接呼叫 `info` / `audit` / `check` / `fix-encoding` / `normalize` / `batch`，強制要求獨立 `--output` 嚴禁覆寫原檔，全程原子寫入並輸出標準 UTF-8 JSON。

---

## 二、 給 AI 模型與自動化工作流的官方入口 (`interfaces/`)

* **完整 CLI 與 MCP 技術規格書**：[`interfaces/AI_INTERFACE.md`](./interfaces/AI_INTERFACE.md)
* **AI 代理人標準技能檔（Skill）**：[`interfaces/skills/gomdedit-operator/SKILL.md`](./interfaces/skills/gomdedit-operator/SKILL.md)
* **零 Python 單檔 MCP 掛載設定範例**：[`interfaces/mcp/mcp_config_example.json`](./interfaces/mcp/mcp_config_example.json)
* **安全批次重製範例腳本**：[`interfaces/examples/batch_rebuild.ps1`](./interfaces/examples/batch_rebuild.ps1) | [`interfaces/examples/batch_rebuild.py`](./interfaces/examples/batch_rebuild.py)

```powershell
# 1. 查詢版本與支援格式
Start-Process -FilePath .\GoMDEDIT.exe -ArgumentList 'info','--json','--report','.\info.json' -Wait -PassThru
Get-Content -Encoding UTF8 .\info.json

# 2. 唯讀盤點資料夾編碼與亂碼
.\GoMDEDIT.exe audit .\legacy_docs --json --report .\audit.json | Out-Null

# 3. 一站式安全批次重製至獨立輸出目錄（絕不覆寫原檔）
.\GoMDEDIT.exe batch .\legacy_docs --output .\rebuilt_clean --eol lf --json --report .\batch.json | Out-Null
```

---

## 三、 從原始碼建置與測試 (Build from Source)

### 環境需求
* **Windows 10 / 11**（內建 Edge WebView2 Runtime）
* **Node.js 20+**（建議 22+）
* **Python 3.12+**

### 建置、測試與單檔打包指令

```powershell
# 1. 安裝前端相依套件並編譯離線靜態包 (frontend/dist)
npm ci --prefix .\frontend
npm run build --prefix .\frontend

# 2. 建立 Python 虛擬環境並安裝相依套件
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# 3. 執行自動化驗證測試套件（含 CLI 防覆寫與內建 MCP stdio 聯測）
.\.venv\Scripts\python.exe .\_scripts_and_tool\Testing_and_Debugging\test_suite.py

# 4. 直接從原始碼啟動開發視窗
.\.venv\Scripts\python.exe .\backend_shell\main.py

# 5. 打包單一執行檔與發行隨附檔至 dist/GoMDEDIT.exe
.\.venv\Scripts\python.exe .\_scripts_and_tool\Build_and_Packaging\build_exe.py
```

### 專案目錄結構
* `backend_shell/`：Python PyWebView 桌面殼層（`main.py`、`api.py`）、統一無頭 CLI（`cli.py`）、內建 `stdio` MCP Server（`mcp_server.py`）與品牌圖示。
* `frontend/`：React 19 + TypeScript + Vite 前端編輯器與離線渲染核心。
* `interfaces/`：統一 AI 介面套件（`AI_INTERFACE.md`、`mcp/mcp_config_example.json`、`skills/gomdedit-operator/SKILL.md`、`examples/`）。
* `_scripts_and_tool/`：單檔打包（`build_exe.py`）、圖示生成（`icon_gen.py`）與自動化測試套件（`test_suite.py`）。

---

## 四、 授權條款 (License)

本專案採用 **[Apache License 2.0](./LICENSE)** 開源授權釋出，詳細版權與商標聲明見 [`NOTICE`](./NOTICE)，內嵌之第三方開源元件致謝清單見 [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt)。

---

## English Overview

**GoMDEDIT** is an open-source, portable, single-file, **offline** Markdown, note, and code editor built with **Python PyWebView (Edge WebView2) + React 19 + TypeScript + Vite**. It runs on Windows 10/11 with zero installation, zero telemetry, and zero external CDN requests — while embedding both a **Headless CLI** (with strict non-overwrite `--output` guardrails) and a **built-in zero-dependency `stdio` MCP Server (`GoMDEDIT.exe mcp`)** directly inside the single executable.

* **Download Latest Portable Executable**: [GitHub Releases](https://github.com/Lung2478/GoMDEDIT/releases/latest)
* **Quick Start Guide (Bilingual)**: [`Quick_Start.md`](./Quick_Start.md)
* **AI Automation Interface, Skill & Built-in MCP Config**: [`interfaces/AI_INTERFACE.md`](./interfaces/AI_INTERFACE.md) | [`interfaces/skills/gomdedit-operator/SKILL.md`](./interfaces/skills/gomdedit-operator/SKILL.md) | [`interfaces/mcp/mcp_config_example.json`](./interfaces/mcp/mcp_config_example.json)
* **License**: [Apache License 2.0](./LICENSE) | [`NOTICE`](./NOTICE) | [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt)

### Quick Build & Test (Windows)

```powershell
npm ci --prefix .\frontend
npm run build --prefix .\frontend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe .\_scripts_and_tool\Testing_and_Debugging\test_suite.py
.\.venv\Scripts\python.exe .\_scripts_and_tool\Build_and_Packaging\build_exe.py
```
