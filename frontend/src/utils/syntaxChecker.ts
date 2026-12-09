export interface SyntaxQuickFix {
  labelZh: string;
  labelEn: string;
  kind:
    | 'append-fence'
    | 'append-line-suffix'
    | 'wrap-tag-backticks'
    | 'remove-closing-tag'
    | 'replace-closing-tag'
    | 'tabs-to-spaces'
    | 'remove-trailing-comma';
  targetText?: string;
  replacementText?: string;
}

export interface SyntaxDiagnostic {
  line: number; // 1-indexed line number
  column?: number; // 1-indexed column
  severity: 'error' | 'warning';
  rule: 'html-tag' | 'bracket-quote' | 'json-config' | 'markdown-fence';
  messageZh: string;
  messageEn: string;
  suggestionZh: string;
  suggestionEn: string;
  quickFix?: SyntaxQuickFix;
}

/**
 * Applies a diagnostic's suggested quick fix to the document content and returns the updated string.
 */
export function applyDiagnosticQuickFix(
  content: string,
  diag: SyntaxDiagnostic
): string {
  if (!diag.quickFix) return content;
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const lineIdx = Math.max(0, Math.min(lines.length - 1, diag.line - 1));
  const qf = diag.quickFix;

  switch (qf.kind) {
    case 'append-fence': {
      const closingFence = qf.replacementText || '```';
      if (lines[lines.length - 1]?.trim() === '') {
        lines[lines.length - 1] = closingFence;
      } else {
        lines.push(closingFence);
      }
      break;
    }
    case 'append-line-suffix': {
      if (lines[lineIdx] !== undefined) {
        lines[lineIdx] = `${lines[lineIdx]}${qf.replacementText || ''}`;
      }
      break;
    }
    case 'wrap-tag-backticks':
    case 'replace-closing-tag': {
      if (lines[lineIdx] !== undefined && qf.targetText) {
        lines[lineIdx] = lines[lineIdx].replace(
          qf.targetText,
          qf.replacementText ?? ''
        );
      }
      break;
    }
    case 'remove-closing-tag': {
      if (lines[lineIdx] !== undefined && qf.targetText) {
        lines[lineIdx] = lines[lineIdx].replace(qf.targetText, '');
      }
      break;
    }
    case 'tabs-to-spaces': {
      if (lines[lineIdx] !== undefined) {
        lines[lineIdx] = lines[lineIdx].replace(/^\s+/, (leading) =>
          leading.replace(/\t/g, '  ')
        );
      }
      break;
    }
    case 'remove-trailing-comma': {
      if (lines[lineIdx] !== undefined) {
        lines[lineIdx] = lines[lineIdx].replace(/,(\s*(?:[}\]]|$))/, '$1');
      }
      break;
    }
  }

  return lines.join(eol);
}

const HTML_VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const CODE_BRACKET_EXTS = new Set([
  'py',
  'js',
  'jsx',
  'ts',
  'tsx',
  'css',
  'scss',
  'sql',
  'ps1',
  'sh',
  'bash',
  'c',
  'cpp',
  'h',
  'hpp',
  'cs',
  'java',
  'go',
  'rs',
  'rb',
  'php',
]);

const CODE_FENCE_LANGS = new Set([
  'py',
  'python',
  'js',
  'javascript',
  'jsx',
  'ts',
  'typescript',
  'tsx',
  'css',
  'scss',
  'sql',
  'ps1',
  'powershell',
  'sh',
  'bash',
  'shell',
  'c',
  'cpp',
  'c++',
  'h',
  'hpp',
  'cs',
  'csharp',
  'java',
  'go',
  'golang',
  'rs',
  'rust',
  'rb',
  'ruby',
  'php',
]);

const HTML_EXTS = new Set(['html', 'htm', 'xml', 'svg', 'jsx', 'tsx']);
const HTML_FENCE_LANGS = new Set(['html', 'htm', 'xml', 'svg']);

function blankPreservingNewlines(segment: string): string {
  return segment.replace(/[^\n]/g, ' ');
}

/**
 * Checks HTML/XML/SVG tag symmetry and nesting balance across a multi-line block.
 * Accurately handles opening tags whose attributes span across multiple lines,
 * as well as <script>, <style>, and <!-- ... --> blocks.
 */
