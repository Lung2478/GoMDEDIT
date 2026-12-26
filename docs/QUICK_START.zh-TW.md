# GoMDEDIT v2.1.0 快速上手指南

[English](./QUICK_START.en.md) | [專案首頁](../README.md) | [AI 操作介面規格](../interfaces/AI_INTERFACE.md) | [授權條款](../LICENSE)

**GoMDEDIT** 是 Windows 10 與 11 專用的單檔 Markdown、筆記與程式碼編輯器。免安裝即可直接啟動，並內建命令列介面（CLI）與模型上下文協定（MCP，讓本機 AI 助理直接操作檔案的介面）。

> 本機桌面編輯、文件資料不離機，使用時需連線確認授權。

---

## 1. 三步免安裝啟動

1. **直接執行**：雙擊 `GoMDEDIT.exe` 即可開啟，不需安裝程式，也不用設定 Python 環境。
2. **開啟檔案或資料夾**：將 `.md`、程式碼檔或資料夾直接拖進視窗，或點選左上角 **「檔案 > 開啟檔案」**。一次最多可同時開啟 20 個檔案。
3. **設為 `.md` 預設程式（選用）**：對任意 `.md` 檔按右鍵，依序選 **「開啟檔案 > 選擇其他應用程式」**，指定 `GoMDEDIT.exe` 並勾選 **「一律使用」**。視窗已開啟時，雙擊其他檔案會直接在同一視窗新增分頁。

---

## 2. 認識畫面與三種編輯模式

左上角為 `[MD]` 標誌與 **GoMDEDIT** 名稱。你可以隨時切換三種編輯模式：

* **即時預覽（`Ctrl + 1`）**：平時顯示完整排版。點選任何段落、表格、Mermaid 流程圖或 KaTeX 數學公式即可原地修改語法，按 `Esc` 或點選空白處立即渲染。搭配 `Ctrl + 滾輪` 或 `Ctrl + (+ / - / 0)` 可調整 `50%–200%` 預覽縮放。
* **純原始碼（`Ctrl + /`）**：顯示行號、縮排輔助線與 30 種以上語言的彩色高亮。輸入 HTML 標籤時會自動補上結束標籤（`</tag>`）；貼入未加圍欄的程式碼時會自動辨識語言，點一下按鈕即可補加圍欄。
* **雙欄對照（`Ctrl + \`）**：左欄編輯原始碼、右欄即時預覽，捲動任一欄時兩側會依段落行號同步對齊。

### 專注寫作與側邊欄工具

* **專注模式與打字機模式**：由左下角狀態列開啟。專注模式會淡化非輸入段落；打字機模式讓目前輸入行固定在畫面中央。
* **檔案樹與大綱（`Ctrl + Shift + L`）**：檔案樹支援多選一次開啟檔案；大綱會自動將 H1 至 H6 標題轉成可點選的目錄。

---

## 3. 智慧貼上、數位 PDF 匯入與亂碼還原

* **智慧 Office 貼上（`Ctrl + V`）**：
  * 從 Word、Excel 或 PowerPoint 複製文字貼上時，自動過濾 Office 夾帶的圖片快照，只保留乾淨文字。
  * 在 Markdown 貼上 2 格以上的 Excel 或 Word 表格時，自動轉成對齊的 Markdown 表格。
  * 貼上螢幕截圖（例如 `Win + Shift + S`）時，自動存入同目錄的 `./assets/` 並插入相對圖片路徑。
* **數位 PDF 匯入轉 Markdown**：
  * 點選 **「檔案 > 匯入數位 PDF 轉 Markdown...」** 或直接將 `.pdf` 拖進視窗。
  * 內建本機 `pdf-inspector` 引擎，保留標題、清單、程式碼區塊、多欄閱讀順序與表格，輸出為尚未存檔的新 Markdown 分頁，不修改原 PDF。
  * 僅支援含文字層的數位 PDF，不支援掃描影像或光學字元辨識（OCR）。純掃描 PDF 會直接拒收；混合型 PDF 會保留數位頁，並在文首列出略過的掃描頁碼。
* **語法檢查與亂碼修復**：
  * 輸入時在 400 毫秒內完成本機語法檢查，偵測未閉合圍欄、括號、JSON 與 HTML 標籤錯誤，並提供一鍵修復。
  * 自動還原 UTF-8 雙重編碼亂碼（Mojibake）；也可點選右下角編碼選單，改用 `Big5`、`GBK`、`UTF-16` 或 `Windows-1252` 重新載入。

---

## 4. 匯出 PDF、列印與統一浮水印（`Ctrl + P`）

點選 **「檔案 > 匯出 PDF / 列印（`Ctrl + P`）」** 開啟設定視窗，所有控制項皆立即可見：

* **文字或圖片浮水印**：文字採用統一淺岩灰（`#64748B`），圖片支援本機 PNG、SVG、JPG 與 WEBP。
* **5 組文字範本**：`機密`（`機密 CONFIDENTIAL`）、`草稿`（`草稿 DRAFT`）、`內部專用`（`內部專用 INTERNAL`）、`禁止翻印`（`禁止翻印 DO NOT COPY`）、`檔名＋日期`（`{Title} · YYYY-MM-DD`）。
* **6 種排列位置**：`單一置中`、`滿版平鋪`、`左上角`、`右上角`、`左下角`、`右下角`。
* **3 組滑桿與即時預覽**：調整 **透明度**、**大小縮放** 與 **旋轉角度**，右側即時顯示迷你 A4 預覽。
* **不改動原始檔**：浮水印只在列印與匯出 PDF 時疊加，絕不修改 `.md` 原檔；每次重啟軟體時浮水印預設關閉。

