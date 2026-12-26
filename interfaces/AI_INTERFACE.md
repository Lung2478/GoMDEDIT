# GoMDEDIT AI 操作介面規格

[繁體中文](#繁體中文) | [English](#english) | [介面授權（Apache-2.0）](./LICENSE) | [執行檔授權（EULA）](../LICENSE) | [商業授權](../COMMERCIAL_LICENSE.md)

---

## 繁體中文

### 1. 三種執行模式、網路邊界與安全規則

同一支 `GoMDEDIT.exe`（版本 `2.1.0`，GoXEDIT 家族 AI 契約 `contractVersion: "1.5"`）免安裝且不依賴系統 Python。本機桌面編輯、文件資料不離機，使用時需連線確認授權。內建 MCP 透過本機標準輸入輸出（`stdio`）通訊，不開啟網路埠；若串接雲端 AI 模型，資料是否傳出取決於你選用的外部 AI 模型。

授權採雙軌制：`interfaces/` 目錄檔案採 [Apache License 2.0](./LICENSE) 開源；編譯後的單檔執行檔 `GoMDEDIT.exe` 依 [`LICENSE`](../LICENSE) 免費供個人非商業及單一企業內部團隊使用（商業交付、簽章部署與 OEM 詳見 [`COMMERCIAL_LICENSE.md`](../COMMERCIAL_LICENSE.md)）；商標保留見 [`NOTICE`](../NOTICE)。

單一執行檔支援三種執行模式：

1. **桌面視窗模式**：雙擊啟動，或傳入檔案與資料夾路徑（`GoMDEDIT.exe notes.md`）。
2. **內建模型上下文協定（MCP）伺服器模式（建議給 AI 客戶端使用）**：執行 `GoMDEDIT.exe mcp`，透過本機 `stdio` 以 JSON-RPC 2.0 協定（`2024-11-05`）於單一行程內回應 7 個工具，沒有額外啟動子行程的延遲。
3. **無頭命令列介面（CLI）模式**：直接傳入頂層子指令（`info`、`audit`、`check`、`fix-encoding`、`normalize`、`batch`、`import-pdf`，或 `--version`、`--help`），不開啟視窗靜默執行，並輸出標準 UTF-8 JSON（包含 `durationMs`、`totalCount`、`returnedCount` 與 `truncated` 欄位）。

所有操作遵守與 GoXEDIT 家族一致的強制安全規則：

* **嚴禁覆寫原檔**：`fix-encoding`、`normalize`、`batch` 與 `import-pdf` 都強制要求獨立的 `--output` 路徑或目錄。若輸出位置與來源重疊，或位於來源目錄內部，程式會立刻阻擋並回傳退出碼 `2`（`code: "NON_OVERWRITE_VIOLATION"`）。
* **防撞檔原子寫入**：所有輸出檔與 `--report` JSON 都先寫入含程序編號（PID）與隨機碼的唯一暫存檔（`<target>.<pid>.<nonce>.gomdedit.tmp`），再透過 `os.replace()` 一次替換；若寫入失敗會自動清除暫存檔。
* **可重試的鎖檔偵測**：遇到系統鎖檔錯誤 `PermissionError` 時，明確回傳 `"code": "FILE_LOCKED"` 與 `"retryable": true`。
* **清單回傳上限**：MCP 工具預設 `max_items = 50`，優先保留錯誤與問題項；傳入 `0` 代表不限制。CLI 預設不限制，也可加上 `--max-items N` 或 `--report <path>` 取得完整報告。
* **自動略過暫存與系統目錄**：掃描資料夾時自動略過 `~$*`、`*.tmp`、隱藏的點開頭檔案與目錄，以及 `.git`、`node_modules`、`.venv` 與 `dist`。

### 2. 退出碼與錯誤碼規範

| 退出碼 | `code` / `status` | `retryable` | 語意說明與建議動作 |
| :---: | :--- | :---: | :--- |
| `0` | `status: "ok"` | `false` | 全部成功完成；讀取 JSON `summary` 向使用者回報結果。 |
| `1` | `FILE_LOCKED` | `true` | 檔案正被其他程式鎖定；請先關閉佔用程式後再重試。 |
| `1` | `PDF_SCANNED_UNSUPPORTED` / `PDF_ENCRYPTED_OR_CORRUPT` | `false` | PDF 為純掃描影像、無足夠文字層或受加密損毀；請勿重試，改由外部工具處理。 |
| `1` | `issues_found` / `partial_error` / `RUNTIME_ERROR` | `false`（批次鎖檔項為 `true`） | `check` 檢出語法或連結問題，或部分檔案讀寫失敗；檢視 `items[]` 定位原因。 |
| `2` | `NON_OVERWRITE_VIOLATION` / `INVALID_INPUT` / `INVALID_ARGUMENTS` | `false` | 參數錯誤、來源路徑不存在或觸發防覆寫保護；修正參數後重試。 |

### 3. 內建 MCP 伺服器設定與工具清單

不需要安裝 Python 或額外腳本。在 Antigravity、Claude Desktop 或 Cursor 貼上 [`interfaces/mcp/mcp_config_example.json`](./mcp/mcp_config_example.json) 即可一次掛載 GoXEDIT 五件套家族（`GoMDEDIT`、`GoSLIDEEDIT`、`GoDOCXEDIT`、`GoSHEETSEDIT`、`GoPROJECTEDIT`）：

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

| MCP 工具名稱 | 對應 CLI 子指令 | 關鍵參數 | 功能摘要 |
| :--- | :--- | :--- | :--- |
| `gomdedit_info` | `info` | 無 | 查詢版本（`2.1.0`）、`contractVersion`（`1.5`）、雙軌授權（`GoXEDIT-Binary-EULA (interfaces/: Apache-2.0)`）與能力清單 |
| `gomdedit_audit` | `audit` | `input_path`, `recursive?`, `extensions?`, `max_items?` | 唯讀盤點編碼、亂碼、檔案開頭編碼標記（BOM）、換行符、大綱與問題數（預設 `max_items: 50`） |
| `gomdedit_check` | `check` | `input_path`, `recursive?`, `extensions?`, `max_items?` | 唯讀驗證 Markdown 圍欄、相對圖片、JSON、HTML/XML 與編碼（優先保留問題項） |
| `gomdedit_fix_encoding` | `fix-encoding` | `input_path`, `output`, `recursive?`, `extensions?`, `dry_run?`, `max_items?` | 還原雙重編碼亂碼（Mojibake）並將舊編碼轉成乾淨 UTF-8 至獨立 `output` |
| `gomdedit_normalize` | `normalize` | `input_path`, `output`, `eol?`, `recursive?`, `extensions?`, `dry_run?`, `max_items?` | 統一 `lf` 或 `crlf` 換行並去除 BOM 至獨立 `output` |
| `gomdedit_batch` | `batch` | `input_dir`, `output`, `eol?`, `recursive?`, `extensions?`, `dry_run?`, `max_items?` | 遞迴重製整個資料夾至獨立 `output` 目錄並回傳健檢摘要 |
| `gomdedit_import_pdf` | `import-pdf` | `input_path`, `output`, `recursive?`, `dry_run?`, `max_items?` | 於本機將數位文字版 PDF 轉為結構化 Markdown 至獨立 `output`（混合檔文首附略過頁提醒並回傳 `skippedScannedPages`；純掃描檔回傳 `PDF_SCANNED_UNSUPPORTED`） |

### 4. CLI 七大子指令用法

> **Windows PowerShell 使用提醒**：`GoMDEDIT.exe` 採無黑框視窗模式封裝。在互動式 PowerShell 執行時，請搭配 `Start-Process -Wait -PassThru` 或管線 `| Out-Null` 等待結束，並一律加上 `--report <path.json>`，再用 `Get-Content -Encoding UTF8` 讀取結果。若改由 Python `subprocess.run(...)` 呼叫，程式會自動同步等待。

```powershell
# 1. info — 查詢版本、授權與支援副檔名
GoMDEDIT.exe info --json --report .\info.json

# 2. audit — 唯讀盤點資料夾或單檔（預設遞迴，可加 --no-recursive 或 --extensions .md,.txt）
GoMDEDIT.exe audit .\legacy_docs --extensions .md,.html,.txt --json --report .\audit.json

# 3. check — 唯讀語法與相對圖片檢查（0 問題回傳退出碼 0，有問題回傳 1）
GoMDEDIT.exe check .\legacy_docs --json --report .\check.json

# 4. fix-encoding — 還原亂碼與舊編碼轉 UTF-8（強制獨立 --output，支援 --dry-run）
GoMDEDIT.exe fix-encoding .\legacy_docs --output .\rebuilt_utf8 --dry-run --json --report .\fix_preview.json
GoMDEDIT.exe fix-encoding .\legacy_docs --output .\rebuilt_utf8 --json --report .\fix_result.json

# 5. normalize — 統一換行符並去除 BOM（強制獨立 --output，支援 --eol lf|crlf 與 --dry-run）
GoMDEDIT.exe normalize .\legacy_docs --output .\rebuilt_lf --eol lf --json --report .\norm_result.json

# 6. batch — 批次安全重製資料夾（修亂碼、轉 UTF-8、統一換行、去 BOM 並執行檢查）
GoMDEDIT.exe batch .\legacy_docs --output .\rebuilt_clean --eol lf --json --report .\batch_result.json

# 7. import-pdf — 本機將數位 PDF（單檔或資料夾）轉為 Markdown（強制獨立 --output，支援 --dry-run）
GoMDEDIT.exe import-pdf .\specs --output .\specs_md --json --report .\pdf_import.json
```

### 5. AI 生成文件時的 Markdown 寫作規範

1. **編碼與換行**：使用無 BOM 的 UTF-8 編碼，並統一採用 LF 換行。
2. **相對圖片路徑**：圖片集中存放於同目錄 `./assets/`，以 `![描述](./assets/image.png)` 引用。
3. **本機渲染支援的進階區塊語法**：
   * 提示區塊：`> [!NOTE]`、`> [!TIP]`、`> [!IMPORTANT]`、`> [!WARNING]`、`> [!CAUTION]`
   * Mermaid 流程圖：使用 ```` ```mermaid ```` 圍欄
   * KaTeX 數學公式：行內用 `$...$`，獨立區塊用 `$$...$$`（一般金額 `$` 請跳脫為 `\$100` 或放入反引號）
   * 多頁輪播卡：使用四個反引號 ````` ````carousel ````` 搭配 `<!-- slide -->`
   * 本機行號連結：`[檔名](file:///C:/path/to/file.md#L10)`

---

## English

### 1. Three Modes, Network Boundary, and Safety Guardrails

`GoMDEDIT.exe` (`2.1.0`, GoXEDIT AI `contractVersion: "1.5"`) runs with no external Python runtime. Local desktop editing — your files stay on your PC; an internet connection is required for license verification. The built-in MCP server uses local `stdio` with no open network ports. If you connect a cloud AI model, whether data leaves your network depends on that AI model.

Dual-track licensing applies: files inside `interfaces/` are open-source under [Apache License 2.0](./LICENSE); compiled `GoMDEDIT.exe` binaries are governed by [`LICENSE`](../LICENSE) (free for personal and single-organization internal use; commercial terms in [`COMMERCIAL_LICENSE.md`](../COMMERCIAL_LICENSE.md)); trademarks are reserved under [`NOTICE`](../NOTICE).

One executable provides three execution modes:

* **Desktop GUI**: Double-click the executable or pass file and folder paths (`GoMDEDIT.exe notes.md`).
* **Built-in `stdio` MCP Server**: Run `GoMDEDIT.exe mcp` (JSON-RPC 2.0, Protocol `2024-11-05`). It executes all 7 tools in-process with zero subprocess startup delay. Scan and batch tools default to `max_items: 50` (problem items first; pass `0` for unlimited). See [`interfaces/mcp/mcp_config_example.json`](./mcp/mcp_config_example.json) for the full 5-app GoXEDIT suite configuration.
* **Headless CLI**: Run top-level subcommands (`info`, `audit`, `check`, `fix-encoding`, `normalize`, `batch`, `import-pdf`) to get structured UTF-8 JSON with `durationMs`, `totalCount`, `returnedCount`, and `truncated`.

Every CLI and MCP call enforces three mandatory guardrails:

* **Non-overwrite protection**: `fix-encoding`, `normalize`, `batch`, and `import-pdf` require a separate `--output` path strictly outside the source path. Any overlap fails fast with exit code `2` (`NON_OVERWRITE_VIOLATION`).
* **Collision-safe atomic writes**: Every output file and `--report` JSON writes to a unique `<target>.<pid>.<nonce>.gomdedit.tmp` file first, then swaps in with `os.replace()`. Failed writes clean up the temp file automatically.
* **Standard exit codes**:
  * `0`: Success (`status: "ok"`).
  * `1`: Validation issues (`check`), locked file (`FILE_LOCKED` with `retryable: true`), unsupported scanned/encrypted PDF (`PDF_SCANNED_UNSUPPORTED` / `PDF_ENCRYPTED_OR_CORRUPT` with `retryable: false`), or partial file error (`partial_error`).
  * `2`: Invalid arguments, missing source path, or `NON_OVERWRITE_VIOLATION`.

### 2. CLI and MCP Command Reference

| CLI Subcommand | Built-in MCP Tool | Key Arguments | Purpose |
| :--- | :--- | :--- | :--- |
| `GoMDEDIT.exe info` | `gomdedit_info` | `--json`, `--report` | Return version (`2.1.0`), `contractVersion` (`1.5`), dual-track license (`GoXEDIT-Binary-EULA (interfaces/: Apache-2.0)`), and capabilities |
| `GoMDEDIT.exe audit <path>` | `gomdedit_audit` | `--no-recursive`, `--extensions`, `--max-items`, `--json`, `--report` | Inspect encoding, Mojibake, BOM, EOL, headings, and issue counts (read-only) |
| `GoMDEDIT.exe check <path>` | `gomdedit_check` | `--no-recursive`, `--extensions`, `--max-items`, `--json`, `--report` | Validate Markdown fences, local images, JSON, HTML/XML, and encoding (read-only) |
| `GoMDEDIT.exe fix-encoding <path> --output <dest>` | `gomdedit_fix_encoding` | `--no-recursive`, `--extensions`, `--max-items`, `--dry-run`, `--json`, `--report` | Restore Mojibake and convert legacy encodings to clean UTF-8 |
| `GoMDEDIT.exe normalize <path> --output <dest>` | `gomdedit_normalize` | `--eol lf\|crlf`, `--no-recursive`, `--extensions`, `--max-items`, `--dry-run`, `--json`, `--report` | Normalize line endings and strip UTF-8 BOM |
| `GoMDEDIT.exe batch <dir> --output <dir>` | `gomdedit_batch` | `--eol lf\|crlf`, `--no-recursive`, `--extensions`, `--max-items`, `--dry-run`, `--json`, `--report` | Rebuild a folder recursively and run a compatibility check |
| `GoMDEDIT.exe import-pdf <path> --output <dest>` | `gomdedit_import_pdf` | `--no-recursive`, `--max-items`, `--dry-run`, `--json`, `--report` | Convert digital text-based PDFs locally to Markdown (rejects pure scans with `PDF_SCANNED_UNSUPPORTED`; mixed PDFs list `skippedScannedPages`) |

### 3. Agent Skill and Batch Scripts

* **Agent skill**: [`interfaces/skills/gomdedit-operator/SKILL.md`](./skills/gomdedit-operator/SKILL.md)
* **Batch scripts**: [`interfaces/examples/batch_rebuild.ps1`](./examples/batch_rebuild.ps1) | [`interfaces/examples/batch_rebuild.py`](./examples/batch_rebuild.py)