function checkHtmlXmlTags(
  lines: string[],
  baseLineOffset: number,
  caseSensitive: boolean,
  isMarkdownProse: boolean
): SyntaxDiagnostic[] {
  const diagnostics: SyntaxDiagnostic[] = [];
  const stack: Array<{
    tag: string;
    rawTag: string;
    fullToken: string;
    line: number;
  }> = [];

  let text = lines.join('\n');
  if (!text.trim()) return diagnostics;

  // Build line start offset table for fast O(log N) character-offset-to-line lookup
  const lineStarts: number[] = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') {
      lineStarts.push(i + 1);
    }
  }

  const getLineNumber = (offset: number): number => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (lineStarts[mid] <= offset) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return baseLineOffset + Math.max(0, low - 1) + 1;
  };

  // 1. In Markdown prose, blank out inline code spans `...` and autolinks <https://...>
  if (isMarkdownProse) {
    text = text.replace(/`+[^`]*`+/g, blankPreservingNewlines);
    text = text.replace(/<(?:https?:\/\/|mailto:|file:\/\/)[^>]+>/gi, blankPreservingNewlines);
    text = text.replace(
      /<[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}>/g,
      blankPreservingNewlines
    );
  }

  // 2. Blank out closed HTML comments <!-- ... -->
  text = text.replace(/<!--[\s\S]*?-->/g, blankPreservingNewlines);

  // Check if any unclosed <!-- remains
  const unclosedCommentIdx = text.indexOf('<!--');
  if (unclosedCommentIdx !== -1) {
    const commentLine = getLineNumber(unclosedCommentIdx);
    diagnostics.push({
      line: commentLine,
      severity: 'error',
      rule: 'html-tag',
      messageZh: `HTML 註解 <!-- 尚未閉合（缺少 -->）`,
      messageEn: `Unclosed HTML comment <!-- (missing -->)`,
      suggestionZh: `建議在該行或註解結尾補上 --> 以完成閉合。`,
      suggestionEn: `Add --> at the end of the comment to close it.`,
      quickFix: {
        labelZh: '本行尾補上 -->',
        labelEn: 'Append -->',
        kind: 'append-line-suffix',
        replacementText: ' -->',
      },
    });
    text =
      text.slice(0, unclosedCommentIdx) +
      blankPreservingNewlines(text.slice(unclosedCommentIdx));
  }

  // 3. Blank out <!DOCTYPE ...>, <![CDATA[ ... ]]>, <? ... ?>
  text = text.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, blankPreservingNewlines);
  text = text.replace(/<![a-zA-Z][\s\S]*?>/g, blankPreservingNewlines);
  text = text.replace(/<\?[\s\S]*?\?>/g, blankPreservingNewlines);

  // 4. Blank out balanced <script ...>...</script> and <style ...>...</style> blocks
  // so JS comparisons (a < b) or template strings inside <script> never trigger false HTML tag errors
  text = text.replace(
    /<script\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/script\s*>/gi,
    blankPreservingNewlines
  );
  text = text.replace(
    /<style\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/style\s*>/gi,
    blankPreservingNewlines
  );

  // 5. Scan all multi-line opening/closing/self-closing tags
  const tokenRegex =
    /<\/?([a-zA-Z][a-zA-Z0-9:-]*)(?:[\s/]+(?:[^>"']|"[^"]*"|'[^']*')*)?\s*\/?>/g;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(text)) !== null) {
    const fullToken = match[0];
    const matchIndex = match.index;

    // Avoid false positives on TypeScript/Java/Rust generics like Array<string>
    if (matchIndex > 0 && /[a-zA-Z0-9_$]/.test(text[matchIndex - 1])) {
      continue;
    }

    const rawTagName = match[1];
    if (!rawTagName) continue;
    const normalizedTag = caseSensitive ? rawTagName : rawTagName.toLowerCase();
    const lowerTag = rawTagName.toLowerCase();
    const isClosing = fullToken.startsWith('</');
    const isSelfClosing =
      fullToken.endsWith('/>') || (!caseSensitive && HTML_VOID_TAGS.has(lowerTag));

    if (isSelfClosing) {
      continue;
    }

    const lineNum = getLineNumber(matchIndex);

    if (!isClosing) {
      stack.push({
        tag: normalizedTag,
        rawTag: rawTagName,
        fullToken,
        line: lineNum,
      });
    } else {
      if (stack.length === 0) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          rule: 'html-tag',
          messageZh: `多餘的閉合標籤 </${rawTagName}>，找不到對應的起始標籤`,
          messageEn: `Unexpected closing tag </${rawTagName}> with no matching opening tag`,
          suggestionZh: `建議刪除此處多餘的 </${rawTagName}>，或在前方補上對應的 <${rawTagName}> 起始標籤。`,
          suggestionEn: `Remove the extra </${rawTagName}> tag or add a matching <${rawTagName}> opening tag before it.`,
          quickFix: {
            labelZh: `移除 </${rawTagName}>`,
            labelEn: `Remove </${rawTagName}>`,
            kind: 'remove-closing-tag',
            targetText: fullToken,
          },
        });
      } else if (stack[stack.length - 1].tag === normalizedTag) {
        stack.pop();
      } else {
        // Check if the matching opening tag exists deeper in the stack
        let foundIdx = -1;
        for (let s = stack.length - 2; s >= 0; s--) {
          if (stack[s].tag === normalizedTag) {
            foundIdx = s;
            break;
          }
        }
        if (foundIdx !== -1) {
          while (stack.length - 1 > foundIdx) {
            const unclosed = stack.pop()!;
            const isSimplePlaceholder =
              isMarkdownProse && unclosed.fullToken === `<${unclosed.rawTag}>`;
            diagnostics.push({
              line: unclosed.line,
              severity: 'error',
              rule: 'html-tag',
              messageZh: `標籤 <${unclosed.rawTag}> 未正確閉合（在第 ${lineNum} 行遇到 </${rawTagName}>）`,
              messageEn: `Tag <${unclosed.rawTag}> was not closed before </${rawTagName}> at line ${lineNum}`,
              suggestionZh: isSimplePlaceholder
                ? `若 <${unclosed.rawTag}> 為文字佔位符，建議改用反引號 \`<${unclosed.rawTag}>\` 包裹；若為 HTML 標籤，請補上 </${unclosed.rawTag}>。`
                : `建議在第 ${lineNum} 行 </${rawTagName}> 之前補上閉合標籤 </${unclosed.rawTag}>。`,
              suggestionEn: isSimplePlaceholder
                ? `If <${unclosed.rawTag}> is a placeholder, wrap it in backticks \`<${unclosed.rawTag}>\`; otherwise close it with </${unclosed.rawTag}>.`
                : `Close <${unclosed.rawTag}> with </${unclosed.rawTag}> before line ${lineNum}.`,
              quickFix: isSimplePlaceholder
                ? {
                    labelZh: `改為 \`<${unclosed.rawTag}>\``,
                    labelEn: `Wrap as \`<${unclosed.rawTag}>\``,
                    kind: 'wrap-tag-backticks',
                    targetText: `<${unclosed.rawTag}>`,
                    replacementText: `\`<${unclosed.rawTag}>\``,
                  }
                : {
                    labelZh: `補上 </${unclosed.rawTag}>`,
                    labelEn: `Append </${unclosed.rawTag}>`,
                    kind: 'append-line-suffix',
                    replacementText: `</${unclosed.rawTag}>`,
                  },
            });
          }
          stack.pop();
        } else {
          const top = stack[stack.length - 1];
          diagnostics.push({
            line: lineNum,
            severity: 'error',
            rule: 'html-tag',
            messageZh: `閉合標籤 </${rawTagName}> 與第 ${top.line} 行的起始標籤 <${top.rawTag}> 不對稱`,
            messageEn: `Mismatched closing tag </${rawTagName}>; expected </${top.rawTag}> (opened at line ${top.line})`,
            suggestionZh: `建議將此處的 </${rawTagName}> 改為 </${top.rawTag}>，以對稱閉合第 ${top.line} 行的 <${top.rawTag}>。`,
            suggestionEn: `Change </${rawTagName}> to </${top.rawTag}> to match <${top.rawTag}> from line ${top.line}.`,
            quickFix: {
              labelZh: `改為 </${top.rawTag}>`,
              labelEn: `Change to </${top.rawTag}>`,
              kind: 'replace-closing-tag',
              targetText: fullToken,
              replacementText: `</${top.rawTag}>`,
            },
          });
        }
      }
    }
  }

  while (stack.length > 0) {
    const unclosed = stack.pop()!;
    const isSimplePlaceholder =
      isMarkdownProse && unclosed.fullToken === `<${unclosed.rawTag}>`;
    diagnostics.push({
      line: unclosed.line,
      severity: 'error',
      rule: 'html-tag',
      messageZh: `標籤 <${unclosed.rawTag}> 尚未閉合（缺少 </${unclosed.rawTag}>）`,
      messageEn: `Unclosed tag <${unclosed.rawTag}> (missing </${unclosed.rawTag}>)`,
      suggestionZh: isSimplePlaceholder
        ? `若 <${unclosed.rawTag}> 為指令參數或文字佔位符，建議改用反引號 \`<${unclosed.rawTag}>\` 包裹；若為 HTML 標籤，請補上 </${unclosed.rawTag}>。`
        : `建議在該元素結尾補上閉合標籤 </${unclosed.rawTag}>，或改為自閉合標籤 <${unclosed.rawTag} />。`,
      suggestionEn: isSimplePlaceholder
        ? `If <${unclosed.rawTag}> is a text placeholder, wrap it in backticks \`<${unclosed.rawTag}>\`; if it is an HTML tag, add </${unclosed.rawTag}>.`
        : `Add the closing tag </${unclosed.rawTag}> or make it self-closing <${unclosed.rawTag} />.`,
      quickFix: isSimplePlaceholder
        ? {
            labelZh: `改為 \`<${unclosed.rawTag}>\``,
            labelEn: `Wrap as \`<${unclosed.rawTag}>\``,
            kind: 'wrap-tag-backticks',
            targetText: `<${unclosed.rawTag}>`,
            replacementText: `\`<${unclosed.rawTag}>\``,
          }
        : {
            labelZh: `補上 </${unclosed.rawTag}>`,
            labelEn: `Append </${unclosed.rawTag}>`,
            kind: 'append-line-suffix',
            replacementText: `</${unclosed.rawTag}>`,
          },
    });
  }

  return diagnostics;
}

