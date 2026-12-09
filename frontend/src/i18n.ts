import { Language } from './types';

export const WELCOME_MD_ZH = `# 歡迎使用 GoMDEDIT — 超輕量全能筆記與程式碼編輯器

> [!IMPORTANT]
> **一句話認識 GoMDEDIT**：想像它是一本**「裝在口袋裡的智慧筆記本 + 程式碼小幫手」**。
> 整個軟體只有一個 **極輕量的單一執行檔**，**不用安裝、不用連網路**，隨身碟一拷就能在任何電腦點兩下秒開秒寫！

---

## 一、 30 秒看懂畫面四個角落（介面超簡單導覽）

1. **最上方「工具列」**：
   * **左邊（檔案與儲存）**：開新文件、打開整個資料夾、存檔，或把寫好的筆記一鍵匯出成**離線網頁（HTML）**與 **PDF**。
   * **中間（排版百寶箱）**：不用死背語法！想加粗體、表格、提示框、流程圖、輪播卡或數學公式，點一下按鈕就自動幫你插好；最右邊的 **「魔杖按鈕（\`Shift + Alt + F\`）」** 還能一鍵把雜亂的文字或程式碼排得整整齊齊。
   * **右邊（搜尋與設定）**：找關鍵字與取代（\`Ctrl + F\` / \`Ctrl + H\`）、自動存檔開關、切換**淺色水泥灰 / 深色黑曜主題**、以及切換**中 / EN 語系**。
2. **左邊「側邊欄」（可按左上角按鈕隨時收起來）**：
   * **檔案樹 (Files)**：像翻資料夾一樣看所有檔案，點一下就開，還能按 \`+\` 直接新增檔案。
   * **大綱 (Outline)**：自動把文章裡的大小標題變成「書本目錄」，點一下標題就瞬間飛到那一段。
3. **中間「分頁列與編輯區」**：
   * 像瀏覽器一樣可以同時開好幾份檔案，**滑鼠按住分頁標籤可以直接左右拖曳換順序**，或按 \`Ctrl + Tab\` 快速切換。
4. **最下方「狀態列」**：
   * 左邊隨時切換 **三種編輯模式**、開啟 **專注模式** 與 **打字機模式**；右邊會即時顯示字數統計、**語法檢查小老師** 以及 **亂碼修復選單**。

---

## 二、 隨心所欲的文字處理方式（怎麼寫最順手？）

### 1. 三種編輯視角，一秒切換
* **即時預覽模式 (Live Preview — \`Ctrl + 1\`) — 「點哪裡、改哪裡」**：
  平時畫面就像排版好的精美文章；當你想修改某一段文字、表格或圖表時，**直接用滑鼠點它一下，就會在原位打開語法小窗讓你改**，按 \`Esc\` 或點旁邊空白處，馬上又變回漂亮畫面！（現在就可以點點看這段文字試試！）
* **純原始碼模式 (Source Mode — \`Ctrl + /\`) — 「看清每一行細節」**：
  整頁顯示清楚的行號、縮排對齊線與彩色語法標示，適合一次大改文章或專心寫程式。
* **雙欄並列對照 (Split View — \`Ctrl + \\\\\`) — 「左邊打字、右邊看結果」**：
  畫面一分為二，左邊寫原始碼、右邊即時顯示排版結果。不管你用滑鼠滾動左邊還是右邊，**另一邊都會像影子一樣自動對齊同一個段落跟著跑**！

### 2. 兩大寫作神器與隨手貼圖
* **專注模式 (Focus Mode — 點擊左下角狀態列開啟)**：
  像在書桌上開了一盞聚光燈！**只有你正在打字的那一段保持清晰，其他段落會自動變淡**，幫你杜絕分心、專心把眼前這一段寫好。
* **打字機模式 (Typewriter Mode — 點擊左下角狀態列開啟)**：
  像傳統打字機一樣，**你正在打字的那一行永遠穩穩固定在螢幕正中央**，眼睛不用一直往下盯著螢幕最底下看，寫長文脖子也不會痠。
* **截圖直接貼上 (\`Ctrl + V\`)**：
  用電腦截圖後，直接在編輯區按 \`Ctrl + V\`，軟體會自動在文件旁邊建立 \`./assets/\` 資料夾把圖片存好，並幫你插進文章裡。

---

## 三、 支援 Markdown 與 30+ 種程式語言：標籤補全、語法 Highlight 與自動檢查

把 \`.md\`、\`.html\`、\`.py\`、\`.js\`、\`.ts\`、\`.json\`、\`.yaml\`、\`.css\`、\`.sql\`、\`.rs\`、\`.cpp\`、\`.txt\` 等檔案直接拖進視窗就能編輯，內建四大貼心輔助：

1. **多彩語法 Highlight（自動塗色與智慧認語言）**：
   * 自動把不同程式語言的關鍵字、字串、註解塗上不同顏色，結構一目了然。
   * **忘記加語言標記也沒關係**：當你在 \`.md\` 筆記的原始碼模式裡直接寫程式碼（例如寫了幾行 Python 或 Rust），軟體會**自動認出它是哪種語言、直接幫你塗上彩色高亮**，並在右上角浮出小按鈕，點一下就自動幫你包好對應語言的程式碼外框！
2. **智慧標籤與括號自動補全**：
   * 寫網頁或標記時，輸入 \`<div\` 再按 \`>\`，會**自動幫你補上右邊的 \`</div>\` 並把游標停在正中間**（像 \`<br>\`、\`<img>\` 這種不用結尾的標籤也會聰明跳過）。
   * 輸入左括號 \`(\`、\`[\`、\`{\` 或引號 \`"\` 時自動配好右半邊；按 \`Shift + Alt + F\` 還能一鍵把縮排排整齊。
3. **貼心的語法檢查小老師（抓錯 + 一鍵自動修復）**：
   * 如果少打一個括號、HTML 標籤沒關好、程式碼圍欄忘記收尾或 JSON 少個逗號，左側行號旁會亮起**小紅點**。
   * 點一下右下角狀態列的 **「語法問題」**，不但會用白話文告訴你哪裡錯了、建議怎麼改，還能直接按 **「一鍵自動修復」** 幫你自動補齊！
4. **一鍵拯救中文亂碼**：
   * 打開舊檔案若遇到亂碼，系統會自動幫你逆向還原成正常中文；也能點右下角狀態列的 **「UTF-8」編碼選單**，隨時切換 \`Big5\`、\`GBK\` 等編碼重新載入。

| 支援檔案類別 | 常見副檔名 | 貼心輔助功能一覽 |
| :--- | :--- | :--- |
| **筆記與網頁標記** | \`.md\`, \`.markdown\`, \`.html\`, \`.htm\`, \`.xml\`, \`.svg\`, \`.css\`, \`.scss\` | 輸入 \`<tag>\` 自動補上 \`</tag>\`、檢查跨行標籤有沒有成對關閉、未閉合圍欄一鍵補齊 |
| **常用程式與腳本** | \`.py\`, \`.js\`, \`.jsx\`, \`.ts\`, \`.tsx\`, \`.sql\`, \`.ps1\`, \`.sh\`, \`.bat\` | 自動辨識語言並塗上彩色 Highlight、括號 \`()\` \`[]\` \`{}\` 與引號自動成對補全 |
| **資料與設定檔** | \`.json\`, \`.yaml\`, \`.yml\`, \`.toml\`, \`.ini\`, \`.conf\`, \`.env\`, \`.csv\`, \`.txt\` | \`.json\` 精準指出哪一行少逗號或多逗號、\`.yaml\` 縮排檢查、\`Shift + Alt + F\` 一鍵美化 |
| **系統與編譯語言** | \`.c\`, \`.cpp\`, \`.h\`, \`.cs\`, \`.java\`, \`.go\`, \`.rs\`, \`.rb\`, \`.php\` | 在 \`{|}\` 中間按 \`Enter\` 自動展開三行縮排、選取多行按 \`Tab\` / \`Shift + Tab\` 整批縮排 |

---

## 四、 動手玩玩看：超吸睛的視覺排版展示

### 1. 五種重點提示卡片（Alerts）

> [!NOTE]
> **小筆記 (NOTE)**：想強調背景知識或補充說明時，點上方工具列的「驚嘆號圖示」就能插入這種漂亮卡片。

> [!TIP]
> **實用小撇步 (TIP)**：下方「待辦清單」的方框可以直接用滑鼠點！不用進原始碼就能直接打勾或取消。

> [!WARNING]
> **貼心提醒 (WARNING)**：在數學公式外面如果想打一般的錢字號，寫成 \`\\$100\` 或包在反引號 \`$100\` 裡就不會被當成公式囉。

> [!CAUTION]
> **重要注意 (CAUTION)**：把所有分頁都關掉時，畫面會出現「水泥灰快速啟動面板」；想再看這份指南，隨時點左上角「檔案 -> 開啟歡迎與語法指南」就能叫出來！

---

### 2. 可直接打勾的待辦清單

- [x] 極輕量單一執行檔，免安裝、免連網、隨身帶著走
- [x] 支援即時預覽（\`Ctrl + 1\`）、純原始碼（\`Ctrl + /\`）與雙欄同步對照（\`Ctrl + \\\`）
- [x] 內建專注模式、打字機模式、30+ 程式語言彩色 Highlight 與語法自動修復
- [ ] 點一下這個方框，試試看直接打勾！

---

### 3. 免連網也能畫的 Mermaid 流程圖（右上角可放大檢視）

\`\`\`mermaid
flowchart LR
    A["開始寫筆記或程式碼"] --> B{"選擇你喜歡的視角"}
    B -->|"即時預覽 (Ctrl+1)"| C["點哪裡、改哪裡"]
    B -->|"純原始碼 (Ctrl+/)"| D["彩色語法 + 自動辨識語言"]
    B -->|"雙欄對照 (Ctrl+\\)"| E["左邊打字 + 右邊同步看畫面"]
    C --> F["專注模式 / 打字機模式 / 語法檢查"]
    D --> F
    E --> F
    F --> G["一鍵存檔或匯出 HTML / PDF"]
\`\`\`

---

### 4. 可左右翻頁的輪播卡片（Carousel）與數學公式

\`\`\`\`carousel
### 卡片 1：在筆記裡放多頁程式碼
在 \`\`\`\`carousel\` 區塊裡用 \`<!-- slide -->\` 就能把好幾段內容疊成可左右翻頁的精巧卡片：
\`\`\`typescript
interface GoMDEditFeatures {
  portableExe: '極輕量 Single File';
  modes: ['Live Preview', 'Source Code', 'Split View'];
  writingHelpers: ['Focus Mode', 'Typewriter Mode', 'Auto Syntax Fix'];
}
\`\`\`
<!-- slide -->
### 卡片 2：100% 離線數學公式（KaTeX）
不論是行內公式如質能互換 $E = mc^2$，或是獨立整行的數學公式都能離線清晰顯示：

$$
\\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\left( y_i - f_\\theta(x_i) \\right)^2 + \\lambda \\|\\theta\\|_2^2
$$
<!-- slide -->
### 卡片 3：點一下連結直接跳到指定行號
支援本地檔案行號跳轉語法，例如點擊 \`[README.md](file:///C:/path/to/README.md#L1-L10)\` 就能直接在編輯器裡打開該檔案並跳到指定行數！
\`\`\`\`
`;