---

## 5. 常用快捷鍵一覽

| 快捷鍵 | 功能 |
| :--- | :--- |
| `Ctrl + 1` | 切換至即時預覽模式 |
| `Ctrl + /` | 切換至純原始碼模式 |
| `Ctrl + \` | 切換至雙欄同步對照模式 |
| `Shift + Alt + F` | 自動排版與縮排格式化 |
| `Ctrl + N` / `Ctrl + O` | 新增分頁 / 開啟檔案 |
| `Ctrl + S` / `Ctrl + Shift + S` | 儲存 / 另存新檔 |
| `Ctrl + W` | 關閉目前分頁 |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | 切換分頁（亦可拖曳調整順序） |
| `Ctrl + F` / `Ctrl + H` | 搜尋 / 尋找與取代 |
| `Ctrl + P` | 開啟「檔案 > 匯出 PDF / 列印」與浮水印視窗 |
| `Ctrl + Shift + L` | 開關左側檔案樹與大綱側邊欄 |
| `Ctrl + (+ / - / 0)` | 調整或重設即時預覽縮放比例（`50%–200%`） |
| `Esc` | 完成區塊編輯並立即重新渲染 |

---

## 6. AI 助理（MCP）與命令列（CLI）操作

同一支 `GoMDEDIT.exe` 內建 `stdio` MCP 伺服器（`GoMDEDIT.exe mcp`，7 個工具）與無頭 CLI（7 個子指令），不需額外安裝 Python。所有寫入操作都強制要求獨立 `--output` 路徑，嚴禁覆寫原檔（違規回傳退出碼 `2`）。

內建 MCP 透過本機標準輸入輸出（`stdio`）通訊，不開啟網路埠；若串接雲端 AI 模型，資料是否傳出取決於你選用的外部 AI 模型。完整規格請見 [`interfaces/AI_INTERFACE.md`](../interfaces/AI_INTERFACE.md) 與 [`interfaces/skills/gomdedit-operator/SKILL.md`](../interfaces/skills/gomdedit-operator/SKILL.md)。

```powershell
# 查詢版本、授權與支援副檔名
.\GoMDEDIT.exe info --json --report .\info.json

# 唯讀盤點資料夾內的編碼、亂碼與問題數
.\GoMDEDIT.exe audit .\docs_folder --json --report .\audit.json

# 安全批次重製到獨立輸出目錄（修亂碼、轉 UTF-8 並統一換行，不覆寫原檔）
.\GoMDEDIT.exe batch .\docs_folder --output .\rebuilt_docs --eol lf --json --report .\batch.json

# 檢查 Markdown 圍欄、相對圖片、JSON 與 HTML 語法
.\GoMDEDIT.exe check .\rebuilt_docs --json --report .\check.json

# 將數位 PDF 轉為 Markdown 至獨立輸出路徑（純掃描 PDF 會明確拒收）
.\GoMDEDIT.exe import-pdf .\spec.pdf --output .\spec.md --json --report .\pdf_import.json
```

---

## 7. GoXEDIT 五件套家族

| 軟體 | 檔案格式 | 定位 | 官網頁面 |
| :--- | :---: | :--- | :--- |
| `GoMDEDIT` | `.md` | Markdown、筆記與程式碼編輯器 | `https://mdedit.goxedit.com` |
| `GoSLIDEEDIT` | `.pptx` | PowerPoint 與 Google Slides 交集簡報編輯器 | `https://slideedit.goxedit.com` |
| `GoDOCXEDIT` | `.docx` | Word 與 Google Docs 交集文書編輯器 | `https://docxedit.goxedit.com` |
| `GoSHEETSEDIT` | `.xlsx` | Excel 與 Google Sheets 交集試算表編輯器 | `https://sheetsedit.goxedit.com` |
| `GoPROJECTEDIT` | `.xlsx` | 標準 `.xlsx` 專案排程與甘特圖編輯器 | `https://projectedit.goxedit.com` |

---

## 8. 隱私與雙軌授權說明

* **本機資料與網路邊界**：本機桌面編輯、文件資料不離機，使用時需連線確認授權。個人介面設定僅儲存在本機 `%USERPROFILE%\.gomdedit\config.json`。
* **免費使用**：未修改的單檔執行檔可免費供**個人非商業使用**，以及**單一企業內部團隊**評估與日常工作使用（詳見 [`LICENSE`](../LICENSE)）；`interfaces/` 目錄內的 AI 規格、MCP 設定與範例腳本採 **Apache License 2.0** 開源（見 [`interfaces/LICENSE`](../interfaces/LICENSE)）。
* **需另行書面商業授權**：顧問公司或工作室納入收費客戶交付、企業 OV/EV 憑證簽章部署包、或 OEM／白牌／SaaS 內嵌（詳見 [`COMMERCIAL_LICENSE.md`](../COMMERCIAL_LICENSE.md) 或 `https://www.goxedit.com/license`）。
* **原始碼與商標**：本公開倉不含應用程式原始碼，僅提供執行檔發行說明、指南、公開 AI 介面與授權聲明；`GoXEDIT` 與各軟體名稱、圖示保留商標權（見 [`NOTICE`](../NOTICE)）；第三方元件清單見 [`THIRD_PARTY_NOTICES.txt`](../THIRD_PARTY_NOTICES.txt)。