/**
 * Checks bracket (), [], {} balance and unclosed string/comment literals in programming code.
 */
function checkCodeBracketsAndQuotes(
  code: string,
  langKey: string,
  baseLineOffset: number
): SyntaxDiagnostic[] {
  const diagnostics: SyntaxDiagnostic[] = [];
  const lang = langKey.toLowerCase();

  const isPython = lang === 'py' || lang === 'python';
  const isHashCommentLang =
    isPython ||
    ['sh', 'bash', 'shell', 'ps1', 'powershell', 'rb', 'ruby', 'php'].includes(lang);
  const isSlashCommentLang = [
    'js',
    'javascript',
    'jsx',
    'ts',
    'typescript',
    'tsx',
    'css',
    'scss',
    'c',
    'cpp',
    'c++',
    'h',
    'hpp',
    'cs',
    'csharp',
    'java',
    'go',
    'golang',
    'rs',
    'rust',
    'php',
  ].includes(lang);
  const isSql = lang === 'sql';
  const isRust = lang === 'rs' || lang === 'rust';
  const isPowerShell = lang === 'ps1' || lang === 'powershell';
  const isMultiLineSingleDoubleQuoteAllowed =
    isSql || isPowerShell || ['sh', 'bash', 'shell', 'php'].includes(lang);

  const bracketStack: Array<{
    char: string;
    expected: string;
    line: number;
    col: number;
  }> = [];

  const openToClose: Record<string, string> = {
    '(': ')',
    '[': ']',
    '{': '}',
  };
  const closeToOpen: Record<string, string> = {
    ')': '(',
    ']': '[',
    '}': '{',
  };

  let line = baseLineOffset + 1;
  let col = 1;
  let i = 0;
  const len = code.length;

  let state:
    | 'normal'
    | 'line-comment'
    | 'block-comment'
    | 'ps-block-comment'
    | 'single-quote'
    | 'double-quote'
    | 'backtick-quote'
    | 'triple-single'
    | 'triple-double' = 'normal';

  let tokenStartLine = line;

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1] || '';
    const next2 = code[i + 2] || '';

    if (ch === '\n') {
      if (state === 'line-comment') {
        state = 'normal';
      } else if (
        (state === 'single-quote' || state === 'double-quote') &&
        !isMultiLineSingleDoubleQuoteAllowed
      ) {
        const qChar = state === 'single-quote' ? "'" : '"';
        diagnostics.push({
          line: tokenStartLine,
          severity: 'error',
          rule: 'bracket-quote',
          messageZh: `字串引號 ${qChar} 未在本行閉合`,
          messageEn: `Unclosed string quote ${qChar} on line ${tokenStartLine}`,
          suggestionZh: `建議在第 ${tokenStartLine} 行字串結尾補上 ${qChar} 引號。`,
          suggestionEn: `Add a closing ${qChar} quote at the end of the string on line ${tokenStartLine}.`,
          quickFix: {
            labelZh: `行尾補上 ${qChar}`,
            labelEn: `Append ${qChar}`,
            kind: 'append-line-suffix',
            replacementText: qChar,
          },
        });
        state = 'normal';
      }
      line += 1;
      col = 1;
      i += 1;
      continue;
    }

    if (state === 'line-comment') {
      i += 1;
      col += 1;
      continue;
    }

    if (state === 'block-comment') {
      if (ch === '*' && next === '/') {
        state = 'normal';
        i += 2;
        col += 2;
      } else {
        i += 1;
        col += 1;
      }
      continue;
    }

    if (state === 'ps-block-comment') {
      if (ch === '#' && next === '>') {
        state = 'normal';
        i += 2;
        col += 2;
      } else {
        i += 1;
        col += 1;
      }
      continue;
    }

    if (state === 'triple-double') {
      if (ch === '\\') {
        i += 2;
        col += 2;
        continue;
      }
      if (ch === '"' && next === '"' && next2 === '"') {
        state = 'normal';
        i += 3;
        col += 3;
      } else {
        i += 1;
        col += 1;
      }
      continue;
    }

    if (state === 'triple-single') {
      if (ch === '\\') {
        i += 2;
        col += 2;
        continue;
      }
      if (ch === "'" && next === "'" && next2 === "'") {
        state = 'normal';
        i += 3;
        col += 3;
      } else {
        i += 1;
        col += 1;
      }
      continue;
    }

    if (state === 'single-quote') {
      if (ch === '\\' && !isSql) {
        if (next === '\n') {
          line += 1;
          col = 1;
          i += 2;
        } else {
          i += 2;
          col += 2;
        }
        continue;
      }
      if (ch === "'") {
        if (isSql && next === "'") {
          i += 2;
          col += 2;
          continue;
        }
        state = 'normal';
      }
      i += 1;
      col += 1;
      continue;
    }

    if (state === 'double-quote') {
      if ((ch === '\\' && !isPowerShell) || (isPowerShell && ch === '`')) {
        if (next === '\n') {
          line += 1;
          col = 1;
          i += 2;
        } else {
          i += 2;
          col += 2;
        }
        continue;
      }
      if (ch === '"') {
        state = 'normal';
      }
      i += 1;
      col += 1;
      continue;
    }

    if (state === 'backtick-quote') {
      if (ch === '\\') {
        i += 2;
        col += 2;
        continue;
      }
      if (ch === '`') {
        state = 'normal';
      }
      i += 1;
      col += 1;
      continue;
    }

    // State === 'normal'
    if (isSlashCommentLang && ch === '/' && next === '/') {
      state = 'line-comment';
      i += 2;
      col += 2;
      continue;
    }

    if ((isSlashCommentLang || isSql) && ch === '/' && next === '*') {
      state = 'block-comment';
      tokenStartLine = line;
      i += 2;
      col += 2;
      continue;
    }

    if (isPowerShell && ch === '<' && next === '#') {
      state = 'ps-block-comment';
      tokenStartLine = line;
      i += 2;
      col += 2;
      continue;
    }

    if (isHashCommentLang && ch === '#') {
      state = 'line-comment';
      i += 1;
      col += 1;
      continue;
    }

    if (isSql && ch === '-' && next === '-') {
      state = 'line-comment';
      i += 2;
      col += 2;
      continue;
    }

    if (isPython && ch === '"' && next === '"' && next2 === '"') {
      state = 'triple-double';
      tokenStartLine = line;
      i += 3;
      col += 3;
      continue;
    }

    if (isPython && ch === "'" && next === "'" && next2 === "'") {
      state = 'triple-single';
      tokenStartLine = line;
      i += 3;
      col += 3;
      continue;
    }

    if (ch === '"') {
      state = 'double-quote';
      tokenStartLine = line;
      i += 1;
      col += 1;
      continue;
    }

    if (ch === "'") {
      // Skip Rust lifetime tokens like 'a or 'static
      if (isRust) {
        const rest = code.slice(i);
        const lifetimeMatch = rest.match(/^'[a-zA-Z_][a-zA-Z0-9_]*(?!')/);
        if (lifetimeMatch) {
          i += lifetimeMatch[0].length;
          col += lifetimeMatch[0].length;
          continue;
        }
      }
      state = 'single-quote';
      tokenStartLine = line;
      i += 1;
      col += 1;
      continue;
    }

    if (ch === '`' && !isPowerShell) {
      state = 'backtick-quote';
      tokenStartLine = line;
      i += 1;
      col += 1;
      continue;
    }

    if (openToClose[ch]) {
      bracketStack.push({
        char: ch,
        expected: openToClose[ch],
        line,
        col,
      });
    } else if (closeToOpen[ch]) {
      if (bracketStack.length === 0) {
        diagnostics.push({
          line,
          column: col,
          severity: 'error',
          rule: 'bracket-quote',
          messageZh: `多餘的閉合括號 '${ch}'，找不到對應的 '${closeToOpen[ch]}'`,
          messageEn: `Unmatched closing bracket '${ch}' with no matching '${closeToOpen[ch]}'`,
          suggestionZh: `建議刪除此處多餘的 '${ch}'，或在前方補上對應的起始括號 '${closeToOpen[ch]}'。`,
          suggestionEn: `Remove the extra '${ch}' or add a matching '${closeToOpen[ch]}' before it.`,
        });
      } else {
        const top = bracketStack[bracketStack.length - 1];
        if (top.expected === ch) {
          bracketStack.pop();
        } else {
          diagnostics.push({
            line,
            column: col,
            severity: 'error',
            rule: 'bracket-quote',
            messageZh: `括號 '${ch}' 不匹配，第 ${top.line} 行的 '${top.char}' 需要以 '${top.expected}' 閉合`,
            messageEn: `Mismatched bracket '${ch}'; expected '${top.expected}' to close '${top.char}' from line ${top.line}`,
            suggestionZh: `建議將此處的 '${ch}' 改為 '${top.expected}'，或先閉合第 ${top.line} 行的 '${top.char}'。`,
            suggestionEn: `Change '${ch}' to '${top.expected}' or close '${top.char}' from line ${top.line} first.`,
          });
          bracketStack.pop();
        }
      }
    }

    i += 1;
    col += 1;
  }

  if (state === 'block-comment' || state === 'ps-block-comment') {
    const closeToken = state === 'ps-block-comment' ? '#>' : '*/';
    diagnostics.push({
      line: tokenStartLine,
      severity: 'error',
      rule: 'bracket-quote',
      messageZh: `多行區塊註解未閉合`,
      messageEn: `Unclosed multi-line block comment started at line ${tokenStartLine}`,
      suggestionZh: `建議在註解結束處補上 ${closeToken}。`,
      suggestionEn: `Add ${closeToken} at the end of the block comment.`,
      quickFix: {
        labelZh: `補上 ${closeToken}`,
        labelEn: `Append ${closeToken}`,
        kind: 'append-line-suffix',
        replacementText: ` ${closeToken}`,
      },
    });
  } else if (
    state === 'triple-double' ||
    state === 'triple-single' ||
    state === 'backtick-quote' ||
    state === 'single-quote' ||
    state === 'double-quote'
  ) {
    const closeQuote =
      state === 'triple-double'
        ? '"""'
        : state === 'triple-single'
        ? "'''"
        : state === 'backtick-quote'
        ? '`'
        : state === 'single-quote'
        ? "'"
        : '"';
    diagnostics.push({
      line: tokenStartLine,
      severity: 'error',
      rule: 'bracket-quote',
      messageZh: `多行字串或模板引號未閉合（起始於第 ${tokenStartLine} 行）`,
      messageEn: `Unclosed string or template literal started at line ${tokenStartLine}`,
      suggestionZh: `建議在字串結尾補上 ${closeQuote}。`,
      suggestionEn: `Add closing ${closeQuote} at the end of the string literal.`,
      quickFix: {
        labelZh: `補上 ${closeQuote}`,
        labelEn: `Append ${closeQuote}`,
        kind: 'append-line-suffix',
        replacementText: closeQuote,
      },
    });
  }

  while (bracketStack.length > 0) {
    const unclosed = bracketStack.pop()!;
    diagnostics.push({
      line: unclosed.line,
      column: unclosed.col,
      severity: 'error',
      rule: 'bracket-quote',
      messageZh: `括號 '${unclosed.char}' 尚未閉合（缺少 '${unclosed.expected}'）`,
      messageEn: `Unclosed bracket '${unclosed.char}' (missing '${unclosed.expected}')`,
      suggestionZh: `建議在該行或表達式結尾補上閉合括號 '${unclosed.expected}'。`,
      suggestionEn: `Add the missing closing bracket '${unclosed.expected}'.`,
      quickFix: {
        labelZh: `補上 ${unclosed.expected}`,
        labelEn: `Append ${unclosed.expected}`,
        kind: 'append-line-suffix',
        replacementText: unclosed.expected,
      },
    });
  }

  return diagnostics;
}

