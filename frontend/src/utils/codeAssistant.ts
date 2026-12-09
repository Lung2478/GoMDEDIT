import React from 'react';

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

const OPEN_TO_CLOSE: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
  '"': '"',
  "'": "'",
  '`': '`',
};

const CLOSE_CHARS = new Set([')', ']', '}', '"', "'", '`']);

const MARKUP_CAPABLE_EXTS = new Set([
  '',
  'md',
  'markdown',
  'mdx',
  'html',
  'htm',
  'xml',
  'svg',
  'jsx',
  'tsx',
  'php',
]);

const MARKUP_FENCE_LANGS = new Set(['', 'html', 'htm', 'xml', 'svg', 'jsx', 'tsx', 'markdown', 'md']);

export interface CodeKeyDownOptions {
  e: React.KeyboardEvent<HTMLTextAreaElement>;
  value: string;
  fileName: string;
  onApplyEdit: (nextValue: string, selectionStart: number, selectionEnd?: number) => void;
}

/**
 * Checks if cursor in a Markdown document is currently inside a non-HTML/XML fenced code block.
 */
function isInNonMarkupMarkdownFence(textBeforeCursor: string): boolean {
  const lines = textBeforeCursor.split('\n');
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let fenceLang = '';

  for (const line of lines) {
    const m = line.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
    if (m) {
      const marker = m[2];
      const info = (m[3] || '').trim();
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
        fenceLang = info.split(/\s+/)[0].toLowerCase();
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && info === '') {
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
        fenceLang = '';
      }
    }
  }

  if (!inFence) return false;
  return !MARKUP_FENCE_LANGS.has(fenceLang);
}

/**
 * Smart keyboard assistant for GoMDEDIT textareas (Source Mode, Split View, and Live Inline Block Editor).
 * Handles:
 * 1. Tab / Shift+Tab single-line & multi-line block indentation (2 spaces)
 * 2. Auto-closing symmetrical HTML/XML tags (<tag> -> <tag>|</tag>)
 * 3. Auto-closing brackets & quotes (), [], {}, "", '', `` and selection wrapping
 * 4. Smart Backspace on empty bracket/quote pairs
 * 5. Smart Enter auto-indentation and {|}, <tag>|</tag> 3-line expansion
 */
