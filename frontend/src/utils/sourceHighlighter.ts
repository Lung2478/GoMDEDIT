import hljs from 'highlight.js';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const EXT_TO_HLJS_LANG: Record<string, string> = {
  json: 'json',
  py: 'python',
  python: 'python',
  js: 'javascript',
  jsx: 'javascript',
  javascript: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  typescript: 'typescript',
  css: 'css',
  scss: 'scss',
  html: 'xml',
  htm: 'xml',
  xml: 'xml',
  svg: 'xml',
  sql: 'sql',
  yaml: 'yaml',
  yml: 'yaml',
  sh: 'bash',
  bash: 'bash',
  shell: 'bash',
  ps1: 'powershell',
  powershell: 'powershell',
  bat: 'dos',
  cmd: 'dos',
  ini: 'ini',
  toml: 'ini',
  conf: 'ini',
  cfg: 'ini',
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  h: 'c',
  hpp: 'cpp',
  java: 'java',
  go: 'go',
  golang: 'go',
  rs: 'rust',
  rust: 'rust',
  rb: 'ruby',
  ruby: 'ruby',
  php: 'php',
  cs: 'csharp',
  csharp: 'csharp',
};

export interface DetectedCodeSuggestion {
  langId: string;
  displayName: string;
  mode: 'wrap-unfenced' | 'tag-fence';
  startLine: number; // 1-indexed inclusive
  endLine: number;   // 1-indexed inclusive
  fenceLine?: number; // 1-indexed opening fence line when mode === 'tag-fence'
}

const LANG_DISPLAY_NAMES: Record<string, string> = {
  rust: 'Rust',
  python: 'Python',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  sql: 'SQL',
  json: 'JSON',
  html: 'HTML',
  xml: 'XML',
  css: 'CSS',
  go: 'Go',
  cpp: 'C++',
  c: 'C',
  csharp: 'C#',
  java: 'Java',
  powershell: 'PowerShell',
  bash: 'Bash',
  php: 'PHP',
  ruby: 'Ruby',
  yaml: 'YAML',
  toml: 'TOML',
};

interface LangRule {
  langId: string;
  patterns: Array<{ regex: RegExp; weight: number }>;
}