/**
 * Validates JSON content and resolves the exact line number of any JSON syntax error.
 */
function checkJsonSyntax(jsonText: string, baseLineOffset: number): SyntaxDiagnostic[] {
  if (!jsonText.trim()) return [];
  try {
    JSON.parse(jsonText);
    return [];
  } catch (err: any) {
    const msg = String(err?.message || 'Invalid JSON');
    let errLine = baseLineOffset + 1;
    let hasTrailingComma = false;

    const lines = jsonText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (
        /,\s*[}\]]/.test(lines[i]) ||
        (i < lines.length - 1 && /,\s*$/.test(lines[i]) && /^\s*[}\]]/.test(lines[i + 1]))
      ) {
        errLine = baseLineOffset + i + 1;
        hasTrailingComma = true;
        break;
      }
    }

    if (!hasTrailingComma) {
      const lineMatch = msg.match(/line\s+(\d+)/i);
      const posMatch = msg.match(/position\s+(\d+)/i);
      if (lineMatch) {
        errLine = baseLineOffset + Math.max(1, Number(lineMatch[1]));
      } else if (posMatch) {
        const pos = Math.max(0, Math.min(jsonText.length, Number(posMatch[1])));
        const prefix = jsonText.slice(0, pos);
        errLine = baseLineOffset + prefix.split('\n').length;
      }
    }

    return [
      {
        line: errLine,
        severity: 'error',
        rule: 'json-config',
        messageZh: `JSON 語法錯誤：${msg}`,
        messageEn: `JSON Syntax Error: ${msg}`,
        suggestionZh: hasTrailingComma
          ? `JSON 標準不允許在最後一個屬性後加上尾隨逗號 (,)，建議移除第 ${errLine} 行的尾隨逗號。`
          : `請檢查第 ${errLine} 行附近的鍵名與字串是否使用雙引號 (")、屬性間是否遺漏逗號或括號未對稱。`,
        suggestionEn: hasTrailingComma
          ? `JSON does not allow trailing commas (,); remove the trailing comma on line ${errLine}.`
          : `Check around line ${errLine} for missing double quotes ("), missing commas, or unclosed brackets.`,
        quickFix: hasTrailingComma
          ? {
              labelZh: '移除尾隨逗號',
              labelEn: 'Remove trailing comma',
              kind: 'remove-trailing-comma',
            }
          : undefined,
      },
    ];
  }
}

