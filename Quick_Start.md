# GoMDEDIT 快速上手指南

[繁體中文](#繁體中文) | [English](#english)

---

## 繁體中文

### 1. 免安裝立即啟動

1. **直接開啟**：雙擊資料夾內的 `GoMDEDIT.exe` 即可使用。不需安裝、不需連網，也不用設定執行環境。
2. **隨身攜帶**：只要複製單一執行檔 `GoMDEDIT.exe` 到任何 Windows 10 或 11 電腦即可執行（使用系統內建的 Edge WebView2 引擎）。
3. **試用預覽功能**：將這份 `Quick_Start.md` 拖進視窗，或從左上角點選「檔案 -> 開啟檔案」，即可看到即時排版效果。
4. **設為預設程式（選用）**：對任意 `.md` 檔案按右鍵，依序選「開啟檔案 -> 選擇其他應用程式」，指定 `GoMDEDIT.exe` 並勾選「一律使用」。視窗已開啟時，再次雙擊其他 `.md` 檔案會自動在同一視窗以新分頁開啟。

### 2. 核心編輯模式與輔助功能

* **即時預覽（`Ctrl + 1`）**：預設顯示排版後的畫面。點擊任意段落、表格、Mermaid 流程圖或 KaTeX 數學公式即可原地修改語法，按 `Esc` 或點擊外部立即重新渲染。
* **純原始碼（`Ctrl + /`）**：顯示行號、縮排輔助線與 30 種以上程式語言及設定檔的語法高亮。輸入 HTML 標籤會自動補全結束標籤（`</tag>`）；輸入無圍欄的程式碼時會自動辨識語言，並可一鍵補上圍欄。
* **雙欄同步對照（`Ctrl + \`）**：左欄編輯原始碼、右欄看即時預覽，兩欄會依區塊行號雙向同步捲動。
* **專注模式與打字機模式**：從底部狀態列左側一鍵切換，可淡化周圍段落並讓輸入行維持在螢幕中央。
* **Office 智慧貼上（`Ctrl + V`）**：
  * 從 Word、Excel 或 PowerPoint 複製文字貼上時，會自動過濾多餘的圖片快照，只貼上乾淨文字。
  * 在 Markdown 文件貼上 2 格以上的 Excel 或 Word 表格時，會自動轉成對齊的 Markdown 表格。
  * 貼上純螢幕截圖（例如 `Win + Shift + S`）時，會自動存到同目錄的 `./assets/` 並插入相對圖片語法。
* **數位 PDF 匯入轉 Markdown**：從「檔案 -> 匯入數位 PDF 轉 Markdown...」選取 `.pdf` 檔，或直接把 `.pdf` 拖進視窗，即可離線轉為可編輯的新 Markdown 分頁（保留標題、清單、多欄閱讀順序與表格，不覆寫原檔）。本功能僅支援含文字層的數位 PDF，不支援掃描圖片或純掃描 PDF；遇混合型 PDF 時會保留數位頁並於文首列出略過頁碼。
* **列印與浮水印（`Ctrl + P`）**：支援文字浮水印（可套用範本、日期與檔名副標）與本機圖片浮水印，可選滿版交錯平鋪或單一置中。列印或匯出 PDF 前提供迷你 A4 即時預覽；每次重啟軟體時，浮水印開關預設關閉，避免誤印。

### 3. 常用快捷鍵

| 快捷鍵 | 功能說明 |
| :--- | :--- |
| `Ctrl + 1` | 切換至即時預覽模式 |
| `Ctrl + /` | 切換至純原始碼模式 |
| `Ctrl + \` | 切換至雙欄同步對照模式 |
| `Shift + Alt + F` | 自動排版與縮排格式化 |
| `Ctrl + N` / `Ctrl + O` | 新增空白分頁 / 開啟檔案 |
| `Ctrl + S` / `Ctrl + Shift + S` | 儲存檔案 / 另存新檔 |
| `Ctrl + W` | 關閉目前分頁 |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | 循環切換分頁（亦可拖曳分頁調整順序） |
| `Ctrl + F` / `Ctrl + H` | 搜尋關鍵字 / 尋找與取代 |
| `Ctrl + P` | 開啟列印與浮水印視窗 / 匯出 PDF |
| `Ctrl + Shift + L` | 展開或收合左側檔案樹與大綱側邊欄 |
| `Esc` | 完成區塊編輯並即時重新渲染 |

### 4. AI 代理人與命令列操作

除了桌面視窗，`GoMDEDIT.exe` 直接內建模型上下文協定（MCP）伺服器（`GoMDEDIT.exe mcp`，採標準輸入輸出通訊）與無頭命令列介面（CLI），完全不需要安裝 Python。

所有寫入指令都強制要求獨立的 `--output` 路徑，嚴禁覆寫原檔。完整規格請參閱 `interfaces/AI_INTERFACE.md` 與 `interfaces/skills/gomdedit-operator/SKILL.md`。

```powershell
# 查看版本、授權與支援副檔名
.\GoMDEDIT.exe info --json --report .\info.json

# 唯讀盤點資料夾內的亂碼、編碼與問題數
.\GoMDEDIT.exe audit .\docs_folder --json --report .\audit.json

# 安全批次重製到獨立輸出目錄（修亂碼、轉 UTF-8 並統一換行，不覆寫原檔）
.\GoMDEDIT.exe batch .\docs_folder --output .\rebuilt_docs --eol lf --json --report .\batch.json

# 離線檢查 Markdown 圍欄、相對圖片連結、JSON 與 HTML 語法
.\GoMDEDIT.exe check .\rebuilt_docs --json --report .\check.json

# 離線匯入數位 PDF 轉為 Markdown（不覆寫原檔，純掃描 PDF 會明確拒收）
.\GoMDEDIT.exe import-pdf .\spec.pdf --output .\spec.md --json --report .\pdf_import.json
```

### 5. 隱私與授權

* **離線隱私**：`GoMDEDIT.exe` 不連線至任何遠端伺服器，也不回傳遙測或使用紀錄。個人設定只存放在本機 `%USERPROFILE%\.gomdedit\config.json`。
* **授權與商標**：本發行套組採 **Apache License 2.0** 授權，個人與企業皆可免費使用。品牌名稱依 `NOTICE` 保留商標權；第三方元件清單請見 `THIRD_PARTY_NOTICES.txt`。

---

## English

### 1. Launch Without Installing

1. **Run directly**: Double-click `GoMDEDIT.exe` in this folder. You need no installer, no internet connection, and no extra runtime.
2. **Copy anywhere**: Move the single `GoMDEDIT.exe` file to any Windows 10 or 11 PC. It uses the built-in Edge WebView2 engine.
3. **Preview this guide**: Drag `Quick_Start.md` into the window, or select `File -> Open File`, to see live rendering right away.
4. **Set as default for `.md` files (optional)**: Right-click any `.md` file, choose `Open with -> Choose another app`, pick `GoMDEDIT.exe`, and check `Always`. While a window is open, double-clicking another `.md` file opens it as a new tab in the same window.

### 2. Core Editing Modes and Helpers

* **Live Preview (`Ctrl + 1`)**: Shows clean rendered output by default. Click any paragraph, table, Mermaid diagram, or KaTeX formula to edit its Markdown inline, then press `Esc` or click outside to render again.
* **Source Mode (`Ctrl + /`)**: Displays line numbers, indentation guides, and syntax highlighting for Markdown plus 30+ programming and config languages. It auto-closes `<tag></tag>` pairs, detects unfenced code languages, and runs 400ms offline diagnostics with one-click fixes.
* **Split View (`Ctrl + \`)**: Shows source code on the left and live preview on the right, with bidirectional line-anchor scroll sync.
* **Focus Mode and Typewriter Mode**: Toggle from the bottom-left status bar to dim surrounding paragraphs and keep the active line vertically centered.
* **Smart Clipboard Paste (`Ctrl + V`)**:
  * Pasting text from MS Word, Excel, or PowerPoint strips Office's bundled bitmap snapshot and pastes clean text.
  * Pasting multi-cell Excel or Word tables into Markdown converts them into aligned GitHub-style tables.
  * Pasting screenshots (such as `Win + Shift + S`) saves the image to `./assets/` beside the document and inserts a relative Markdown image link.
* **Digital PDF to Markdown Import**: Choose `File -> Import Digital PDF to Markdown...` or drag `.pdf` files onto the window to convert text-based PDFs offline into an unsaved Markdown tab (preserving headings, lists, multi-column order, and tables without touching the source PDF). Pure scanned/image-only PDFs are rejected; mixed PDFs keep digital pages and prepend a warning listing skipped pages.
* **Print and Watermark (`Ctrl + P`)**: Add text watermarks (with presets, date/filename subtitles, and color swatches) or local image watermarks in tiled or centered layout. Check the live mini A4 preview before printing or exporting to PDF. The watermark switch resets to off each time you launch the app.

### 3. Essential Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + 1` | Switch to Live Preview |
| `Ctrl + /` | Switch to Source Mode |
| `Ctrl + \` | Switch to Split View |
| `Shift + Alt + F` | Auto-format and indent document or code |
| `Ctrl + N` / `Ctrl + O` | New tab / Open file |
| `Ctrl + S` / `Ctrl + Shift + S` | Save / Save As |
| `Ctrl + W` | Close current tab |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | Cycle through tabs (or drag tabs to reorder) |
| `Ctrl + F` / `Ctrl + H` | Find / Find and Replace |
| `Ctrl + P` | Open Print and Watermark dialog / Export PDF |
| `Ctrl + Shift + L` | Toggle Files and Outline sidebar |
| `Esc` | Commit inline block edit and re-render |

### 4. AI Agents, Built-in MCP, and Headless CLI

`GoMDEDIT.exe` also embeds a zero-Python `stdio` MCP server (`GoMDEDIT.exe mcp`) and a local Headless CLI. Every write command requires a separate `--output` path so original files are never overwritten. See `interfaces/AI_INTERFACE.md` and `interfaces/skills/gomdedit-operator/SKILL.md` for full details.

```powershell
.\GoMDEDIT.exe info --json --report .\info.json
.\GoMDEDIT.exe audit .\docs_folder --json --report .\audit.json
.\GoMDEDIT.exe batch .\docs_folder --output .\rebuilt_docs --eol lf --json --report .\batch.json
.\GoMDEDIT.exe check .\rebuilt_docs --json --report .\check.json
.\GoMDEDIT.exe import-pdf .\spec.pdf --output .\spec.md --json --report .\pdf_import.json
```

### 5. Privacy and License

* **Offline privacy**: `GoMDEDIT.exe` makes zero external requests, sends zero telemetry, and uploads nothing to the cloud. Local preferences stay in `%USERPROFILE%\.gomdedit\config.json`.
* **License and trademarks**: Distributed under the **Apache License 2.0** for personal and commercial use. Brand names remain protected under `NOTICE`; third-party attributions are listed in `THIRD_PARTY_NOTICES.txt`.
