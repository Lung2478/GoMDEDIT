# GoMDEDIT Official AI Interface Specification (Built-in MCP + Headless CLI)

> **Language / 語言導覽**：[繁體中文規格](#繁體中文規格) | [English Specification](#english-specification)  
> **License**: Licensed under the [Apache License 2.0](../LICENSE) (`NOTICE`: `GoXEDIT Project (Lung2478)`).

---

## 繁體中文規格

### 1. 單一執行檔三模態與安全鐵律

同一支 `GoMDEDIT.exe`（V2.1.0，家族 AI 契約 `contractVersion: "1.5"`）免安裝、不依賴系統 Python、100% 離線運作，提供三種執行模式：
1. **桌面 GUI 模式**：雙擊啟動或傳入檔案／資料夾路徑（`GoMDEDIT.exe notes.md`）。
2. **內建 `stdio` MCP Server 模式（推薦給 AI 客戶端）**：直接執行 `GoMDEDIT.exe mcp`，於行程內（In-Process）以 JSON-RPC 2.0 回應 6 個工具，零冷啟動子行程延遲。
3. **無頭命令列模式（Headless CLI）**：直接傳入頂層子指令（`info` / `audit` / `check` / `fix-encoding` / `normalize` / `batch` 或 `--version` / `--help`），零視窗靜默執行並輸出標準 UTF-8 JSON（含 `durationMs`、`totalCount`、`returnedCount`、`truncated`）。

**內建強制安全防呆（與 GoXEDIT 全家族一致）**：
* **嚴禁覆寫原檔（Non-Overwrite Guardrail）**：`fix-encoding`、`normalize`、`batch` 一律強制要求獨立 `--output` 路徑／目錄；凡與來源檔重疊或位於來源目錄內部，立即阻擋並回傳退出碼 `2`（`code: "NON_OVERWRITE_VIOLATION"`）。
* **防撞檔原子寫入（Atomic Write）**：所有輸出檔與 `--report` JSON 均先寫入含 PID 與隨機碼的唯一 `.gomdedit.tmp` 再透過 `os.replace()` 原子替換，寫入失敗自動清理暫存檔。
* **可重試鎖檔偵測（`FILE_LOCKED`）**：遇 `PermissionError` 明確回傳 `"code": "FILE_LOCKED"` 與 `"retryable": true`。
* **清單上限防護（`max_items`）**：MCP 工具預設 `max_items = 50`（優先保留錯誤與問題項，傳 `0` 為不限制），CLI 預設不限制並可透過 `--max-items N` 或 `--report <path>` 取得完整報告。
* **自動略過暫存與鎖定檔**：掃描目錄時自動略過 `~$*`、`*.tmp`、隱藏點檔案／目錄與 `.git` / `node_modules` / `.venv` / `dist`。

### 2. 退出碼與錯誤碼契約 (Exit & Error Code Contract)

| 退出碼 | `code` / `status` | `retryable` | 語意說明與 AI 建議動作 |
| :---: | :--- | :---: | :--- |
| `0` | `status: "ok"` | `false` | 全部成功完成；讀取 JSON `summary` 向使用者彙報。 |
| `1` | `FILE_LOCKED` | `true` | 檔案遭其他程序鎖定；提醒使用者關閉佔用程式後重試。 |
| `1` | `issues_found` / `partial_error` / `RUNTIME_ERROR` | `false` *(批次鎖檔項為 `true`)* | `check` 檢出語法／連結問題，或部分檔案 I/O 失敗；檢視 `items[]`。 |
| `2` | `NON_OVERWRITE_VIOLATION` / `INVALID_INPUT` / `INVALID_ARGUMENTS` | `false` | 參數錯誤、來源路徑不存在或觸發防覆寫保護；修正參數後重試。 |

### 3. 內建零依賴 MCP Server（`GoMDEDIT.exe mcp`）

無須安裝 Python 或額外腳本，在 Antigravity、Claude Desktop、Cursor 等支援 MCP 的客戶端貼上 [`interfaces/mcp/mcp_config_example.json`](./mcp/mcp_config_example.json) 即可掛載：

```json
{
  "mcpServers": {
    "gomdedit": {
      "command": "C:\\path\\to\\GoMDEDIT.exe",
      "args": ["mcp"]
    }
  }
}
```

若同時使用 GoXEDIT 家族多套離線單檔工具，可在同一份設定檔並掛：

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

| MCP 工具名稱 | 對應 CLI 子指令 | 關鍵參數 | 功能摘要 |
| :--- | :--- | :--- | :--- |
| `gomdedit_info` | `info` | 無 | 查詢版本（`2.1.0`）、`contractVersion`（`1.5`）、Apache-2.0 授權與能力清單 |
| `gomdedit_audit` | `audit` | `input_path`, `recursive?`, `extensions?`, `max_items?` | 唯讀盤點編碼、亂碼、BOM、換行符、大綱與問題統計（預設 `max_items: 50`） |
| `gomdedit_check` | `check` | `input_path`, `recursive?`, `extensions?`, `max_items?` | 唯讀驗證 Markdown 圍欄、相對圖片、JSON、HTML/XML 與編碼（問題項優先保留） |
| `gomdedit_fix_encoding` | `fix-encoding` | `input_path`, `output`, `recursive?`, `extensions?`, `dry_run?`, `max_items?` | 還原雙重編碼亂碼與舊編碼轉乾淨 UTF-8 至獨立 `output` |
| `gomdedit_normalize` | `normalize` | `input_path`, `output`, `eol?`, `recursive?`, `extensions?`, `dry_run?`, `max_items?` | 正規化 `lf`/`crlf` 並去除 BOM 至獨立 `output` |
| `gomdedit_batch` | `batch` | `input_dir`, `output`, `eol?`, `recursive?`, `extensions?`, `dry_run?`, `max_items?` | 一站式遞迴重製整個資料夾至獨立 `output` 目錄並回傳健檢摘要 |

### 4. Headless CLI 六大子指令規格

> **Windows PowerShell 擷取提醒**：因 `GoMDEDIT.exe` 採無黑框視窗子系統封裝，互動式 PowerShell 請搭配 `Start-Process -Wait -PassThru` 或管線 `| Out-Null` 等待結束，並一律加上 `--report <path.json>` 後以 `Get-Content -Encoding UTF8` 讀取。Python `subprocess.run(...)` 則自動同步等待。

```powershell
# 1. info — 查詢版本、授權與支援副檔名
GoMDEDIT.exe info --json --report .\info.json

# 2. audit — 唯讀盤點資料夾或單檔（預設遞迴，可加 --no-recursive 或 --extensions .md,.txt）
GoMDEDIT.exe audit .\legacy_docs --extensions .md,.html,.txt --json --report .\audit.json

# 3. check — 唯讀語法與相對圖片健檢（0 問題回傳 exit code 0，有問題回傳 1）
GoMDEDIT.exe check .\legacy_docs --json --report .\check.json

# 4. fix-encoding — 還原亂碼與舊編碼轉 UTF-8（強制獨立 --output，支援 --dry-run）
GoMDEDIT.exe fix-encoding .\legacy_docs --output .\rebuilt_utf8 --dry-run --json --report .\fix_preview.json
GoMDEDIT.exe fix-encoding .\legacy_docs --output .\rebuilt_utf8 --json --report .\fix_result.json

# 5. normalize — 正規化換行符與去 BOM（強制獨立 --output，支援 --eol lf|crlf 與 --dry-run）
GoMDEDIT.exe normalize .\legacy_docs --output .\rebuilt_lf --eol lf --json --report .\norm_result.json

# 6. batch — 一站式資料夾批次安全重製（修亂碼 + 轉 UTF-8 + 換行正規化 + 去 BOM + 健檢）
GoMDEDIT.exe batch .\legacy_docs --output .\rebuilt_clean --eol lf --json --report .\batch_result.json
```

### 5. GoMDEDIT 相容 Markdown 撰寫規範（供 AI 生成文件）
1. **編碼與換行**：無 BOM `UTF-8`、統一 `LF` 換行。
2. **相對圖片路徑**：集中放於同目錄 `./assets/`，以 `![描述](./assets/image.png)` 引用。
3. **內嵌離線區塊語法**：
   * GitHub Alerts：`> [!NOTE]`、`> [!TIP]`、`> [!IMPORTANT]`、`> [!WARNING]`、`> [!CAUTION]`
   * 離線 Mermaid：```` ```mermaid ```` 圍欄
   * 離線 KaTeX：行內 `$...$`、區塊 `$$...$$`（一般金額 `$` 跳脫為 `\$100` 或放入反引號）
   * 多頁輪播卡：四個反引號 ````` ````carousel ````` 搭配 `<!-- slide -->`
   * 本地行號連結：`[檔名](file:///C:/path/to/file.md#L10)`

---

## English Specification

### 1. Three-Mode Single Executable & Non-Overwrite Guardrail
`GoMDEDIT.exe` (V2.1.0, GoXEDIT AI `contractVersion: "1.5"`) runs completely offline with zero external Python installation:
* **Desktop GUI**: Double-click or pass file/folder paths (`GoMDEDIT.exe notes.md`).
* **Built-in `stdio` MCP Server**: Run `GoMDEDIT.exe mcp` (JSON-RPC 2.0, Protocol `2024-11-05`) — executes all 6 tools in-process with zero subprocess cold-start latency. Scan/batch tools default to `max_items: 50` (problem items prioritized; pass `0` for unlimited). See [`interfaces/mcp/mcp_config_example.json`](./mcp/mcp_config_example.json).
* **Headless CLI**: Top-level subcommands (`info`, `audit`, `check`, `fix-encoding`, `normalize`, `batch`) returning structured UTF-8 JSON with `durationMs`, `totalCount`, `returnedCount`, and `truncated`.

**Mandatory Safety Guardrails**:
* **Strict Non-Overwrite**: `fix-encoding`, `normalize`, and `batch` require a distinct `--output` path/folder strictly outside the source path; violations fail fast with exit code `2` (`NON_OVERWRITE_VIOLATION`).
* **Collision-Safe Atomic Writes**: All output files and `--report` JSON files write via unique `<target>.<pid>.<nonce>.gomdedit.tmp` + `os.replace()` with automatic cleanup on failure.
* **Standard Exit Codes**: `0` = ok; `1` = validation issues (`check`), `FILE_LOCKED` (`retryable: true`), or partial file error; `2` = invalid arguments, missing path, or `NON_OVERWRITE_VIOLATION`.

### 2. CLI & MCP Command Matrix

| CLI Subcommand | Built-in MCP Tool | Key Arguments | Purpose |
| :--- | :--- | :--- | :--- |
| `GoMDEDIT.exe info` | `gomdedit_info` | `--json`, `--report` | Version (`2.1.0`), `contractVersion` (`1.5`), Apache-2.0 license, capabilities |
| `GoMDEDIT.exe audit <path>` | `gomdedit_audit` | `--no-recursive`, `--extensions`, `--max-items`, `--json`, `--report` | Read-only audit of encoding, Mojibake, BOM, EOL, headings, issue counts |
| `GoMDEDIT.exe check <path>` | `gomdedit_check` | `--no-recursive`, `--extensions`, `--max-items`, `--json`, `--report` | Read-only validation of Markdown fences, local images, JSON, HTML/XML, encoding |
| `GoMDEDIT.exe fix-encoding <path> --output <dest>` | `gomdedit_fix_encoding` | `--no-recursive`, `--extensions`, `--max-items`, `--dry-run`, `--json`, `--report` | Restore Mojibake & convert legacy encodings to clean UTF-8 |
| `GoMDEDIT.exe normalize <path> --output <dest>` | `gomdedit_normalize` | `--eol lf\|crlf`, `--no-recursive`, `--extensions`, `--max-items`, `--dry-run`, `--json`, `--report` | Normalize line endings and strip UTF-8 BOM |
| `GoMDEDIT.exe batch <dir> --output <dir>` | `gomdedit_batch` | `--eol lf\|crlf`, `--no-recursive`, `--extensions`, `--max-items`, `--dry-run`, `--json`, `--report` | All-in-one recursive folder rebuild + post-rebuild compatibility check |

### 3. Agent Skill & Batch Examples
* Agent Skill: [`interfaces/skills/gomdedit-operator/SKILL.md`](./skills/gomdedit-operator/SKILL.md)
* Batch Examples: [`interfaces/examples/batch_rebuild.ps1`](./examples/batch_rebuild.ps1) | [`interfaces/examples/batch_rebuild.py`](./examples/batch_rebuild.py)