/**
 * Basic validation for YAML / INI / TOML / ENV configuration files.
 */
function checkConfigSyntax(
  lines: string[],
  ext: string,
  baseLineOffset: number
): SyntaxDiagnostic[] {
  const diagnostics: SyntaxDiagnostic[] = [];
  const lowerExt = ext.toLowerCase();

  if (lowerExt === 'yaml' || lowerExt === 'yml') {
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const lineNum = baseLineOffset + i + 1;
      if (/^\s*\t/.test(ln)) {
        diagnostics.push({
          line: lineNum,
          severity: 'error',
          rule: 'json-config',
          messageZh: `YAML 規範不允許使用 Tab 縮排，請改用空白鍵 (Spaces)`,
          messageEn: `YAML does not allow Tab characters for indentation; use spaces instead`,
          suggestionZh: `建議將第 ${lineNum} 行開頭的 Tab 縮排替換為 2 個空白鍵 (Spaces)。`,
          suggestionEn: `Replace leading Tab characters on line ${lineNum} with 2 spaces.`,
          quickFix: {
            labelZh: '將 Tab 轉為空白',
            labelEn: 'Convert Tabs to Spaces',
            kind: 'tabs-to-spaces',
          },
        });
      }
    }
  } else if (['ini', 'toml', 'cfg', 'conf', 'env'].includes(lowerExt)) {
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();
      const lineNum = baseLineOffset + i + 1;
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;

      if (trimmed.startsWith('[')) {
        if (lowerExt === 'env') {
          diagnostics.push({
            line: lineNum,
            severity: 'warning',
            rule: 'json-config',
            messageZh: `.env 檔案不支援區段標頭語法 ${trimmed}`,
            messageEn: `Section headers like ${trimmed} are not valid in .env files`,
            suggestionZh: `建議將此區段標頭改為以 # 開頭的註解（如 # ${trimmed}）。`,
            suggestionEn: `Convert this section header into a comment starting with # (e.g. # ${trimmed}).`,
          });
        } else if (!trimmed.endsWith(']')) {
          diagnostics.push({
            line: lineNum,
            severity: 'error',
            rule: 'json-config',
            messageZh: `區段標頭缺少閉合中括號 ']'`,
            messageEn: `Unclosed section header (missing ']')`,
            suggestionZh: `建議在本行區段標頭結尾補上 ']'。`,
            suggestionEn: `Add a closing ']' at the end of the section header.`,
            quickFix: {
              labelZh: "補上 ']'",
              labelEn: "Append ']'",
              kind: 'append-line-suffix',
              replacementText: ']',
            },
          });
        }
        continue;
      }

      if (!trimmed.includes('=') && lowerExt !== 'toml') {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          rule: 'json-config',
          messageZh: `設定行缺少 '=' 鍵值賦值符號`,
          messageEn: `Configuration line is missing '=' key-value assignment`,
          suggestionZh: `建議改為 KEY=VALUE 格式，或於行首加上 # 轉為註解。`,
          suggestionEn: `Use KEY=VALUE format or prefix the line with # to make it a comment.`,
        });
      }
    }
  }

  return diagnostics;
}