export function handleCodeEditorKeyDown({
  e,
  value,
  fileName,
  onApplyEdit,
}: CodeKeyDownOptions): boolean {
  const el = e.currentTarget;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const hasSelection = start !== end;
  const ext = ((fileName || '').split('.').pop() || '').toLowerCase();
  const isMarkdown = !ext || ['md', 'markdown', 'mdx'].includes(ext);

  // 1. Tab / Shift + Tab (Single-line & Multi-line Block Indent / Outdent)
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();

    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const selectedText = value.slice(start, end);
    const isMultiLine = selectedText.includes('\n');

    if (!e.shiftKey && !isMultiLine) {
      const nextValue = value.slice(0, start) + '  ' + value.slice(end);
      onApplyEdit(nextValue, start + 2, start + 2);
      return true;
    }

    // Multi-line Tab or Shift+Tab (single or multi-line outdent)
    let blockEnd = end;
    if (isMultiLine && end > start && value[end - 1] === '\n') {
      blockEnd = end - 1;
    }
    const lineEndIdx = value.indexOf('\n', blockEnd);
    const fullBlockEnd = lineEndIdx === -1 ? value.length : lineEndIdx;

    const blockText = value.slice(lineStart, fullBlockEnd);
    const blockLines = blockText.split('\n');

    if (!e.shiftKey) {
      const indentedLines = blockLines.map((ln) => '  ' + ln);
      const replaced = indentedLines.join('\n');
      const nextValue = value.slice(0, lineStart) + replaced + value.slice(fullBlockEnd);
      const nextStart = start + 2;
      const nextEnd = end + blockLines.length * 2;
      onApplyEdit(nextValue, nextStart, nextEnd);
      return true;
    } else {
      let firstLineRemoved = 0;
      let totalRemoved = 0;
      const outdentedLines = blockLines.map((ln, idx) => {
        let removed = 0;
        let updated = ln;
        if (ln.startsWith('  ')) {
          updated = ln.slice(2);
          removed = 2;
        } else if (ln.startsWith(' ') || ln.startsWith('\t')) {
          updated = ln.slice(1);
          removed = 1;
        }
        if (idx === 0) firstLineRemoved = removed;
        totalRemoved += removed;
        return updated;
      });

      if (totalRemoved === 0) return true;
      const replaced = outdentedLines.join('\n');
      const nextValue = value.slice(0, lineStart) + replaced + value.slice(fullBlockEnd);
      const nextStart = Math.max(lineStart, start - firstLineRemoved);
      const nextEnd = Math.max(nextStart, end - totalRemoved);
      onApplyEdit(nextValue, nextStart, hasSelection ? nextEnd : nextStart);
      return true;
    }
  }

  if (e.ctrlKey || e.altKey || e.metaKey) {
    return false;
  }

  // 2. Auto-closing symmetrical HTML / XML tags when typing '>'
  if (e.key === '>' && !hasSelection && MARKUP_CAPABLE_EXTS.has(ext)) {
    const beforeCursor = value.slice(0, start);
    if (!isMarkdown || !isInNonMarkupMarkdownFence(beforeCursor)) {
      const tailWindow = beforeCursor.slice(-300);
      const tagMatch = tailWindow.match(
        /(^|[^a-zA-Z0-9_$])<([a-zA-Z][a-zA-Z0-9:-]*)(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?$/
      );
      if (tagMatch && !tailWindow.endsWith('/')) {
        const rawTagName = tagMatch[2];
        const lowerTag = rawTagName.toLowerCase();
        const isXmlOrSvg = ext === 'xml' || ext === 'svg';

        if (isXmlOrSvg || !HTML_VOID_TAGS.has(lowerTag)) {
          const afterCursorLine = value.slice(start, start + rawTagName.length + 10);
          if (!afterCursorLine.startsWith(`</${rawTagName}>`)) {
            e.preventDefault();
            const insertion = `></${rawTagName}>`;
            const nextValue = value.slice(0, start) + insertion + value.slice(end);
            onApplyEdit(nextValue, start + 1, start + 1);
            return true;
          }
        }
      }
    }
  }

  // 3. Selection Wrapping with Brackets or Quotes
  if (hasSelection && OPEN_TO_CLOSE[e.key]) {
    e.preventDefault();
    const closeChar = OPEN_TO_CLOSE[e.key];
    const selected = value.slice(start, end);
    const nextValue =
      value.slice(0, start) + e.key + selected + closeChar + value.slice(end);
    onApplyEdit(nextValue, start + 1, end + 1);
    return true;
  }

  // 4. Skip-Over Closing Bracket / Quote if already next character
  if (!hasSelection && CLOSE_CHARS.has(e.key)) {
    const nextChar = value[start] || '';
    const prevChar = value[start - 1] || '';
    if (nextChar === e.key && prevChar !== '\\') {
      // Allow typing triple backticks ``` in Markdown without skipping
      if (e.key === '`' && prevChar === '`') {
        return false;
      }
      // If e.key is a quote ('"', "'", '`'), only skip if we are closing an existing pair
      e.preventDefault();
      onApplyEdit(value, start + 1, start + 1);
      return true;
    }
  }

  // 5. Auto-Insert Closing Bracket / Quote Pair
  if (!hasSelection && OPEN_TO_CLOSE[e.key]) {
    const closeChar = OPEN_TO_CLOSE[e.key];
    const prevChar = value[start - 1] || '';
    const nextChar = value[start] || '';

    const canAutoCloseNext =
      nextChar === '' || /[\s)\]>},;:]/.test(nextChar);

    if (canAutoCloseNext && prevChar !== '\\') {
      const isQuote = e.key === '"' || e.key === "'" || e.key === '`';
      if (isQuote) {
        // Avoid auto-closing apostrophes inside words (e.g., don't) or Markdown fences ```
        if (/[a-zA-Z0-9_$]/.test(prevChar)) {
          return false;
        }
        if (e.key === '`' && (prevChar === '`' || nextChar === '`')) {
          return false;
        }
      }

      e.preventDefault();
      const nextValue = value.slice(0, start) + e.key + closeChar + value.slice(end);
      onApplyEdit(nextValue, start + 1, start + 1);
      return true;
    }
  }

  // 6. Smart Backspace on Empty Pair (|), [|], {|}, "|", '|', `|`
  if (e.key === 'Backspace' && !hasSelection && start > 0) {
    const prevChar = value[start - 1];
    const nextChar = value[start] || '';
    if (OPEN_TO_CLOSE[prevChar] && OPEN_TO_CLOSE[prevChar] === nextChar) {
      e.preventDefault();
      const nextValue = value.slice(0, start - 1) + value.slice(start + 1);
      onApplyEdit(nextValue, start - 1, start - 1);
      return true;
    }
  }

  // 7. Smart Enter Auto-Indentation & Block Expansion
  if (e.key === 'Enter' && !e.shiftKey) {
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineBeforeCursor = value.slice(lineStart, start);
    const lineEndIdx = value.indexOf('\n', end);
    const lineAfterCursor = value.slice(
      end,
      lineEndIdx === -1 ? value.length : lineEndIdx
    );
    const baseIndent = (lineBeforeCursor.match(/^([ \t]*)/) || ['', ''])[1];

    // 7a. Expand {|}, [|], (|) into 3 lines
    const lastBefore = lineBeforeCursor.trimEnd().slice(-1);
    const firstAfter = lineAfterCursor.trimStart()[0] || '';
    if (
      (lastBefore === '{' && firstAfter === '}') ||
      (lastBefore === '[' && firstAfter === ']') ||
      (lastBefore === '(' && firstAfter === ')')
    ) {
      e.preventDefault();
      const middleIndent = baseIndent + '  ';
      const insertion = `\n${middleIndent}\n${baseIndent}`;
      const nextValue = value.slice(0, start) + insertion + value.slice(end);
      const newCursor = start + 1 + middleIndent.length;
      onApplyEdit(nextValue, newCursor, newCursor);
      return true;
    }

    // 7b. Expand <tag>|</tag> into 3 indented lines
    const openTagEndMatch = lineBeforeCursor.match(
      /<([a-zA-Z][a-zA-Z0-9:-]*)(?:\s+[^<>]*)?>$/
    );
    const closeTagStartMatch = lineAfterCursor.match(
      /^<\/([a-zA-Z][a-zA-Z0-9:-]*)\s*>/
    );
    if (
      openTagEndMatch &&
      closeTagStartMatch &&
      openTagEndMatch[1].toLowerCase() === closeTagStartMatch[1].toLowerCase()
    ) {
      e.preventDefault();
      const middleIndent = baseIndent + '  ';
      const insertion = `\n${middleIndent}\n${baseIndent}`;
      const nextValue = value.slice(0, start) + insertion + value.slice(end);
      const newCursor = start + 1 + middleIndent.length;
      onApplyEdit(nextValue, newCursor, newCursor);
      return true;
    }

    // 7c. Increase indent after opening brace/bracket or Python/YAML colon or opening HTML tag
    const trimmedBefore = lineBeforeCursor.trimEnd();
    const endsWithBlockOpener =
      /[{[(]$/.test(trimmedBefore) ||
      (['py', 'yaml', 'yml'].includes(ext) && /:$/.test(trimmedBefore)) ||
      (openTagEndMatch &&
        !trimmedBefore.endsWith('/>') &&
        !HTML_VOID_TAGS.has(openTagEndMatch[1].toLowerCase()));

    if (endsWithBlockOpener) {
      e.preventDefault();
      const nextIndent = baseIndent + '  ';
      const insertion = `\n${nextIndent}`;
      const nextValue = value.slice(0, start) + insertion + value.slice(end);
      const newCursor = start + insertion.length;
      onApplyEdit(nextValue, newCursor, newCursor);
      return true;
    }

    // 7d. Preserve current line's leading indentation
    if (baseIndent.length > 0) {
      e.preventDefault();
      const insertion = `\n${baseIndent}`;
      const nextValue = value.slice(0, start) + insertion + value.slice(end);
      const newCursor = start + insertion.length;
      onApplyEdit(nextValue, newCursor, newCursor);
      return true;
    }
  }

  return false;
}

/**
 * Formats HTML / XML / SVG tag hierarchy with 2-space indentation.
 */
function formatHtmlXmlContent(raw: string): string {
  // Put adjacent tags >< on separate lines when appropriate
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/>\s*\n\s*</g, '>\n<');

  const rawLines = normalized.split('\n');
  let indentLevel = 0;
  const formattedLines: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      formattedLines.push('');
      continue;
    }

    // Check if line starts with a closing tag </tag>
    const startsWithClose = /^<\/[a-zA-Z][a-zA-Z0-9:-]*\s*>/.test(trimmed);
    if (startsWithClose) {
      indentLevel = Math.max(0, indentLevel - 1);
    }

    const indent = '  '.repeat(indentLevel);
    formattedLines.push(indent + trimmed);

    // Count net open vs close tags on this line (excluding void and self-closing tags)
    const tagTokens =
      trimmed.match(
        /<\/?([a-zA-Z][a-zA-Z0-9:-]*)(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?\s*\/?>/g
      ) || [];

    let netDelta = 0;
    for (const tok of tagTokens) {
      if (tok.startsWith('<!') || tok.startsWith('<?') || tok.endsWith('/>')) {
        continue;
      }
      const nameMatch = tok.match(/^<\/?([a-zA-Z][a-zA-Z0-9:-]*)/);
      if (!nameMatch) continue;
      const tagName = nameMatch[1].toLowerCase();
      if (HTML_VOID_TAGS.has(tagName)) continue;

      if (tok.startsWith('</')) {
        netDelta -= 1;
      } else {
        netDelta += 1;
      }
    }

    if (startsWithClose) {
      netDelta += 1; // already decremented before pushing line
    }
    indentLevel = Math.max(0, indentLevel + netDelta);
  }

  return formattedLines.join('\n');
}

