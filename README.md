# GoMDEDIT

[繁體中文](#繁體中文) | [English](#english) | [快速上手指南（中文）](./docs/QUICK_START.zh-TW.md) | [Quick Start (EN)](./docs/QUICK_START.en.md) | [AI 操作介面規格](./interfaces/AI_INTERFACE.md) | [授權條款](./LICENSE) | [商業授權](./COMMERCIAL_LICENSE.md)

---

## 繁體中文

**GoMDEDIT v2.1.0** 是適用於 Windows 10 與 11 的免安裝單檔 Markdown、筆記與程式碼編輯器。本機桌面編輯、文件資料不離機，使用時需連線確認授權。

同一支執行檔內建無頭命令列介面（CLI）與模型上下文協定（MCP，讓本機 AI 助理直接操作檔案的介面）伺服器。外部 AI 代理人可直接稽核、檢查、重製與匯入本機檔案，不需額外安裝 Python。

本倉庫是 GoMDEDIT 的公開發行與官方 AI 操作介面入口，提供最新版執行檔下載、雙語快速上手指南、AI 介面規格與授權聲明。

### 下載與啟動

* 前往 [GitHub Releases](https://github.com/Lung2478/GoMDEDIT/releases/latest) 下載最新版 **`GoMDEDIT.exe`**，雙擊即可開啟使用。
* 發行包隨附 `QUICK_START.zh-TW.md`、`QUICK_START.en.md`、`LICENSE`、`COMMERCIAL_LICENSE.md`、`NOTICE`、`THIRD_PARTY_NOTICES.txt`、`interfaces/`（含 `interfaces/LICENSE`），以及 `SHA256SUMS.txt` 檔案校驗碼。

### 主要功能

1. **三種編輯視角與專注寫作**：
   * **即時預覽（`Ctrl + 1`）**：點選任意段落即可原地修改語法，按 `Esc` 立即渲染，並支援 `50%–200%` 縮放。
   * **純原始碼（`Ctrl + /`）**：提供行號、縮排輔助線，以及 30 種以上語言的語法高亮。自動辨識未加圍欄的程式碼並一鍵包裹，支援 HTML 成對標籤補全與 400 毫秒本機語法檢查和一鍵修復。
   * **雙欄對照（`Ctrl + \`）**：左欄編輯原始碼、右欄即時預覽，捲動時依段落行號雙向同步對齊。
   * **專注與打字機模式**：由左下角狀態列切換，淡化非編輯段落並讓輸入行維持在畫面中央。
2. **進階排版與本機渲染**：
   * 支援 GitHub 風格表格（GFM）、互動式待辦清單、5 種提示卡（`[!NOTE]` 至 `[!CAUTION]`）、多頁輪播卡（````` ````carousel `````），以及本機 Mermaid 流程圖與 KaTeX 數學公式渲染。
3. **智慧貼上、數位 PDF 匯入、浮水印列印與亂碼還原**：
   * **數位 PDF 匯入轉 Markdown**：內建本機 `pdf-inspector` 引擎，透過 **「檔案 > 匯入數位 PDF 轉 Markdown...」** 或拖曳 `.pdf` 即可轉出可編輯的 Markdown 分頁（保留標題、清單、程式碼區塊、多欄順序與表格）。僅支援含文字層的數位 PDF（不含 OCR）；純掃描檔會拒收，混合檔會在文首列出略過的掃描頁碼。
   * **智慧 Office 貼上（`Ctrl + V`）**：貼上 Word、Excel 或 PowerPoint 文字時過濾多餘圖片快照；貼上多格表格時自動轉成對齊的 Markdown 表格；貼上純截圖則存入 `./assets/`。
   * **匯出 PDF / 列印與統一浮水印（`檔案 > 匯出 PDF / 列印（Ctrl + P）`）**：支援淺岩灰（`#64748B`）文字與本機圖片浮水印、5 組範本（機密、草稿、內部專用、禁止翻印、檔名＋日期）、6 種位置（單一置中、滿版平鋪、四角落）、3 組滑桿（透明度、大小縮放、旋轉角度）與即時 A4 預覽。浮水印僅套用於列印與 PDF，不改動 `.md` 原檔，重啟時預設關閉。
   * **中文亂碼還原**：自動修復 UTF-8 雙重編碼亂碼（Mojibake），也支援切換 Big5、GBK、UTF-16 與 Windows-1252 重新載入。
4. **內建 MCP 與 CLI（全面防覆寫原檔）**：
   * **內建 MCP（`GoMDEDIT.exe mcp`）**：透過本機標準輸入輸出（`stdio`）通訊，不開啟網路埠，在 Antigravity、Claude Desktop 或 Cursor 提供 7 個工具（`gomdedit_info`、`gomdedit_audit`、`gomdedit_check`、`gomdedit_fix_encoding`、`gomdedit_normalize`、`gomdedit_batch`、`gomdedit_import_pdf`）。若串接雲端 AI 模型，資料是否傳出取決於你選用的外部 AI 模型。
   * **統一 CLI**：支援 `info`、`audit`、`check`、`fix-encoding`、`normalize`、`batch` 與 `import-pdf`。所有寫入操作都強制指定獨立 `--output` 路徑，嚴禁覆寫原檔（違規回傳退出碼 `2`），全程採原子寫入並輸出標準 UTF-8 JSON。

### AI 自動化與介面檔案（`interfaces/`）

* **AI 介面 Apache-2.0 授權**：[`interfaces/LICENSE`](./interfaces/LICENSE)
* **CLI 與 MCP 技術規格書**：[`interfaces/AI_INTERFACE.md`](./interfaces/AI_INTERFACE.md)
* **AI 代理人技能檔（Skill）**：[`interfaces/skills/gomdedit-operator/SKILL.md`](./interfaces/skills/gomdedit-operator/SKILL.md)
* **五件套 MCP 掛載設定範例**：[`interfaces/mcp/mcp_config_example.json`](./interfaces/mcp/mcp_config_example.json)
* **批次安全重製腳本範例**：[`interfaces/examples/batch_rebuild.ps1`](./interfaces/examples/batch_rebuild.ps1) | [`interfaces/examples/batch_rebuild.py`](./interfaces/examples/batch_rebuild.py)

```powershell
# 1. 查詢版本與支援格式
Start-Process -FilePath .\GoMDEDIT.exe -ArgumentList 'info','--json','--report','.\info.json' -Wait -PassThru
Get-Content -Encoding UTF8 .\info.json

# 2. 唯讀盤點資料夾內的編碼與亂碼
.\GoMDEDIT.exe audit .\legacy_docs --json --report .\audit.json | Out-Null

# 3. 批次安全重製到獨立輸出目錄（絕不覆寫原檔）
.\GoMDEDIT.exe batch .\legacy_docs --output .\rebuilt_clean --eol lf --json --report .\batch.json | Out-Null
```

### GoXEDIT 五件套家族與整合 MCP 設定

GoXEDIT 家族包含五套單檔桌面編輯器（官網：`https://www.goxedit.com`）：

| 軟體 | 檔案格式 | 角色 |
| :--- | :---: | :--- |
| `GoMDEDIT` | `.md` | Markdown、筆記與程式碼編輯器 |
| `GoSLIDEEDIT` | `.pptx` | PowerPoint 與 Google Slides 交集簡報編輯器 |
| `GoDOCXEDIT` | `.docx` | Word 與 Google Docs 交集文書編輯器 |
| `GoSHEETSEDIT` | `.xlsx` | Excel 與 Google Sheets 交集試算表編輯器 |
| `GoPROJECTEDIT` | `.xlsx` | 標準 `.xlsx` 專案排程與甘特圖編輯器 |

可在同一份 MCP 設定檔一次掛載全部五套工具，不需安裝系統 Python：

```json
{
  "mcpServers": {
    "gomdedit": {
      "command": "C:\\GoXEDIT\\GoMDEDIT.exe",
      "args": ["mcp"]
    },
    "goslideedit": {
      "command": "C:\\GoXEDIT\\GoSLIDEEDIT.exe",
      "args": ["mcp"]
    },
    "godocxedit": {
      "command": "C:\\GoXEDIT\\GoDOCXEDIT.exe",
      "args": ["mcp"]
    },
    "gosheetsedit": {
      "command": "C:\\GoXEDIT\\GoSHEETSEDIT.exe",
      "args": ["mcp"]
    },
    "goprojectedit": {
      "command": "C:\\GoXEDIT\\GoPROJECTEDIT.exe",
      "args": ["mcp"]
    }
  }
}
```

### 授權與公開倉範圍

* **免費使用**：未修改的單檔執行檔可免費供**個人非商業使用**，以及**單一企業內部團隊**評估與日常工作使用（詳見 [`LICENSE`](./LICENSE)）；`interfaces/` 目錄內的 AI 規格、MCP 設定與範例腳本採 **Apache License 2.0** 開源（見 [`interfaces/LICENSE`](./interfaces/LICENSE)）。
* **需另行書面商業授權**：顧問公司或工作室納入收費客戶交付、企業 OV/EV 憑證簽章部署包、或 OEM／白牌／SaaS 內嵌（詳見 [`COMMERCIAL_LICENSE.md`](./COMMERCIAL_LICENSE.md) 或 `https://www.goxedit.com/license`）。
* **原始碼與商標**：本公開倉不含應用程式原始碼，僅提供執行檔發行說明、指南、公開 AI 介面與授權聲明；`GoXEDIT` 與各軟體名稱、圖示保留商標權（見 [`NOTICE`](./NOTICE)）。
* **第三方元件清單**：執行檔內嵌的前端與 Python 套件授權資訊，請見 [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt)。

---

## English

**GoMDEDIT v2.1.0** is a portable, single-file Markdown, note, and code editor for Windows 10 and 11. Local desktop editing — your files stay on your PC; an internet connection is required for license verification.

The same executable embeds both a Headless CLI and a zero-Python `stdio` Model Context Protocol (MCP) server (`GoMDEDIT.exe mcp`) with 7 tools, including local digital PDF-to-Markdown import (text-based PDFs only; scanned OCR is out of scope). The built-in MCP server uses local `stdio` with no open network ports. If you connect a cloud AI model, whether data leaves your network depends on that AI model.

This repository is the official release and AI interface hub for GoMDEDIT. Application source code is not stored here.

### Quick Links

* **Download the latest executable**: [GitHub Releases](https://github.com/Lung2478/GoMDEDIT/releases/latest)
* **Quick Start Guides**: [English (`docs/QUICK_START.en.md`)](./docs/QUICK_START.en.md) | [繁體中文 (`docs/QUICK_START.zh-TW.md`)](./docs/QUICK_START.zh-TW.md)
* **Connect AI agents and automation (`interfaces/`)**:
  * Interface license (Apache-2.0): [`interfaces/LICENSE`](./interfaces/LICENSE)
  * CLI and MCP specification: [`interfaces/AI_INTERFACE.md`](./interfaces/AI_INTERFACE.md)
  * Agent skill file: [`interfaces/skills/gomdedit-operator/SKILL.md`](./interfaces/skills/gomdedit-operator/SKILL.md)
  * Five-app MCP configuration: [`interfaces/mcp/mcp_config_example.json`](./interfaces/mcp/mcp_config_example.json)
  * Batch rebuild examples: [`interfaces/examples/batch_rebuild.ps1`](./interfaces/examples/batch_rebuild.ps1) | [`interfaces/examples/batch_rebuild.py`](./interfaces/examples/batch_rebuild.py)

### Five-App GoXEDIT Family

`GoMDEDIT` (`.md`), `GoSLIDEEDIT` (`.pptx`), `GoDOCXEDIT` (`.docx`), `GoSHEETSEDIT` (`.xlsx`), and `GoPROJECTEDIT` (`.xlsx`) form the five-app GoXEDIT suite (`https://www.goxedit.com`). All five share the unified `File > Export PDF / Print (Ctrl+P)` watermark modal (6 placements, 5 presets, 3 sliders, slate-gray `#64748B` text or image) and the same `stdio` MCP contract (`v1.5`).

### License and Scope

* **Free use**: Unmodified single-file binaries are free for **personal, non-commercial use** and **internal use within a single legal organization** (see [`LICENSE`](./LICENSE)). Files in `interfaces/` (CLI specs, MCP configs, Agent Skills, and scripts) are open-source under **Apache License 2.0** (see [`interfaces/LICENSE`](./interfaces/LICENSE)).
* **Commercial license required**: Paid client delivery by consulting firms or studios, enterprise OV/EV code-signed deployment packs, or OEM / white-label / SaaS embedding require a separate written license (see [`COMMERCIAL_LICENSE.md`](./COMMERCIAL_LICENSE.md) or `https://www.goxedit.com/license`).
* **Repository scope & trademarks**: This public repository contains no application source code. `GoXEDIT` and all product names and icons remain trademarks of GoXEDIT Project (Lung2478) (see [`NOTICE`](./NOTICE)).
* **Third-party software**: Open-source attributions for bundled components live in [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt).