/**
 * Main entry point: validates a document's syntax offline based on its file extension.
 */
export function validateDocumentSyntax(
  content: string,
  fileName: string
): SyntaxDiagnostic[] {
  if (!content) return [];

  // Normalize Windows CRLF (\r\n) to LF (\n) before line-based syntax scanning
  const normalizedContent = content.replace(/\r\n?/g, '\n');
  const lines = normalizedContent.split('\n');
  const lowerName = (fileName || '').toLowerCase();
  const ext = lowerName.startsWith('.env')
    ? 'env'
    : (lowerName.split('.').pop() || '').toLowerCase();
  const isMarkdown = !ext || ['md', 'markdown', 'mdx'].includes(ext);

  // 1. Standalone JSON
  if (ext === 'json') {
    return checkJsonSyntax(normalizedContent, 0);
  }

  // 2. Standalone YAML / INI / TOML / ENV
  if (['yaml', 'yml', 'ini', 'toml', 'cfg', 'conf', 'env'].includes(ext)) {
    return checkConfigSyntax(lines, ext, 0);
  }

  // 3. Standalone HTML / XML / SVG
  if (['html', 'htm', 'xml', 'svg'].includes(ext)) {
    const isCaseSensitive = ext === 'xml' || ext === 'svg';
    return checkHtmlXmlTags(lines, 0, isCaseSensitive, false);
  }

  // 4. Standalone JSX / TSX (check both brackets/quotes and JSX tags)
  if (ext === 'jsx' || ext === 'tsx') {
    return [
      ...checkCodeBracketsAndQuotes(normalizedContent, ext, 0),
      ...checkHtmlXmlTags(lines, 0, true, false),
    ].sort((a, b) => a.line - b.line);
  }

  // 5. Standalone Programming Code files
  if (CODE_BRACKET_EXTS.has(ext)) {
    return checkCodeBracketsAndQuotes(normalizedContent, ext, 0);
  }

  // 6. Markdown Document (.md / .markdown / .mdx)
  if (isMarkdown) {
    const diagnostics: SyntaxDiagnostic[] = [];
    const proseLines: string[] = [];

    let inFence = false;
    let fenceChar = '';
    let fenceLen = 0;
    let fenceInfo = '';
    let fenceStartLine = 1;
    let fenceLines: string[] = [];

    let inMathBlock = false;
    let mathStartLine = 1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;
      const trimmed = line.trim();

      const fenceMatch = line.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
      if (fenceMatch) {
        const marker = fenceMatch[2];
        const info = (fenceMatch[3] || '').trim();
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
          fenceInfo = info.split(/\s+/)[0].toLowerCase();
          fenceStartLine = lineNum;
          fenceLines = [];
          proseLines.push('');
          continue;
        } else if (
          marker[0] === fenceChar &&
          marker.length >= fenceLen &&
          info === ''
        ) {
          // Validate completed fenced block
          const blockText = fenceLines.join('\n');
          if (fenceInfo === 'json') {
            diagnostics.push(...checkJsonSyntax(blockText, fenceStartLine));
          } else if (['yaml', 'yml', 'ini', 'toml', 'env'].includes(fenceInfo)) {
            diagnostics.push(
              ...checkConfigSyntax(fenceLines, fenceInfo, fenceStartLine)
            );
          } else if (HTML_FENCE_LANGS.has(fenceInfo)) {
            diagnostics.push(
              ...checkHtmlXmlTags(
                fenceLines,
                fenceStartLine,
                fenceInfo === 'xml' || fenceInfo === 'svg',
                false
              )
            );
          } else if (CODE_FENCE_LANGS.has(fenceInfo)) {
            diagnostics.push(
              ...checkCodeBracketsAndQuotes(blockText, fenceInfo, fenceStartLine)
            );
          }

          inFence = false;
          fenceChar = '';
          fenceLen = 0;
          fenceInfo = '';
          fenceLines = [];
          proseLines.push('');
          continue;
        }
      }

      if (inFence) {
        fenceLines.push(line);
        proseLines.push('');
        continue;
      }

      // Check $$ math block balance outside code fences
      if (trimmed.startsWith('$$')) {
        if (trimmed === '$$' || !trimmed.slice(2).includes('$$')) {
          if (!inMathBlock) {
            inMathBlock = true;
            mathStartLine = lineNum;
          } else {
            inMathBlock = false;
          }
        }
        proseLines.push('');
        continue;
      }

      if (inMathBlock) {
        if (trimmed.endsWith('$$')) {
          inMathBlock = false;
        }
        proseLines.push('');
        continue;
      }

      proseLines.push(line);
    }

    if (inFence) {
      const closingFenceStr = fenceChar.repeat(fenceLen);
      diagnostics.push({
        line: fenceStartLine,
        severity: 'error',
        rule: 'markdown-fence',
        messageZh: `Markdown 程式碼或輪播區塊 (${closingFenceStr}${fenceInfo}) 尚未閉合`,
        messageEn: `Unclosed Markdown code/carousel fence (${closingFenceStr}${fenceInfo}) opened at line ${fenceStartLine}`,
        suggestionZh: `建議在該區塊結束處新增一行 ${closingFenceStr} 以關閉圍欄。`,
        suggestionEn: `Add a closing ${closingFenceStr} line at the end of the block.`,
        quickFix: {
          labelZh: `補上閉合 ${closingFenceStr}`,
          labelEn: `Append ${closingFenceStr}`,
          kind: 'append-fence',
          replacementText: closingFenceStr,
        },
      });
    }

    if (inMathBlock) {
      diagnostics.push({
        line: mathStartLine,
        severity: 'error',
        rule: 'markdown-fence',
        messageZh: `KaTeX 數學公式區塊 ($$) 尚未閉合（起始於第 ${mathStartLine} 行）`,
        messageEn: `Unclosed KaTeX display math block ($$) opened at line ${mathStartLine}`,
        suggestionZh: `建議在數學公式結尾新增一行 $$ 以完成閉合。`,
        suggestionEn: `Add a closing $$ line at the end of the display math block.`,
        quickFix: {
          labelZh: '補上閉合 $$',
          labelEn: 'Append $$',
          kind: 'append-fence',
          replacementText: '$$',
        },
      });
    }

    // Check inline/block HTML tags in Markdown prose lines
    diagnostics.push(...checkHtmlXmlTags(proseLines, 0, false, true));

    return diagnostics.sort((a, b) => a.line - b.line);
  }

  return [];
}