/**
 * Formats brace-based code (JS/TS/CSS/C/C++/C#/Java/Go/Rust/PHP/PowerShell) with 2-space indentation.
 */
function formatBraceCodeContent(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let indentLevel = 0;
  let inBlockComment = false;
  const result: string[] = [];

  for (const line of lines) {
    const trimmedRight = line.replace(/[ \t]+$/, '');
    const trimmed = trimmedRight.trim();

    if (!trimmed) {
      result.push('');
      continue;
    }

    if (inBlockComment) {
      result.push('  '.repeat(indentLevel) + ' ' + trimmed);
      if (trimmed.includes('*/')) {
        inBlockComment = false;
      }
      continue;
    }

    if (trimmed.startsWith('/*') && !trimmed.includes('*/')) {
      result.push('  '.repeat(indentLevel) + trimmed);
      inBlockComment = true;
      continue;
    }

    // Dedent before line if it starts with closing brace/bracket
    const leadingCloseMatch = trimmed.match(/^([}\])]+)/);
    if (leadingCloseMatch) {
      indentLevel = Math.max(0, indentLevel - leadingCloseMatch[1].length);
    }

    result.push('  '.repeat(indentLevel) + trimmed);

    // Strip strings and line comments before counting net braces
    const codeOnly = trimmed
      .replace(/\/\/.*$/, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/'(?:\\.|[^'\\])*'/g, "''")
      .replace(/`(?:\\.|[^`\\])*`/g, '``');

    let netDelta = 0;
    for (let i = 0; i < codeOnly.length; i++) {
      const ch = codeOnly[i];
      if (ch === '{' || ch === '[' || ch === '(') netDelta += 1;
      else if (ch === '}' || ch === ']' || ch === ')') netDelta -= 1;
    }

    if (leadingCloseMatch) {
      netDelta += leadingCloseMatch[1].length;
    }

    indentLevel = Math.max(0, indentLevel + netDelta);
  }

  return result.join('\n');
}

/**
 * One-click auto-formatter (Shift + Alt + F) for JSON, HTML/XML/SVG, Code, and Markdown documents.
 */
export function formatDocumentContent(
  content: string,
  fileName: string
): { formatted: string; changed: boolean } {
  if (!content.trim()) {
    return { formatted: content, changed: false };
  }

  const ext = ((fileName || '').split('.').pop() || '').toLowerCase();
  const isMarkdown = !ext || ['md', 'markdown', 'mdx'].includes(ext);

  let formatted = content;

  if (ext === 'json') {
    try {
      const parsed = JSON.parse(content);
      formatted = JSON.stringify(parsed, null, 2) + '\n';
    } catch {
      formatted = formatBraceCodeContent(content);
    }
  } else if (['html', 'htm', 'xml', 'svg'].includes(ext)) {
    formatted = formatHtmlXmlContent(content);
  } else if (
    [
      'js',
      'jsx',
      'ts',
      'tsx',
      'css',
      'scss',
      'c',
      'cpp',
      'h',
      'hpp',
      'cs',
      'java',
      'go',
      'rs',
      'php',
      'ps1',
    ].includes(ext)
  ) {
    formatted = formatBraceCodeContent(content);
  } else if (isMarkdown) {
    // Format embedded fenced code blocks inside Markdown
    const lines = content.replace(/\r\n/g, '\n').split('\n');
    const outLines: string[] = [];
    let inFence = false;
    let fenceChar = '';
    let fenceLen = 0;
    let fenceLang = '';
    let fenceBuf: string[] = [];

    for (const line of lines) {
      const m = line.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
      if (m) {
        const marker = m[2];
        const info = (m[3] || '').trim();
        if (!inFence) {
          inFence = true;
          fenceChar = marker[0];
          fenceLen = marker.length;
          fenceLang = info.split(/\s+/)[0].toLowerCase();
          fenceBuf = [];
          outLines.push(line.replace(/[ \t]+$/, ''));
          continue;
        } else if (marker[0] === fenceChar && marker.length >= fenceLen && info === '') {
          const rawBlock = fenceBuf.join('\n');
          let formattedBlock = rawBlock;
          if (fenceLang === 'json') {
            try {
              formattedBlock = JSON.stringify(JSON.parse(rawBlock), null, 2);
            } catch {
              formattedBlock = formatBraceCodeContent(rawBlock);
            }
          } else if (['html', 'htm', 'xml', 'svg'].includes(fenceLang)) {
            formattedBlock = formatHtmlXmlContent(rawBlock);
          } else if (
            [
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
              'cs',
              'csharp',
              'java',
              'go',
              'rs',
              'rust',
              'php',
            ].includes(fenceLang)
          ) {
            formattedBlock = formatBraceCodeContent(rawBlock);
          }
          outLines.push(...formattedBlock.split('\n'));
          outLines.push(line.replace(/[ \t]+$/, ''));
          inFence = false;
          fenceChar = '';
          fenceLen = 0;
          fenceLang = '';
          fenceBuf = [];
          continue;
        }
      }

      if (inFence) {
        fenceBuf.push(line);
      } else {
        outLines.push(line);
      }
    }

    if (inFence && fenceBuf.length > 0) {
      outLines.push(...fenceBuf);
    }

    formatted = outLines.join('\n');
  } else {
    // Normalize trailing spaces and tabs for other plain text / config files
    formatted = content
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((ln) => ln.replace(/\t/g, '  ').replace(/[ \t]+$/, ''))
      .join('\n');
  }

  return {
    formatted,
    changed: formatted !== content,
  };
}