export const WELCOME_MD_EN = `# Welcome to GoMDEDIT — Ultra-Light Note & Code Editor

> [!IMPORTANT]
> **GoMDEDIT in Plain English (ELI5)**: Think of it as a **smart notebook and code workshop that fits in your pocket**.
> The entire app is a single **ultra-light \`.exe\` file** — **no installation, no internet required**. Copy it to any PC, double-click, and start writing instantly!

---

## 1. Tour the Screen in 30 Seconds (Simple UI Guide)

1. **Top Toolbar (Navbar)**:
   * **Left (Files & Save)**: Create new files, open a workspace folder, save, or export your notes as a **standalone HTML webpage** or **PDF**.
   * **Center (Formatting Toolbox)**: No need to memorize syntax! Click any icon to insert headings, tables, alert boxes, flowcharts, carousels, or math formulas; click the **Magic Wand (\`Shift + Alt + F\`)** to neatly auto-format messy code or tags in one click.
   * **Right (Find & Settings)**: Find and replace text (\`Ctrl + F\` / \`Ctrl + H\`), toggle Auto-Save, switch between **Light Cement Gray / Dark Obsidian themes**, and switch between **EN / 中**.
2. **Left Sidebar (Toggle anytime via the top-left button)**:
   * **Files**: Browse your folder like File Explorer — click any file to open it, or press \`+\` to create a new file.
   * **Outline**: Automatically turns your document headings into a clickable table of contents so you can jump to any section instantly.
3. **Center Tab Bar & Editor**:
   * Open multiple files at once just like a web browser. **Hold and drag any tab left or right to reorder it**, or press \`Ctrl + Tab\` to switch tabs quickly.
4. **Bottom Status Bar**:
   * On the left, switch between **three editing modes** and toggle **Focus Mode** or **Typewriter Mode**; on the right, check word counts, open the **Syntax Checker & Quick Fix menu**, or fix text encoding issues.

---

## 2. Effortless Ways to Write & Edit Text

### 1. Three Editing Views — Switch Anytime
* **Live Preview Mode (\`Ctrl + 1\`) — "Click Anywhere to Edit"**:
  Looks like a clean, finished article while you read. Whenever you want to edit a paragraph, table, or diagram, **just click it to open an in-place syntax box**, make your change, and press \`Esc\` or click outside to render it immediately! (Try clicking this paragraph right now!)
* **Source Code Mode (\`Ctrl + /\`) — "See Every Line Clearly"**:
  Full-screen raw text with line numbers, indentation guides, and colorful syntax highlighting — great for heavy editing or coding.
* **Split View Mode (\`Ctrl + \\\\\`) — "Type on the Left, See Results on the Right"**:
  Places raw source code and live preview side by side. Whether you scroll the left pane or the right pane, **the other side automatically stays aligned to the exact same section**!

### 2. Two Distraction-Free Writing Helpers & Instant Image Paste
* **Focus Mode (Click on the bottom-left status bar)**:
  Works like a desk spotlight! **Only the paragraph or line you are currently typing stays bright, while surrounding text gently dims** so you can stay focused.
* **Typewriter Mode (Click on the bottom-left status bar)**:
  Just like a classic typewriter, **the line you are typing stays comfortably centered vertically on your screen** so you never have to strain your neck looking at the bottom edge.
* **Paste Screenshots Directly (\`Ctrl + V\`)**:
  Take a screenshot and press \`Ctrl + V\` right inside the editor — GoMDEDIT automatically saves the image into an \`./assets/\` folder next to your file and inserts the link for you.

---

## 3. Markdown & 30+ Programming Languages: Tag Completion, Highlighting & Syntax Check

Drag and drop \`.md\`, \`.html\`, \`.py\`, \`.js\`, \`.ts\`, \`.json\`, \`.yaml\`, \`.css\`, \`.sql\`, \`.rs\`, \`.cpp\`, \`.txt\`, and 30+ file types right into the window with four smart assistants built in:

1. **Multi-Color Syntax Highlighting & Auto Language Detection**:
   * Automatically colors keywords, strings, and comments across 30+ languages so your code is easy to read.
   * **Forgot the code fence? No problem**: If you type raw code (like Python or Rust) inside a \`.md\` note in Source Mode, GoMDEDIT **automatically detects the language, highlights it in color**, and shows a floating pill in the top-right corner so you can wrap it in a labeled code block with a single click!
2. **Smart Tag & Bracket Auto-Completion**:
   * Type \`<div\` and press \`>\` to **automatically insert the closing \`</div>\` tag with your cursor placed right in the middle** (self-closing void tags like \`<br>\` and \`<img>\` are smartly skipped).
   * Typing \`(\`, \`[\`, \`{\`, or \`"\` automatically pairs the closing character; press \`Shift + Alt + F\` to format indentation cleanly.
3. **Friendly Syntax Checker (Plain-English Tips + One-Click Quick Fix)**:
   * If a bracket is unclosed, an HTML tag is mismatched, a code fence is left open, or a JSON comma is missing, a **red dot** appears next to the line number.
   * Click **Syntax Issue(s)** on the bottom-right status bar to see what went wrong in plain language and click **One-Click Quick Fix** to repair it automatically!
4. **One-Click Garbled Text (Mojibake) Rescue**:
   * Automatically repairs double-encoded UTF-8 garbled text when opening legacy files, or click the **UTF-8 encoding badge** in the bottom-right status bar to reload a file in \`Big5\`, \`GBK\`, \`UTF-16\`, or \`Windows-1252\`.

| File Category | Supported Extensions | Smart Assistant Highlights |
| :--- | :--- | :--- |
| **Notes & Web Markup** | \`.md\`, \`.markdown\`, \`.html\`, \`.htm\`, \`.xml\`, \`.svg\`, \`.css\`, \`.scss\` | Auto-closes \`<tag>\` -> \`</tag>\`, verifies multi-line tag nesting, one-click fix for unclosed fences |
| **Scripts & Frontend** | \`.py\`, \`.js\`, \`.jsx\`, \`.ts\`, \`.tsx\`, \`.sql\`, \`.ps1\`, \`.sh\`, \`.bat\` | Auto language detection & colorful highlighting, auto-paired \`()\` \`[]\` \`{}\` & quotes |
| **Data & Configs** | \`.json\`, \`.yaml\`, \`.yml\`, \`.toml\`, \`.ini\`, \`.conf\`, \`.env\`, \`.csv\`, \`.txt\` | Exact \`.json\` error line pinpointing, \`.yaml\` tab-indent check, \`Shift + Alt + F\` pretty formatting |
| **Systems & Compiled** | \`.c\`, \`.cpp\`, \`.h\`, \`.cs\`, \`.java\`, \`.go\`, \`.rs\`, \`.rb\`, \`.php\` | Press \`Enter\` inside \`{|}\` for 3-line indented expansion, multi-line \`Tab\` / \`Shift + Tab\` indenting |

---

## 4. Try It Yourself: Interactive Visual Showcase

### 1. Five Callout Alert Boxes

> [!NOTE]
> **Quick Note (NOTE)**: Click the exclamation icon in the top toolbar anytime to insert a callout box like this for background notes.

> [!TIP]
> **Handy Tip (TIP)**: You can click the checkboxes in the task list below directly with your mouse — no need to switch to source code!

> [!WARNING]
> **Heads Up (WARNING)**: To write a normal dollar sign outside math formulas, type \`\\$100\` or wrap it in backticks \`$100\`.

> [!CAUTION]
> **Good to Know (CAUTION)**: If you close all tabs, a clean Quick Launch panel appears; you can reopen this guide anytime via **File -> Open Welcome & Syntax Guide**!

---

### 2. Interactive Checklists

- [x] Ultra-light single executable — zero installation, 100% offline portable
- [x] Instant switching between Live Preview (\`Ctrl + 1\`), Source Mode (\`Ctrl + /\`), and Split View (\`Ctrl + \\\`)
- [x] Built-in Focus Mode, Typewriter Mode, 30+ language highlighting & one-click syntax fix
- [ ] Click this checkbox right now to test live toggling!

---

### 3. Offline Mermaid Flowcharts (Click top-right button to zoom)

\`\`\`mermaid
flowchart LR
    A["Write Notes or Code"] --> B{"Pick Your Favorite View"}
    B -->|"Live Preview (Ctrl+1)"| C["Click Any Block to Edit"]
    B -->|"Source Mode (Ctrl+/)"| D["Color Highlight + Auto Detect"]
    B -->|"Split View (Ctrl+\\)"| E["Side-by-Side Sync Scroll"]
    C --> F["Focus Mode / Typewriter / Syntax Fix"]
    D --> F
    E --> F
    F --> G["Save or Export HTML / PDF"]
\`\`\`

---

### 4. Interactive Carousel Cards & Offline Math Formulas

\`\`\`\`carousel
### Slide 1: Multi-Card Code Showcases
Separate slides inside a \`\`\`\`carousel\` block using \`<!-- slide -->\` to organize code snippets, tables, or notes neatly:
\`\`\`typescript
interface GoMDEditFeatures {
  portableExe: 'Ultra-Light Single File';
  modes: ['Live Preview', 'Source Code', 'Split View'];
  writingHelpers: ['Focus Mode', 'Typewriter Mode', 'Auto Syntax Fix'];
}
\`\`\`
<!-- slide -->
### Slide 2: 100% Offline Math Formulas (KaTeX)
Render inline math like $E = mc^2$ or full display equations completely offline:

$$
\\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\left( y_i - f_\\theta(x_i) \\right)^2 + \\lambda \\|\\theta\\|_2^2
$$
<!-- slide -->
### Slide 3: Instant Local File & Line Jump
Click local file links like \`[README.md](file:///C:/path/to/README.md#L1-L10)\` to open the target file directly in GoMDEDIT and jump to the exact line!
\`\`\`\`
`;