/**
 * Returns a human-readable language badge label for the StatusBar.
 */
export function getDocumentLanguageLabel(
  fileName: string,
  fallbackPlainLabel: string,
  fallbackMdLabel: string
): string {
  const lower = (fileName || '').toLowerCase();
  if (lower.startsWith('.env')) return 'ENV';
  const ext = (lower.split('.').pop() || '').toLowerCase();
  const map: Record<string, string> = {
    md: fallbackMdLabel,
    markdown: fallbackMdLabel,
    mdx: 'MDX',
    html: 'HTML',
    htm: 'HTML',
    xml: 'XML',
    svg: 'SVG',
    css: 'CSS',
    scss: 'SCSS',
    js: 'JavaScript',
    jsx: 'JSX',
    ts: 'TypeScript',
    tsx: 'TSX',
    py: 'Python',
    json: 'JSON',
    yaml: 'YAML',
    yml: 'YAML',
    toml: 'TOML',
    ini: 'INI',
    cfg: 'INI',
    conf: 'CONF',
    env: 'ENV',
    sql: 'SQL',
    ps1: 'PowerShell',
    sh: 'Shell',
    bash: 'Bash',
    bat: 'Batch',
    cmd: 'Batch',
    c: 'C',
    h: 'C/C++ Header',
    cpp: 'C++',
    hpp: 'C++ Header',
    cs: 'C#',
    java: 'Java',
    go: 'Go',
    rs: 'Rust',
    rb: 'Ruby',
    php: 'PHP',
  };
  return map[ext] || (HTML_EXTS.has(ext) ? ext.toUpperCase() : fallbackPlainLabel);
}
