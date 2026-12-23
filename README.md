# GoMDEDIT

[繁體中文](#繁體中文) | [English](#english) | [快速上手指南](./Quick_Start.md) | [AI 操作介面規格](./interfaces/AI_INTERFACE.md) | [授權條款](./LICENSE)

---

## 繁體中文

**GoMDEDIT** 是一款適用於 Windows 10 與 11 的單一執行檔 Markdown、筆記與程式碼編輯器。軟體免安裝、完全離線運作，也不會回傳任何遙測資料。

同一支執行檔內建無頭命令列介面（CLI）與模型上下文協定（MCP）伺服器。外部 AI 代理人可直接讀寫本機檔案，不需連網，也不用額外安裝 Python。

本倉庫是 GoMDEDIT 的公開發行與官方 AI 操作介面入口，提供最新版執行檔下載、快速上手指南、介面規格與授權聲明。

### 下載與啟動

* 前往 [GitHub Releases](https://github.com/Lung2478/GoMDEDIT/releases/latest) 下載最新版 **`GoMDEDIT.exe`**，雙擊即可開啟使用。
* 發行包隨附 `Quick_Start.md`、`LICENSE`、`NOTICE`、`THIRD_PARTY_NOTICES.txt`、`interfaces/` 目錄，以及 `SHA256SUMS.txt` 檔案校驗碼。

### 主要功能

1. **三種編輯視角**：
   * **即時預覽（`Ctrl + 1`）**：點擊任意段落即可原地修改語法，按 `Esc` 立即恢復排版畫面。
   * **純原始碼（`Ctrl + /`）**：提供行號、縮排輔助線，以及超過 30 種程式語言的語法高亮。編輯器可自動辨識 18 種以上語言並一鍵補加圍欄，也支援 HTML 成對標籤自動補全。輸入時會在 400 毫秒內完成離線語法檢查，並提供一鍵修復。
   * **雙欄同步對照（`Ctrl + \`）**：左欄編輯原始碼、右欄即時預覽，捲動時會依區塊行號雙向對齊。
2. **離線進階排版**：
   * 完整支援 GitHub 風格擴充表格（GFM）、互動式待辦清單、5 種提示區塊（`[!NOTE]` 至 `[!CAUTION]`）與多頁輪播卡（````` ````carousel `````）。
   * 內建離線 Mermaid 流程圖與 KaTeX 數學公式渲染引擎，斷網環境下也能完整顯示。
3. **辦公貼上、數位 PDF 匯入、列印與亂碼還原**：
   * **數位 PDF 匯入轉 Markdown**：內建離線 `pdf-inspector` 解析引擎，可透過「檔案 -> 匯入數位 PDF 轉 Markdown...」或直接將 `.pdf` 拖進視窗，還原數位文字版 PDF 的標題、清單、程式碼區塊、多欄順序與表格。若檔案為純掃描影像，系統會直接拒收並提示（不含 OCR）；若為混合型檔案，會保留數位文字頁並於文首列出略過的掃描頁碼。
   * **智慧剪貼簿分流（`Ctrl + V`）**：從 Word、Excel 或 PowerPoint 複製文字貼上時，不會誤存成圖片快照。貼上 Excel 或 Word 表格會自動轉成對齊的 Markdown 表格；貼上純螢幕截圖則自動存進同目錄的 `./assets/`。
   * **跨頁浮水印列印（`Ctrl + P`）**：支援文字與本機圖片浮水印，可選滿版交錯平鋪或單一置中，並在列印前提供迷你 A4 預覽。每次重新啟動軟體時，浮水印開關預設關閉，避免誤印。
   * **中文亂碼還原**：自動修復 CP1252 或 Latin-1 造成的雙重編碼亂碼（Mojibake），也支援手動切換 Big5、GBK 與 UTF-16 重新讀取檔案。
4. **內建 MCP 與 CLI（全面防覆寫原檔）**：
   * **內建 MCP（`GoMDEDIT.exe mcp`）**：免安裝 Python，透過標準輸入輸出（stdio）即可在 Antigravity、Claude Desktop 或 Cursor 掛載 7 個工具（`gomdedit_info`、`gomdedit_audit`、`gomdedit_check`、`gomdedit_fix_encoding`、`gomdedit_normalize`、`gomdedit_batch`、`gomdedit_import_pdf`）。預設每批回傳上限為 `max_items: 50`，並優先保留問題項。
   * **統一 CLI**：支援 `info`、`audit`、`check`、`fix-encoding`、`normalize`、`batch` 與 `import-pdf` 七個子指令。凡是寫入操作都必須指定獨立的 `--output` 路徑，嚴禁覆寫原檔。寫入全程採防撞檔原子寫入，遇檔案鎖定會回傳 `FILE_LOCKED`，並統一輸出標準 UTF-8 JSON 格式。

### AI 自動化與介面檔案（`interfaces/`）

* **CLI 與 MCP 技術規格書**：[`interfaces/AI_INTERFACE.md`](./interfaces/AI_INTERFACE.md)
* **AI 代理人技能檔（Skill）**：[`interfaces/skills/gomdedit-operator/SKILL.md`](./interfaces/skills/gomdedit-operator/SKILL.md)
* **單檔 MCP 掛載設定範例**：[`interfaces/mcp/mcp_config_example.json`](./interfaces/mcp/mcp_config_example.json)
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

若同時使用 GoXEDIT 家族的四套離線工具，可在同一份 MCP 設定檔內一次掛載，完全不需要安裝系統 Python：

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

### 授權與公開倉範圍

* **免費使用與授權**：本發行套組（含單一執行檔與 `interfaces/`）採 [Apache License 2.0](./LICENSE) 授權，個人與企業皆可免費使用與再分發。
* **商標保留**：`GoMDEDIT` 與 `GoXEDIT` 的名稱及圖示依 Apache License 2.0 第 6 條與 [`NOTICE`](./NOTICE) 保留商標權，衍生或再分發版本不得冒用官方品牌。
* **不含原始碼**：本公開倉僅提供發行包下載、使用指南、官方 AI 介面與授權聲明，不存放應用程式原始碼。
* **第三方元件清單**：執行檔內嵌的前端與 Python 套件授權資訊，請見 [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt)。

---

## English

**GoMDEDIT** is a portable, single-file Markdown, note, and code editor for Windows 10 and 11. It runs completely offline with no installer, no network requests, and no telemetry.

The same executable embeds both a local Headless CLI and a zero-dependency `stdio` MCP server (`GoMDEDIT.exe mcp`) exposing 7 tools, including offline digital PDF-to-Markdown import (text-based PDFs only; scanned OCR is intentionally out of scope). External AI agents can audit, check, rebuild, and import local files directly without installing system Python.

This repository is the official release and AI interface hub for GoMDEDIT. It hosts portable downloads, bilingual guides, AI interface specifications, and legal notices; application source code is not stored here.

### Quick Links

* **Download the latest executable**: [GitHub Releases](https://github.com/Lung2478/GoMDEDIT/releases/latest)
* **Read the bilingual guide**: [`Quick_Start.md`](./Quick_Start.md)
* **Connect AI agents and automation**:
  * CLI and MCP specification: [`interfaces/AI_INTERFACE.md`](./interfaces/AI_INTERFACE.md)
  * Agent skill file: [`interfaces/skills/gomdedit-operator/SKILL.md`](./interfaces/skills/gomdedit-operator/SKILL.md)
  * MCP client configuration: [`interfaces/mcp/mcp_config_example.json`](./interfaces/mcp/mcp_config_example.json)
  * Batch rebuild examples: [`interfaces/examples/batch_rebuild.ps1`](./interfaces/examples/batch_rebuild.ps1) | [`interfaces/examples/batch_rebuild.py`](./interfaces/examples/batch_rebuild.py)

### License and Scope

* **Free to use and redistribute**: Distributed under the [Apache License 2.0](./LICENSE) for both personal and commercial use.
* **Trademarks**: `GoMDEDIT` and `GoXEDIT` brand names and icons remain protected under Section 6 of the license and [`NOTICE`](./NOTICE).
* **Third-party software**: Open-source attributions for bundled components live in [`THIRD_PARTY_NOTICES.txt`](./THIRD_PARTY_NOTICES.txt).
