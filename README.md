# GoMDEDIT — 極輕量全能離線筆記與程式碼編輯器 (Ultra-Light Offline Markdown & Text Editor)

> **語言導覽 / Language**：[繁體中文介紹](#一核心特色與下載) | [English Overview](#english-overview) | [快速上手指南 (Quick Start)](./Quick_Start.md) | [AI 自動化與內建 MCP (AI Interface)](./interfaces/AI_INTERFACE.md) | [授權條款 (Apache-2.0)](./LICENSE)

**GoMDEDIT** 是 **GoXEDIT** 離線生產力工具家族旗下的單一執行檔 Markdown、筆記與程式碼編輯器。**免安裝、完全不連網、零雲端遙測**；同時在單一執行檔內直接內建 **本機無頭命令列（Headless CLI）** 與 **零依賴本機 `stdio` MCP 伺服器（`GoMDEDIT.exe mcp`，讓外部 AI 代理直接讀寫本機檔案，無須連網或安裝系統 Python）**。

本倉庫為 **GoMDEDIT 公開發行與官方 AI 操作介面倉庫**，提供最新單一執行檔下載（Releases）、雙語快速上手指南、統一 AI 介面規格（`interfaces/`）與授權聲明。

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
   * **內建 MCP (`GoMDEDIT.exe mcp`)**：免裝 Python，直接於 Antigravity / Claude Desktop / Cursor 掛載 6 個工具（`gomdedit_info`、`gomdedit_audit`、`gomdedit_check`、`gomdedit_fix_encoding`、`gomdedit_normalize`、`gomdedit_batch`），預設 `max_items: 50` 優先保留問題項。
   * **統一 Headless CLI**：直接呼叫 `info` / `audit` / `check` / `fix-encoding` / `normalize` / `batch`，強制要求獨立 `--output` 嚴禁覆寫原檔，全程防撞檔原子寫入、偵測 `FILE_LOCKED` 並輸出標準 UTF-8 JSON。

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

若同時使用 GoXEDIT 四套離線工具，可在 MCP 客戶端以單一設定並掛（完全免安裝系統 Python）：

```json
{
  "mcpServers": {
    "gomdedit": { "command": "C:\\path\\to\\GoMDEDIT.exe", "args": ["mcp"] },
    "godocxedit": { "command": "C:\\path\\to\\GoDOCXEDIT.exe", "args": ["mcp"] },
    "goslideedit": { "command": "C:\\path\\to\\GoSLIDEEDIT.exe", "args": ["mcp"] },
    "gosheetsedit": { "command": "C:\\path\\to\\GoSHEETSEDIT.exe", "args": ["mcp"] }
  }
}
```

---

## 三、 授權與本公開倉邊界 (License & Scope)

* **免費使用與授權**：本發行套組（含單一執行檔與 `interfaces/`）依 **[Apache License 2.0](./LICENSE)** 釋出，個人與企業皆可免費使用與再分發。
* **品牌商標保留**：`GoMDEDIT` 與 `GoXEDIT` 名稱及圖示依 Apache License 2.0 第 6 條與 [`NOTICE`](./NOTICE) 保留商標權利，衍生或再分發版本不得冒用官方品牌。
* **本倉庫不含原始碼**：本公開倉僅提供發行包下載（Releases）、使用指南、官方 AI 介面與授權聲明，不存放應用程式原始碼。
* **第三方元件致謝**：執行檔內嵌的前端與 Python 第三方套件授權清單見 [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt)。

---

## English Overview

**GoMDEDIT** is a portable, single-file, **100% offline** Markdown, note, and code editor for Windows 10/11. It runs with zero installation, zero cloud calls, and zero telemetry — while embedding both a local **Headless CLI** (with strict non-overwrite `--output` guardrails) and a **built-in zero-dependency local `stdio` MCP Server (`GoMDEDIT.exe mcp`)** directly inside the single executable.

This public repository is the **official release and AI interface hub** for GoMDEDIT (portable downloads via GitHub Releases, bilingual Quick Start, AI specifications, and license notices; application source code is not hosted here).

* **Download Latest Portable Executable**: [GitHub Releases](https://github.com/Lung2478/GoMDEDIT/releases/latest)
* **Quick Start Guide (Bilingual)**: [`Quick_Start.md`](./Quick_Start.md)
* **AI Automation Interface, Skill & Built-in MCP Config**: [`interfaces/AI_INTERFACE.md`](./interfaces/AI_INTERFACE.md) | [`interfaces/skills/gomdedit-operator/SKILL.md`](./interfaces/skills/gomdedit-operator/SKILL.md) | [`interfaces/mcp/mcp_config_example.json`](./interfaces/mcp/mcp_config_example.json)
* **License & Trademarks**: Distributed under the [Apache License 2.0](./LICENSE) (free for personal and commercial use). Brand names remain protected under Section 6 and [`NOTICE`](./NOTICE); bundled third-party notices live in [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt).