export const I18N: Record<Language, Record<string, string>> = {
  zh: {
    appSub: '超輕量全能筆記與程式碼編輯器',
    fileMenu: '檔案',
    newFile: '新增文件',
    openFile: '開啟檔案...',
    openFolder: '開啟資料夾...',
    switchFolder: '切換工作區資料夾',
    save: '儲存',
    saveAs: '另存新檔...',
    exportHtml: '匯出離線 HTML...',
    exportPdf: '列印 / 匯出 PDF...',
    noRecentFiles: '尚無最近開啟紀錄',
    autoSave: '自動儲存',
    modeLive: '即時預覽 (Typora)',
    modeSource: '原始碼模式',
    modeSplit: '雙欄對照',
    focusMode: '專注模式',
    typewriterMode: '打字機模式',
    searchPlaceholder: '搜尋關鍵字 (Enter 下一個)...',
    replacePlaceholder: '取代為...',
    replaceBtn: '取代',
    replaceAllBtn: '全部取代',
    sidebarFiles: '檔案樹 (Files)',
    sidebarOutline: '大綱 (Outline)',
    filterFiles: '過濾檔案名稱...',
    noFolderOpen: '尚未開啟工作區資料夾',
    openFolderBtn: '選擇本地資料夾',
    recentFilesTitle: '最近開啟的檔案',
    noOutline: '目前文件無標題大綱 (H1 ~ H6)',
    createFileInFolder: '在資料夾新增檔案',
    refreshFolder: '重新整理目錄',
    words: '詞數',
    chars: '字元',
    lines: '行數',
    ln: '行',
    col: '欄',
    plainTextBadge: '純文字模式',
    markdownBadge: 'Markdown',
    savedToast: '已儲存檔案',
    imagePastedToast: '已將剪貼簿圖片存入 ./assets/',
    exportedHtmlToast: '已匯出離線 HTML 檔案',
    unsavedConfirm: '此頁籤尚有未儲存的變更，確定要關閉嗎？',
    insertHeading: '插入標題',
    insertBold: '粗體 (Ctrl+B)',
    insertItalic: '斜體 (Ctrl+I)',
    insertTable: '插入表格',
    insertAlert: '插入 Antigravity 告警框 [!NOTE]',
    insertMermaid: '插入 Mermaid 流程圖',
    insertCarousel: '插入 Antigravity Carousel 輪播',
    insertMath: '插入 KaTeX 數學公式',
    insertCode: '插入程式碼區塊',
    clickToEditHint: '點擊區塊展開 Markdown 語法 · 按 Esc 完成編輯',
    editingBlockHint: '正在編輯區塊原始碼 (Esc 或點擊外部即時渲染 · Ctrl+V 貼圖)',
    doneEditing: '完成渲染 (Esc)',
    copyCode: '複製',
    copiedCode: '已複製!',
    zoomDiagram: '放大檢視圖表',
    closeModal: '關閉',
    openWelcomeGuide: '開啟歡迎與語法指南',
    emptyStateTitle: '沒有開啟的文件',
    emptyStateSub: '請選擇下方快速操作，或直接將檔案拖曳至此視窗開始編輯',
    formatCode: '自動排版與縮排格式化 (Shift+Alt+F)',
    formattedToast: '已完成語法與縮排格式化',
    formatNoChangeToast: '目前程式碼與標籤排版已對齊',
    syntaxOk: '語法正常',
    syntaxIssues: '個語法問題',
    syntaxJumpHint: '點擊檢視語法問題與修改建議並跳轉定位',
    syntaxMenuTitle: '語法診斷與修改建議',
    syntaxSuggestionPrefix: '建議修改：',
    syntaxJumpBtn: '跳轉定位',
    syntaxQuickFixAppliedToast: '已套用建議修改',
    mojibakeFixedToast: '已自動修復 UTF-8 雙重編碼亂碼（確認無誤後可按 Ctrl+S 存檔）',
    mojibakeNoChangeToast: '未偵測到 UTF-8 雙重編碼特徵，可嘗試以 Big5 或其他編碼重新載入',
    reloadedEncodingToast: '已使用指定編碼重新載入',
    encodingMenuHint: '點擊修復亂碼或切換檔案讀取編碼',
    encodingMenuTitle: '編碼與亂碼修復',
    fixMojibakeAction: '修復 UTF-8 雙重編碼亂碼',
    reopenWithEncodingTitle: '以指定編碼重新載入檔案',
    encUtf8: 'UTF-8 (標準萬國碼)',
    encBig5: 'Big5 / CP950 (繁體中文)',
    encGbk: 'GBK / GB18030 (簡體中文)',
    encUtf16: 'UTF-16 (LE / BE)',
    encCp1252: 'Windows-1252 (西歐語系)',
    detectedLangPrefix: '偵測到',
    wrapFenceAction: '點擊包裹',
    tagFenceAction: '點擊補上',
    appliedCodeFenceToast: '已產生程式碼語言標記',
    printModalTitle: '列印與浮水印設定 (Print & Watermark)',
    wmEnableLabel: '啟用列印浮水印',
    wmEnableHint: '開啟後將於列印 / 匯出 PDF 的每一頁自動疊加浮水印（下次啟動軟體時預設關閉）',
    wmModeLabel: '浮水印類型',
    wmModeText: '文字浮水印',
    wmModeImage: '圖片 / Logo 浮水印',
    wmTextLabel: '浮水印文字內容',
    wmTextPlaceholder: '輸入自訂浮水印文字...',
    wmPresetsLabel: '快速範本：',
    wmPresetConfidential: '機密文件 CONFIDENTIAL',
    wmPresetDraft: '草稿 DRAFT',
    wmPresetDoNotCopy: '禁止翻印 DO NOT COPY',
    wmPresetInternal: '內部專用 INTERNAL',
    wmIncludeDate: '附加當前日期 (YYYY-MM-DD)',
    wmIncludeFilename: '附加目前檔案名稱',
    wmImageLabel: '選擇本地圖片 / Logo',
    wmSelectImageBtn: '選擇圖片檔案 (.png / .svg / .jpg)',
    wmClearImageBtn: '清除圖片',
    wmNoImageSelected: '尚未選擇圖片（支援 PNG、SVG、JPG、WEBP 透明背景圖檔）',
    wmLayoutLabel: '版面排列方式',
    wmLayoutTiled: '滿版交錯平鋪 (Tiled Grid)',
    wmLayoutCenter: '單一頁面置中 (Single Centered)',
    wmDensityLabel: '平鋪疏密間距',
    wmDensityCompact: '緊密',
    wmDensityNormal: '標準',
    wmDensitySpacious: '寬鬆',
    wmOpacityLabel: '透明度 (Opacity)',
    wmScaleLabel: '尺寸大小 (Scale)',
    wmRotateLabel: '旋轉角度 (Rotation)',
    wmColorLabel: '文字顏色 (Color)',
    wmColorCement: '水泥灰 (#52525b)',
    wmColorSilver: '淺銀灰 (#9ca3af)',
    wmColorRed: '警示紅 (#dc2626)',
    wmColorBlue: '深海藍 (#2563eb)',
    wmPreviewTitle: '即時迷你 A4 預覽 (Live A4 Preview)',
    wmPreviewDisabledBadge: '未啟用浮水印（純淨列印）',
    wmCancelBtn: '取消 (Esc)',
    wmConfirmPrintBtn: '下一步：系統列印 (Enter)',
  },
  en: {
    appSub: 'Ultra-Light Note & Code Editor',
    fileMenu: 'File',
    newFile: 'New File',
    openFile: 'Open File...',
    openFolder: 'Open Folder...',
    switchFolder: 'Switch Workspace Folder',
    save: 'Save',
    saveAs: 'Save As...',
    exportHtml: 'Export Offline HTML...',
    exportPdf: 'Print / Export PDF...',
    noRecentFiles: 'No recent files',
    autoSave: 'Auto-Save',
    modeLive: 'Live Preview',
    modeSource: 'Source Mode',
    modeSplit: 'Split View',
    focusMode: 'Focus Mode',
    typewriterMode: 'Typewriter',
    searchPlaceholder: 'Find in document (Enter)...',
    replacePlaceholder: 'Replace with...',
    replaceBtn: 'Replace',
    replaceAllBtn: 'Replace All',
    sidebarFiles: 'Files',
    sidebarOutline: 'Outline',
    filterFiles: 'Filter files...',
    noFolderOpen: 'No workspace folder opened',
    openFolderBtn: 'Open Folder',
    recentFilesTitle: 'Recent Files',
    noOutline: 'No headings (H1 ~ H6) in document',
    createFileInFolder: 'New File in Folder',
    refreshFolder: 'Refresh Tree',
    words: 'Words',
    chars: 'Chars',
    lines: 'Lines',
    ln: 'Ln',
    col: 'Col',
    plainTextBadge: 'Plain Text',
    markdownBadge: 'Markdown',
    savedToast: 'File saved',
    imagePastedToast: 'Saved clipboard image to ./assets/',
    exportedHtmlToast: 'Exported standalone offline HTML',
    unsavedConfirm: 'This tab has unsaved changes. Close anyway?',
    insertHeading: 'Heading',
    insertBold: 'Bold (Ctrl+B)',
    insertItalic: 'Italic (Ctrl+I)',
    insertTable: 'Insert Table',
    insertAlert: 'Insert Antigravity Alert [!NOTE]',
    insertMermaid: 'Insert Mermaid Diagram',
    insertCarousel: 'Insert Antigravity Carousel',
    insertMath: 'Insert KaTeX Math Block',
    insertCode: 'Insert Code Block',
    clickToEditHint: 'Click block to edit Markdown syntax · Esc to render',
    editingBlockHint: 'Editing block syntax (Esc or click outside to render · Ctrl+V paste image)',
    doneEditing: 'Render (Esc)',
    copyCode: 'Copy',
    copiedCode: 'Copied!',
    zoomDiagram: 'Zoom Diagram',
    closeModal: 'Close',
    openWelcomeGuide: 'Open Welcome & Syntax Guide',
    emptyStateTitle: 'No Open Documents',
    emptyStateSub: 'Choose a quick action below, or drag and drop files into this window to start editing',
    formatCode: 'Format Code & Indentation (Shift+Alt+F)',
    formattedToast: 'Formatted syntax & indentation',
    formatNoChangeToast: 'Code and tag indentation already aligned',
    syntaxOk: 'Syntax OK',
    syntaxIssues: 'Syntax Issue(s)',
    syntaxJumpHint: 'Click to view syntax diagnostics, suggestions & jump to line',
    syntaxMenuTitle: 'Syntax Diagnostics & Suggestions',
    syntaxSuggestionPrefix: 'Suggestion: ',
    syntaxJumpBtn: 'Jump to Line',
    syntaxQuickFixAppliedToast: 'Applied suggested syntax fix',
    mojibakeFixedToast: 'Restored double-encoded UTF-8 mojibake (Press Ctrl+S to save)',
    mojibakeNoChangeToast: 'No UTF-8 double-encoding found; try reopening with Big5 or another encoding',
    reloadedEncodingToast: 'Reloaded file with encoding',
    encodingMenuHint: 'Click to fix mojibake or switch file encoding',
    encodingMenuTitle: 'Encoding & Mojibake Fix',
    fixMojibakeAction: 'Fix UTF-8 Double-Encoded Mojibake',
    reopenWithEncodingTitle: 'Reopen File with Encoding',
    encUtf8: 'UTF-8 (Unicode)',
    encBig5: 'Big5 / CP950 (Traditional Chinese)',
    encGbk: 'GBK / GB18030 (Simplified Chinese)',
    encUtf16: 'UTF-16 (LE / BE)',
    encCp1252: 'Windows-1252 (Western Latin)',
    detectedLangPrefix: 'Detected',
    wrapFenceAction: 'Click to wrap',
    tagFenceAction: 'Click to tag',
    appliedCodeFenceToast: 'Applied code language fence',
    printModalTitle: 'Print & Watermark Settings',
    wmEnableLabel: 'Enable Print Watermark',
    wmEnableHint: 'Overlays a watermark on every printed / PDF page (defaults to OFF on next app launch)',
    wmModeLabel: 'Watermark Type',
    wmModeText: 'Text Watermark',
    wmModeImage: 'Image / Logo Watermark',
    wmTextLabel: 'Watermark Text',
    wmTextPlaceholder: 'Enter custom watermark text...',
    wmPresetsLabel: 'Presets:',
    wmPresetConfidential: 'CONFIDENTIAL',
    wmPresetDraft: 'DRAFT',
    wmPresetDoNotCopy: 'DO NOT COPY',
    wmPresetInternal: 'INTERNAL USE ONLY',
    wmIncludeDate: 'Append Current Date (YYYY-MM-DD)',
    wmIncludeFilename: 'Append Document Filename',
    wmImageLabel: 'Select Local Image / Logo',
    wmSelectImageBtn: 'Choose Image (.png / .svg / .jpg)',
    wmClearImageBtn: 'Clear Image',
    wmNoImageSelected: 'No image selected (supports PNG, SVG, JPG, WEBP)',
    wmLayoutLabel: 'Page Layout',
    wmLayoutTiled: 'Tiled Grid (Full Page)',
    wmLayoutCenter: 'Single Centered',
    wmDensityLabel: 'Tile Spacing',
    wmDensityCompact: 'Compact',
    wmDensityNormal: 'Normal',
    wmDensitySpacious: 'Spacious',
    wmOpacityLabel: 'Opacity',
    wmScaleLabel: 'Size / Scale',
    wmRotateLabel: 'Rotation Angle',
    wmColorLabel: 'Text Color',
    wmColorCement: 'Cement Gray (#52525b)',
    wmColorSilver: 'Light Silver (#9ca3af)',
    wmColorRed: 'Alert Red (#dc2626)',
    wmColorBlue: 'Deep Blue (#2563eb)',
    wmPreviewTitle: 'Live Mini A4 Preview',
    wmPreviewDisabledBadge: 'Watermark Disabled (Clean Print)',
    wmCancelBtn: 'Cancel (Esc)',
    wmConfirmPrintBtn: 'Next: System Print (Enter)',
  },
};