const CODE_SIGNATURE_RULES: LangRule[] = [
  {
    langId: 'rust',
    patterns: [
      { regex: /\bfn\s+[a-zA-Z_]\w*\s*\(/m, weight: 5 },
      { regex: /\b(?:println|eprintln|format|vec|panic|assert_eq|assert)!\s*[([]/m, weight: 6 },
      { regex: /\blet\s+mut\s+[a-zA-Z_]/m, weight: 6 },
      { regex: /\b(?:pub\s+)?(?:struct|enum|trait|impl|mod)\s+[A-Za-z_]/m, weight: 5 },
      { regex: /#\[(?:derive|cfg|allow|test)\b/m, weight: 6 },
      { regex: /\buse\s+(?:std|crate|super)::/m, weight: 6 },
      { regex: /\bmatch\s+[^{\n]+\{/m, weight: 4 },
    ],
  },
  {
    langId: 'python',
    patterns: [
      { regex: /^\s*(?:async\s+)?def\s+[a-zA-Z_]\w*\s*\([^)]*\)\s*(?:->\s*[^:]+)?:/m, weight: 6 },
      { regex: /^\s*from\s+[a-zA-Z_][\w.]*\s+import\s+/m, weight: 6 },
      { regex: /\bif\s+__name__\s*==\s*['"]__main__['"]\s*:/m, weight: 8 },
      { regex: /^\s*elif\s+.+:/m, weight: 5 },
      { regex: /^\s*except(?:\s+[A-Za-z_][\w.]*)?\s*(?:as\s+\w+)?\s*:/m, weight: 5 },
      { regex: /\bself\.[a-zA-Z_]\w*/m, weight: 4 },
      { regex: /^\s*class\s+[A-Z]\w*(?:\([^)]*\))?\s*:/m, weight: 5 },
      { regex: /^\s*import\s+[a-zA-Z_][\w.]*/m, weight: 3 },
      { regex: /^\s*print\s*\(/m, weight: 2 },
    ],
  },
  {
    langId: 'sql',
    patterns: [
      { regex: /\bSELECT\b[\s\S]+?\bFROM\b/i, weight: 6 },
      { regex: /\bINSERT\s+INTO\s+[a-zA-Z0-9_`."[\]]+/i, weight: 6 },
      {
        regex: /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMP(?:ORARY)?\s+)?(?:TABLE|VIEW|INDEX|DATABASE|FUNCTION|PROCEDURE)\b/i,
        weight: 6,
      },
      { regex: /\b(?:LEFT|RIGHT|INNER|FULL|CROSS)\s+(?:OUTER\s+)?JOIN\b/i, weight: 5 },
      { regex: /\b(?:GROUP\s+BY|ORDER\s+BY|HAVING|WHERE)\b/i, weight: 3 },
      { regex: /\bUPDATE\s+[a-zA-Z0-9_`."[\]]+\s+SET\b/i, weight: 6 },
    ],
  },
  {
    langId: 'go',
    patterns: [
      { regex: /^\s*package\s+[a-zA-Z_]\w*\s*$/m, weight: 6 },
      { regex: /\bfunc\s+(?:\([^)]+\)\s*)?[a-zA-Z_]\w*\s*\(/m, weight: 6 },
      { regex: /\bfmt\.(?:Print|Println|Printf|Sprintf|Errorf)\s*\(/m, weight: 6 },
      { regex: /\b[a-zA-Z_]\w*\s*:=\s*[^=\n]/m, weight: 4 },
    ],
  },
  {
    langId: 'cpp',
    patterns: [
      {
        regex: /^\s*#include\s*<(?:iostream|vector|string|map|set|algorithm|memory|cmath|cstdio)>/m,
        weight: 7,
      },
      { regex: /\bstd::(?:cout|cin|endl|string|vector|map|unique_ptr|shared_ptr)\b/m, weight: 7 },
      { regex: /\busing\s+namespace\s+std\s*;/m, weight: 7 },
      { regex: /\btemplate\s*<\s*(?:typename|class)\s+/m, weight: 6 },
    ],
  },
  {
    langId: 'c',
    patterns: [
      { regex: /^\s*#include\s*<(?:stdio|stdlib|string|stdint|stdbool|unistd|math)\.h>/m, weight: 7 },
      { regex: /\b(?:printf|scanf|malloc|free|sizeof)\s*\(/m, weight: 4 },
      { regex: /\bint\s+main\s*\(\s*(?:void|int\s+argc)?/m, weight: 5 },
    ],
  },
  {
    langId: 'csharp',
    patterns: [
      { regex: /^\s*using\s+System(?:\.[A-Za-z0-9_.]+)?\s*;/m, weight: 7 },
      { regex: /\bConsole\.Write(?:Line)?\s*\(/m, weight: 7 },
      { regex: /\bnamespace\s+[A-Za-z_][\w.]*\s*\{?/m, weight: 5 },
      { regex: /\bpublic\s+(?:static\s+)?(?:async\s+)?(?:void|Task|int|string)\s+[A-Z]\w*\s*\(/m, weight: 5 },
    ],
  },
  {
    langId: 'java',
    patterns: [
      { regex: /\bSystem\.out\.print(?:ln|f)?\s*\(/m, weight: 7 },
      { regex: /\bpublic\s+static\s+void\s+main\s*\(\s*String\s*(?:\[\]|\.\.\.)/m, weight: 8 },
      { regex: /^\s*package\s+[a-z_][\w.]+;\s*$/m, weight: 6 },
      { regex: /^\s*import\s+java\.[a-zA-Z0-9_.*]+;/m, weight: 7 },
    ],
  },
  {
    langId: 'typescript',
    patterns: [
      { regex: /\b(?:export\s+)?interface\s+[A-Z]\w*\s*(?:<[^>]+>)?\s*\{/m, weight: 7 },
      { regex: /\b(?:export\s+)?type\s+[A-Z]\w*\s*(?:<[^>]+>)?\s*=/m, weight: 6 },
      {
        regex: /\b(?:const|let|function)\s+[a-zA-Z_$][\w$]*\s*:\s*(?:string|number|boolean|any|unknown|void|Record<|Array<|Promise<|React\.)/m,
        weight: 6,
      },
      { regex: /\)\s*:\s*(?:string|number|boolean|void|Promise<[^>]+>)\s*(?:=>|\{)/m, weight: 6 },
    ],
  },
  {
    langId: 'javascript',
    patterns: [
      { regex: /\bconsole\.(?:log|error|warn|info|table)\s*\(/m, weight: 5 },
      { regex: /\b(?:const|let|var)\s+[a-zA-Z_$][\w$]*\s*=\s*/m, weight: 4 },
      { regex: /\bfunction\s+[a-zA-Z_$][\w$]*\s*\([^)]*\)\s*\{/m, weight: 5 },
      { regex: /\b(?:document|window)\.(?:getElementById|querySelector|addEventListener)\s*\(/m, weight: 6 },
      { regex: /\b(?:export\s+default|module\.exports\s*=|require\s*\(['"])/m, weight: 5 },
    ],
  },
  {
    langId: 'html',
    patterns: [
      { regex: /<!DOCTYPE\s+html>/i, weight: 8 },
      {
        regex: /<(?:html|head|body|div|section|article|header|footer|nav|main|script|style|form|table|ul|ol|button)\b[^>]*>/i,
        weight: 4,
      },
      {
        regex: /<\/(?:html|head|body|div|section|article|header|footer|nav|main|script|style|form|table|ul|ol|button)>/i,
        weight: 3,
      },
    ],
  },
  {
    langId: 'css',
    patterns: [
      { regex: /(?:^|\n)\s*[.#@a-zA-Z][^{\n]{0,80}\{\s*\n\s*[a-z-]+\s*:\s*[^;\n]+;/m, weight: 6 },
      { regex: /@(?:media|keyframes|import|supports)\b/m, weight: 5 },
    ],
  },
  {
    langId: 'powershell',
    patterns: [
      {
        regex: /\b(?:Get|Set|New|Remove|Invoke|Write|Start|Stop|Test|Out|Select|Where|ForEach)-[A-Z][a-zA-Z0-9]+\b/,
        weight: 7,
      },
      {
        regex: /\$(?:PSVersionTable|ErrorActionPreference|PSScriptRoot|env:\w+|true|false|null)\b/i,
        weight: 5,
      },
    ],
  },
  {
    langId: 'bash',
    patterns: [
      { regex: /^#!\s*\/(?:usr\/)?bin\/(?:env\s+)?(?:ba|z|da)?sh\b/m, weight: 8 },
      { regex: /\bif\s+\[\[?\s+.+\s+\]\]?\s*;\s*then\b/m, weight: 6 },
      { regex: /^\s*(?:export\s+[A-Z_][A-Z0-9_]*=|sudo\s+|apt-get\s+|chmod\s+|curl\s+-)/m, weight: 5 },
    ],
  },
  {
    langId: 'php',
    patterns: [
      { regex: /<\?php\b/i, weight: 8 },
      { regex: /\$[a-zA-Z_]\w*\s*=\s*[^;\n]+;/m, weight: 4 },
      { regex: /\becho\s+['"$]/m, weight: 3 },
    ],
  },
  {
    langId: 'ruby',
    patterns: [
      { regex: /^\s*def\s+[a-z_]\w*(?:\([^)]*\))?\s*\n[\s\S]+?\n\s*end\b/m, weight: 6 },
      { regex: /\b(?:puts|require_relative|attr_accessor)\b/m, weight: 5 },
    ],
  },
  {
    langId: 'toml',
    patterns: [
      { regex: /^\s*\[[a-zA-Z0-9_.-]+\]\s*$/m, weight: 3 },
      { regex: /^\s*[a-zA-Z0-9_.-]+\s*=\s*(?:['"\d\[{]|true|false)/m, weight: 3 },
    ],
  },
];

/**
 * Lightweight, 0-KB-overhead programming language detector combining
 * high-precision syntax signature rules with JSON/YAML structural checks.
 */
export function detectCodeLanguage(
  snippet: string
): { langId: string; displayName: string } | null {
  const trimmed = (snippet || '').trim();
  if (!trimmed || trimmed.length < 8) return null;

  // 1. Check JSON structure first
  if (
    ((trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))) &&
    /"[^"\n]+"\s*:/.test(trimmed)
  ) {
    try {
      JSON.parse(trimmed);
      return { langId: 'json', displayName: 'JSON' };
    } catch {
      if (/^\s*\{\s*\n\s*"[^"\n]+"\s*:/m.test(trimmed)) {
        return { langId: 'json', displayName: 'JSON' };
      }
    }
  }

  // 2. Score signature rules across languages
  let bestLang = '';
  let bestScore = 0;

  for (const rule of CODE_SIGNATURE_RULES) {
    let score = 0;
    for (const p of rule.patterns) {
      if (p.regex.test(trimmed)) {
        score += p.weight;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestLang = rule.langId;
    }
  }

  if (bestScore >= 5 && bestLang) {
    return {
      langId: bestLang,
      displayName: LANG_DISPLAY_NAMES[bestLang] || bestLang.toUpperCase(),
    };
  }

  // 3. Check multi-line YAML structure if no other language matched
  const nonEmptyLines = trimmed
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith('#'));
  if (
    nonEmptyLines.length >= 3 &&
    !trimmed.includes('{') &&
    !trimmed.includes(';') &&
    nonEmptyLines.every((l) => /^\s*(?:-\s+)?[a-zA-Z0-9_.-]+:\s*(?:.+)?$/.test(l))
  ) {
    return { langId: 'yaml', displayName: 'YAML' };
  }

  return null;
}

function isMarkdownStructuralLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^#{1,6}\s+/.test(trimmed)) return true;
  if (/^>/.test(trimmed)) return true;
  if (/^(?:[-*+]|\d+\.)\s+/.test(trimmed)) return true;
  if (/^\|.*\|$/.test(trimmed)) return true;
  if (/^(?:---|\*\*\*|___)\s*$/.test(trimmed)) return true;
  if (/^\$\$/.test(trimmed)) return true;
  if (/^<!--/.test(trimmed)) return true;
  return false;
}

/**
 * Analyzes a Markdown document to find either:
 * 1. An unlabeled fenced code block (``` without language) whose language can be auto-detected, OR
 * 2. An unfenced code block (such as typing `fn main() { ... }` directly into `Untitled-1.md`).
 */
export function analyzeDocumentCodeLanguage(
  content: string,
  fileName: string,
  activeCursorLine?: number
): DetectedCodeSuggestion | null {
  const lowerName = (fileName || '').toLowerCase();
  const ext = lowerName.startsWith('.env')
    ? 'env'
    : (lowerName.split('.').pop() || '').toLowerCase();
  const isMarkdown = !ext || ['md', 'markdown', 'mdx'].includes(ext);
  if (!isMarkdown) return null;

  const normalized = content.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const suggestions: DetectedCodeSuggestion[] = [];

  let inFence = false;
  let fenceMarker = '';
  let fenceLang = '';
  let fenceOpenLine = 1;
  let fenceLines: string[] = [];

  let inMathBlock = false;
  let inHtmlComment = false;

  let unfencedStartLine = 0;
  let unfencedEndLine = 0;
  let unfencedBuffer: string[] = [];

  const flushUnfenced = () => {
    if (unfencedBuffer.length === 0) return;
    // Trim leading/trailing empty lines from the unfenced buffer
    let firstIdx = 0;
    while (firstIdx < unfencedBuffer.length && !unfencedBuffer[firstIdx].trim()) {
      firstIdx++;
    }
    let lastIdx = unfencedBuffer.length - 1;
    while (lastIdx >= firstIdx && !unfencedBuffer[lastIdx].trim()) {
      lastIdx--;
    }
    if (firstIdx <= lastIdx) {
      const slice = unfencedBuffer.slice(firstIdx, lastIdx + 1);
      const detected = detectCodeLanguage(slice.join('\n'));
      if (detected) {
        suggestions.push({
          langId: detected.langId,
          displayName: detected.displayName,
          mode: 'wrap-unfenced',
          startLine: unfencedStartLine + firstIdx,
          endLine: unfencedStartLine + lastIdx,
        });
      }
    }
    unfencedStartLine = 0;
    unfencedEndLine = 0;
    unfencedBuffer = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const ln = lines[i];
    const trimmed = ln.trim();

    const fenceMatch = ln.match(/^(\s*(`{3,}|~{3,}))(.*)$/);
    if (fenceMatch) {
      const marker = fenceMatch[2];
      const info = (fenceMatch[3] || '').trim();
      if (!inFence) {
        flushUnfenced();
        inFence = true;
        fenceMarker = marker;
        fenceLang = info.split(/\s+/)[0].toLowerCase();
        fenceOpenLine = lineNum;
        fenceLines = [];
        continue;
      } else if (trimmed.startsWith(fenceMarker) && info === '') {
        if (!fenceLang && fenceLines.length > 0) {
          const detected = detectCodeLanguage(fenceLines.join('\n'));
          if (detected) {
            suggestions.push({
              langId: detected.langId,
              displayName: detected.displayName,
              mode: 'tag-fence',
              startLine: fenceOpenLine + 1,
              endLine: lineNum - 1,
              fenceLine: fenceOpenLine,
            });
          }
        }
        inFence = false;
        fenceMarker = '';
        fenceLang = '';
        fenceLines = [];
        continue;
      }
    }

    if (inFence) {
      fenceLines.push(ln);
      continue;
    }

    if (inHtmlComment) {
      if (ln.includes('-->')) inHtmlComment = false;
      flushUnfenced();
      continue;
    }
    if (trimmed.startsWith('<!--') && !trimmed.includes('-->')) {
      inHtmlComment = true;
      flushUnfenced();
      continue;
    }

    if (trimmed.startsWith('$$')) {
      if (trimmed === '$$' || !trimmed.slice(2).includes('$$')) {
        inMathBlock = !inMathBlock;
      }
      flushUnfenced();
      continue;
    }
    if (inMathBlock) {
      if (trimmed.endsWith('$$')) inMathBlock = false;
      continue;
    }

    if (isMarkdownStructuralLine(ln)) {
      flushUnfenced();
      continue;
    }

    if (unfencedStartLine === 0) {
      unfencedStartLine = lineNum;
    }
    unfencedEndLine = lineNum;
    unfencedBuffer.push(ln);
  }

  // Handle unclosed fence at EOF if unlabeled
  if (inFence && !fenceLang && fenceLines.length > 0) {
    const detected = detectCodeLanguage(fenceLines.join('\n'));
    if (detected) {
      suggestions.push({
        langId: detected.langId,
        displayName: detected.displayName,
        mode: 'tag-fence',
        startLine: fenceOpenLine + 1,
        endLine: lines.length,
        fenceLine: fenceOpenLine,
      });
    }
  } else {
    flushUnfenced();
  }

  if (suggestions.length === 0) return null;
  if (activeCursorLine) {
    const activeMatch = suggestions.find(
      (s) =>
        activeCursorLine >= (s.fenceLine || s.startLine) &&
        activeCursorLine <= s.endLine + 1
    );
    if (activeMatch) return activeMatch;
  }
  return suggestions[0];
}

/**
 * Applies the detected language fence to the Markdown document:
 * - If 'tag-fence', appends the language identifier to the existing opening ``` line.
 * - If 'wrap-unfenced', wraps startLine..endLine in ```<langId> ... ```.
 */
export function applyDetectedCodeFence(
  content: string,
  suggestion: DetectedCodeSuggestion
): string {
  const lineEnding = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.replace(/\r\n?/g, '\n').split('\n');

  if (suggestion.mode === 'tag-fence' && suggestion.fenceLine) {
    const idx = suggestion.fenceLine - 1;
    if (idx >= 0 && idx < lines.length) {
      const m = lines[idx].match(/^(\s*(?:`{3,}|~{3,}))\s*$/);
      if (m) {
        lines[idx] = `${m[1]}${suggestion.langId}`;
      }
    }
    return lines.join(lineEnding);
  }

  const sIdx = Math.max(0, suggestion.startLine - 1);
  const eIdx = Math.min(lines.length - 1, suggestion.endLine - 1);
  if (sIdx > eIdx) return content;

  const before = lines.slice(0, sIdx);
  const codeBlock = lines.slice(sIdx, eIdx + 1);
  const after = lines.slice(eIdx + 1);

  const wrapped = [
    ...before,
    `\`\`\`${suggestion.langId}`,
    ...codeBlock,
    '```',
    ...after,
  ];
  return wrapped.join(lineEnding);
}

function resolveHljsLang(langOrExt: string): string | null {
  const key = (langOrExt || '').toLowerCase().trim();
  if (!key) return null;
  const mapped = EXT_TO_HLJS_LANG[key] || key;
  if (hljs.getLanguage(mapped)) {
    return mapped;
  }
  return null;
}

/**
 * Splits a multi-line Highlight.js HTML output string by '\n' while balancing
 * any open <span class="..."> tags across line boundaries so every line is valid HTML.
 */
function splitHighlightedHtmlByLines(html: string): string[] {
  const rawLines = html.split('\n');
  const result: string[] = [];
  const openSpanTags: string[] = [];
  const spanRegex = /<\/?span[^>]*>/g;

  for (const rawLine of rawLines) {
    const prefix = openSpanTags.join('');

    spanRegex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = spanRegex.exec(rawLine)) !== null) {
      const tag = match[0];
      if (tag.startsWith('</')) {
        openSpanTags.pop();
      } else {
        openSpanTags.push(tag);
      }
    }

    const suffix = '</span>'.repeat(openSpanTags.length);
    result.push(prefix + rawLine + suffix);
  }

  return result;
}

/**
 * Wraps pairs of leading indentation spaces in <span class="gomd-indent-guide">  </span>
 * without altering character count or glyph width.
 */
function addIndentGuides(lineHtml: string): string {
  return lineHtml.replace(
    /^((?:<span[^>]*>)*)((?: {2})+)/,
    (_, leadingSpans: string, spaces: string) => {
      const guided = spaces.replace(
        / {2}/g,
        '<span class="gomd-indent-guide">  </span>'
      );
      return leadingSpans + guided;
    }
  );
}

/**
 * Highlights inline HTML tags (<div class="x">, </div>, <br/>) inside escaped Markdown text.
 */
function highlightEscapedHtmlTags(escapedText: string): string {
  return escapedText.replace(
    /(&lt;\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^&<>]*?(?:&quot;[^&]*?&quot;|'[^']*?')?)*?\s*)(\/?&gt;)/g,
    (_, openBracket: string, tagName: string, attrs: string, closeBracket: string) => {
      const coloredAttrs = attrs.replace(
        /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(\s*=\s*)(&quot;[^&]*?&quot;|'[^']*?'|[^\s&<>]+)/g,
        '<span class="hljs-attr">$1</span>$2<span class="hljs-string">$3</span>'
      );
      return (
        `<span class="hljs-punctuation">${openBracket}</span>` +
        `<span class="hljs-name">${tagName}</span>` +
        coloredAttrs +
        `<span class="hljs-punctuation">${closeBracket}</span>`
      );
    }
  );
}

function highlightInlineMarkdown(rawLine: string): string {
  // Protect inline code spans first
  const codeSpans: string[] = [];
  let text = rawLine.replace(/(`+[^`\n]+?`+)/g, (m) => {
    const idx = codeSpans.length;
    codeSpans.push(`<span class="gomd-syn-inline-code">${escapeHtml(m)}</span>`);
    return `@@GOMD_INLINECODE_${idx}@@`;
  });

  // Escape HTML on remaining text
  text = escapeHtml(text);

  // Protect HTML comments
  const commentSpans: string[] = [];
  text = text.replace(/(&lt;!--[\s\S]*?--&gt;)/g, (m) => {
    const idx = commentSpans.length;
    commentSpans.push(`<span class="gomd-syn-comment">${m}</span>`);
    return `@@GOMD_COMMENT_${idx}@@`;
  });

  // Highlight inline HTML tags (<kbd>, <div class="...">, </span>, etc.)
  text = highlightEscapedHtmlTags(text);

  // Inline math $...$
  text = text.replace(
    /(^|[^\\$])(\$(?!\$)[^\s$][^$\n]*?\$)/g,
    '$1<span class="gomd-syn-math">$2</span>'
  );

  // Images ![alt](url) and Links [text](url)
  text = text.replace(
    /(!?\[[^\]]*\])(\([^)]+\))/g,
    '<span class="gomd-syn-link-text">$1</span><span class="gomd-syn-link-url">$2</span>'
  );

  // Bold **...**
  text = text.replace(
    /(\*\*[^*\n]+\*\*)/g,
    '<span class="gomd-syn-bold">$1</span>'
  );

  // Italic *...*
  text = text.replace(
    /(^|[^*])(\*[^*\s][^*\n]*?\*)(?!\*)/g,
    '$1<span class="gomd-syn-italic">$2</span>'
  );

  // Strikethrough ~~...~~
  text = text.replace(
    /(~~[^~\n]+~~)/g,
    '<span class="gomd-syn-strike">$1</span>'
  );

  // Restore comments and inline code spans
  text = text.replace(/@@GOMD_COMMENT_(\d+)@@/g, (_, i) => commentSpans[Number(i)]);
  text = text.replace(/@@GOMD_INLINECODE_(\d+)@@/g, (_, i) => codeSpans[Number(i)]);

  return addIndentGuides(text);
}

export function highlightSourceLines(
  content: string,
  fileName: string,
  activeCursorLine: number,
  errorLineSet?: Set<number>
): string {
  const normalizedContent = content.replace(/\r\n?/g, '\n');
  const lines = normalizedContent.split('\n');
  const lowerName = (fileName || '').toLowerCase();
  const ext = lowerName.startsWith('.env')
    ? 'env'
    : (lowerName.split('.').pop() || '').toLowerCase();
  const isMarkdown = !ext || ['md', 'markdown', 'mdx'].includes(ext);

  // 1. Standalone Programming / Markup / Config Files (Stateful Multi-Line Highlighting)
  if (!isMarkdown) {
    const autoDetected = !resolveHljsLang(ext) ? detectCodeLanguage(normalizedContent) : null;
    const resolvedLang =
      resolveHljsLang(ext) || (autoDetected ? resolveHljsLang(autoDetected.langId) : null);
    let highlightedPerLine: string[] | null = null;

    if (resolvedLang) {
      try {
        const fullHtml = hljs.highlight(normalizedContent, {
          language: resolvedLang,
          ignoreIllegals: true,
        }).value;
        highlightedPerLine = splitHighlightedHtmlByLines(fullHtml);
      } catch {
        highlightedPerLine = null;
      }
    }

    return lines
      .map((line, idx) => {
        const lineNum = idx + 1;
        const activeClass = lineNum === activeCursorLine ? ' active-line' : '';
        const errClass = errorLineSet?.has(lineNum) ? ' has-syntax-error' : '';
        if (!line) {
          return `<div class="gomd-syn-line${activeClass}${errClass}">&#8203;</div>`;
        }

        let inner = '';
        if (highlightedPerLine && highlightedPerLine[idx] !== undefined) {
          inner = addIndentGuides(highlightedPerLine[idx]);
        } else {
          // Subtle token coloring for .txt / .log / .env
          inner = addIndentGuides(
            escapeHtml(line)
              .replace(/^(\s*#.*)$/, '<span class="gomd-syn-comment">$1</span>')
              .replace(
                /^(\s*[A-Za-z_][A-Za-z0-9_.-]*)(=)(.*)$/,
                '<span class="hljs-attr">$1</span><span class="hljs-punctuation">$2</span><span class="hljs-string">$3</span>'
              )
              .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="gomd-syn-number">$1</span>')
          );
        }
        return `<div class="gomd-syn-line${activeClass}${errClass}">${inner}</div>`;
      })
      .join('');
  }

  // 2. Markdown Document: Pre-highlight multi-line fenced code blocks statefully
  const preHighlightedCodeLines = new Map<number, string>();
  {
    let inFence = false;
    let fenceMarker = '';
    let fenceLang = '';
    let blockStartIdx = 0;
    let blockBuffer: string[] = [];

    const flushCodeBlock = () => {
      if (blockBuffer.length === 0) return;
      const effectiveLang =
        fenceLang || detectCodeLanguage(blockBuffer.join('\n'))?.langId || '';
      const resolved = resolveHljsLang(effectiveLang);
      if (resolved) {
        try {
          const fullHtml = hljs.highlight(blockBuffer.join('\n'), {
            language: resolved,
            ignoreIllegals: true,
          }).value;
          const splitLines = splitHighlightedHtmlByLines(fullHtml);
          for (let j = 0; j < splitLines.length; j++) {
            preHighlightedCodeLines.set(blockStartIdx + j, addIndentGuides(splitLines[j]));
          }
        } catch {
          // fallback handled per line
        }
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const trimmed = ln.trim();
      const fenceMatch = ln.match(/^(\s*(`{3,}|~{3,}))(.*)$/);
      if (fenceMatch) {
        const marker = fenceMatch[2];
        const info = (fenceMatch[3] || '').trim();
        if (!inFence) {
          inFence = true;
          fenceMarker = marker;
          fenceLang = info.split(/\s+/)[0].toLowerCase();
          blockStartIdx = i + 1;
          blockBuffer = [];
          continue;
        } else if (trimmed.startsWith(fenceMarker) && info === '') {
          if (fenceLang !== 'carousel') {
            flushCodeBlock();
          }
          inFence = false;
          fenceMarker = '';
          fenceLang = '';
          blockBuffer = [];
          continue;
        }
      }
      if (inFence) {
        blockBuffer.push(ln);
      }
    }
    if (inFence && fenceLang !== 'carousel') {
      flushCodeBlock();
    }

    // Also pre-highlight unfenced code blocks detected in the Markdown document
    const docSuggestion = analyzeDocumentCodeLanguage(
      normalizedContent,
      fileName,
      activeCursorLine
    );
    if (docSuggestion && docSuggestion.mode === 'wrap-unfenced') {
      const resolved = resolveHljsLang(docSuggestion.langId);
      if (resolved) {
        const sIdx = Math.max(0, docSuggestion.startLine - 1);
        const eIdx = Math.min(lines.length - 1, docSuggestion.endLine - 1);
        const rawBlock = lines.slice(sIdx, eIdx + 1).join('\n');
        try {
          const fullHtml = hljs.highlight(rawBlock, {
            language: resolved,
            ignoreIllegals: true,
          }).value;
          const splitLines = splitHighlightedHtmlByLines(fullHtml);
          for (let j = 0; j < splitLines.length; j++) {
            preHighlightedCodeLines.set(sIdx + j, addIndentGuides(splitLines[j]));
          }
        } catch {
          // ignore
        }
      }
    }
  }

  // Markdown line-by-line stateful syntax highlighter
  let inCodeFence = false;
  let fenceMarker = '';
  let fenceLang = '';
  let inMathBlock = false;
  let inHtmlComment = false;

  const htmlLines = lines.map((line, idx) => {
    const lineNum = idx + 1;
    const activeClass = lineNum === activeCursorLine ? ' active-line' : '';
    const errClass = errorLineSet?.has(lineNum) ? ' has-syntax-error' : '';
    const lineClasses = `gomd-syn-line${activeClass}${errClass}`;
    const trimmed = line.trim();

    if (!line) {
      return `<div class="${lineClasses}">&#8203;</div>`;
    }

    // 1. Check code/carousel fence start or end
    const fenceMatch = line.match(/^(\s*(`{3,}|~{3,}))(.*)$/);
    if (fenceMatch) {
      const marker = fenceMatch[2];
      const info = fenceMatch[3] || '';
      if (!inCodeFence) {
        inCodeFence = true;
        fenceMarker = marker;
        fenceLang = info.trim().split(/\s+/)[0].toLowerCase();
        return `<div class="${lineClasses}"><span class="gomd-syn-fence">${escapeHtml(
          fenceMatch[1]
        )}</span><span class="gomd-syn-lang">${escapeHtml(info)}</span></div>`;
      } else if (trimmed.startsWith(fenceMarker) && info.trim() === '') {
        inCodeFence = false;
        fenceMarker = '';
        fenceLang = '';
        return `<div class="${lineClasses}"><span class="gomd-syn-fence">${escapeHtml(
          line
        )}</span></div>`;
      }
    }

    if (inCodeFence) {
      if (fenceLang === 'carousel') {
        if (/<!--\s*slide\s*-->/i.test(line)) {
          return `<div class="${lineClasses}"><span class="gomd-syn-comment">${escapeHtml(
            line
          )}</span></div>`;
        }
        return `<div class="${lineClasses}">${highlightInlineMarkdown(line)}</div>`;
      }
      const preHighlighted = preHighlightedCodeLines.get(idx);
      if (preHighlighted !== undefined) {
        return `<div class="gomd-syn-line gomd-syn-in-code${activeClass}${errClass}">${preHighlighted}</div>`;
      }
      return `<div class="gomd-syn-line gomd-syn-in-code${activeClass}${errClass}">${addIndentGuides(
        escapeHtml(line)
      )}</div>`;
    }

    // Multi-line HTML comment inside Markdown
    if (inHtmlComment) {
      if (line.includes('-->')) {
        inHtmlComment = false;
      }
      return `<div class="${lineClasses}"><span class="gomd-syn-comment">${addIndentGuides(
        escapeHtml(line)
      )}</span></div>`;
    }
    if (trimmed.startsWith('<!--') && !trimmed.includes('-->')) {
      inHtmlComment = true;
      return `<div class="${lineClasses}"><span class="gomd-syn-comment">${addIndentGuides(
        escapeHtml(line)
      )}</span></div>`;
    }

    // 2. Display math block $$
    if (trimmed.startsWith('$$')) {
      if (trimmed === '$$' || !trimmed.slice(2).includes('$$')) {
        inMathBlock = !inMathBlock;
      }
      return `<div class="${lineClasses}"><span class="gomd-syn-math">${escapeHtml(
        line
      )}</span></div>`;
    }
    if (inMathBlock) {
      if (trimmed.endsWith('$$')) {
        inMathBlock = false;
      }
      return `<div class="${lineClasses}"><span class="gomd-syn-math">${escapeHtml(
        line
      )}</span></div>`;
    }

    // 3. Headings (# .. ######)
    const headingMatch = line.match(/^(\s*#{1,6}\s+)(.*)$/);
    if (headingMatch) {
      return `<div class="${lineClasses}"><span class="gomd-syn-heading-marker">${escapeHtml(
        headingMatch[1]
      )}</span><span class="gomd-syn-heading">${highlightInlineMarkdown(
        headingMatch[2]
      )}</span></div>`;
    }

    // 4. Horizontal Rule
    if (/^\s*(?:---|\*\*\*|___)\s*$/.test(line)) {
      return `<div class="${lineClasses}"><span class="gomd-syn-hr">${escapeHtml(
        line
      )}</span></div>`;
    }

    // 5. GitHub Alert (> [!NOTE], > [!TIP], > [!IMPORTANT], > [!WARNING], > [!CAUTION])
    const alertMatch = line.match(
      /^(\s*>\s*)(\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\])(.*)$/i
    );
    if (alertMatch) {
      return `<div class="${lineClasses}"><span class="gomd-syn-quote">${escapeHtml(
        alertMatch[1]
      )}</span><span class="gomd-syn-alert-tag">${escapeHtml(
        alertMatch[2]
      )}</span>${highlightInlineMarkdown(alertMatch[3])}</div>`;
    }

    // 6. Blockquote (> ...)
    const quoteMatch = line.match(/^(\s*>\s?)(.*)$/);
    if (quoteMatch) {
      return `<div class="${lineClasses}"><span class="gomd-syn-quote">${escapeHtml(
        quoteMatch[1]
      )}</span><span class="gomd-syn-quote-text">${highlightInlineMarkdown(
        quoteMatch[2]
      )}</span></div>`;
    }

    // 7. Task List (- [ ] / - [x])
    const taskMatch = line.match(/^(\s*[-*+]\s+)(\[[ xX]\])(\s+.*)$/);
    if (taskMatch) {
      return `<div class="${lineClasses}"><span class="gomd-syn-list-marker">${addIndentGuides(
        escapeHtml(taskMatch[1])
      )}</span><span class="gomd-syn-checkbox">${escapeHtml(
        taskMatch[2]
      )}</span>${highlightInlineMarkdown(taskMatch[3])}</div>`;
    }

    // 8. Bullet / Numbered List
    const listMatch = line.match(/^(\s*(?:[-*+]|\d+\.)\s+)(.*)$/);
    if (listMatch) {
      return `<div class="${lineClasses}"><span class="gomd-syn-list-marker">${addIndentGuides(
        escapeHtml(listMatch[1])
      )}</span>${highlightInlineMarkdown(listMatch[2])}</div>`;
    }

    // 9. Table Row (| ... |)
    if (trimmed.startsWith('|') || (line.includes('|') && /^\s*\|?[\s:-]+\|/.test(line))) {
      const cells = line.split('|');
      const coloredRow = cells
        .map((cell) => highlightInlineMarkdown(cell))
        .join('<span class="gomd-syn-table-pipe">|</span>');
      return `<div class="${lineClasses}">${coloredRow}</div>`;
    }

    // 10. Regular paragraph / unfenced auto-detected code / HTML line
    const unfencedPreHighlighted = preHighlightedCodeLines.get(idx);
    if (unfencedPreHighlighted !== undefined) {
      return `<div class="gomd-syn-line gomd-syn-in-code${activeClass}${errClass}">${unfencedPreHighlighted}</div>`;
    }
    return `<div class="${lineClasses}">${highlightInlineMarkdown(line)}</div>`;
  });

  return htmlLines.join('');
}
