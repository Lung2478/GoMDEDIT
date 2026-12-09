export interface ClipboardPasteInput {
  plainText: string;
  htmlText: string;
  hasImage: boolean;
  isPlainTextFile: boolean;
}

export interface ClipboardPasteDecision {
  kind: 'image' | 'markdown-table' | 'native-text';
  textToInsert?: string;
}

const NAMED_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&#160;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
};

/**
 * Decodes common HTML entities (&nbsp;, &amp;, &lt;, &gt;, numeric entities)
 * inside clipboard HTML fragments.
 */
export function decodeHtmlEntities(input: string): string {
  if (!input || !input.includes('&')) return input;
  return input
    .replace(/&(nbsp|#160|amp|lt|gt|quot|apos|#39);/gi, (match) => {
      const lower = match.toLowerCase();
      return NAMED_ENTITIES[lower] ?? match;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    });
}

/**
 * Sanitizes a raw cell string for safe inclusion inside a GFM Markdown table cell:
 * - Normalizes whitespace and converts internal line breaks into <br>
 * - Escapes pipe characters (|) as \| so table columns never break
 */
export function sanitizeMarkdownTableCell(rawCell: string): string {
  if (!rawCell) return '';
  const normalizedLines = rawCell
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length > 0);

  if (normalizedLines.length === 0) return '';

  const joined = normalizedLines.join('<br>');
  return joined.replace(/\\?\|/g, '\\|');
}

/**
 * Cleans the inner HTML of a <td> or <th> element into plain text while preserving
 * explicit multi-line breaks (<br>, </p><p>, </div><div>, </li><li>).
 */
function extractCellTextFromInnerHtml(innerHtml: string): string {
  if (!innerHtml) return '';
  const withLineBreaks = innerHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script|head)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return decodeHtmlEntities(withLineBreaks).trim();
}

/**
 * Extracts a 2D cell matrix from clipboard text/html if it contains a <table> element
 * (such as tables copied from MS Excel, MS Word, OneNote, Outlook, or web pages).
 */
export function extractTableFromHtml(html: string): string[][] | null {
  if (!html || !/<table[\s>]/i.test(html)) {
    return null;
  }

  // Strip comments, <head>, <style>, and <script> blocks produced by MS Office
  const cleanedHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(head|style|script)[^>]*>[\s\S]*?<\/\1>/gi, '');

  const tableMatch = cleanedHtml.match(/<table[\s>][\s\S]*?<\/table>/i);
  const tableHtml = tableMatch ? tableMatch[0] : cleanedHtml;

  const rows: string[][] = [];
  const trRegex = /<tr(?:\s[^>]*)?>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(tableHtml)) !== null) {
    const rowHtml = trMatch[1];
    const rowCells: string[] = [];
    const cellRegex = /<(td|th)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
      const attrs = cellMatch[2] || '';
      const cellInner = cellMatch[3] || '';
      const cellText = extractCellTextFromInnerHtml(cellInner);
      rowCells.push(cellText);

      const colspanMatch = attrs.match(/\bcolspan\s*=\s*["']?(\d+)["']?/i);
      if (colspanMatch) {
        const span = Math.min(20, Math.max(1, Number.parseInt(colspanMatch[1], 10) || 1));
        for (let k = 1; k < span; k++) {
          rowCells.push('');
        }
      }
    }

    if (rowCells.length > 0) {
      rows.push(rowCells);
    }
  }

  return rows.length > 0 ? rows : null;
}

/**
 * Parses RFC-4180 / Excel Tab-Separated Values (TSV) text into a 2D array,
 * supporting quoted multi-line cells (e.g. "Line 1\nLine 2"\tCol2).
 * Returns null if the text is not a consistent tab-delimited table or looks like indented code.
 */
export function extractTableFromTsv(plainText: string): string[][] | null {
  if (!plainText || !plainText.includes('\t')) {
    return null;
  }

  const normalized = plainText.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  if (!normalized.trim()) {
    return null;
  }

  // Parse TSV character-by-character to handle Excel quoted cells containing internal newlines
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"' && currentCell.length === 0) {
        inQuotes = true;
      } else if (ch === '\t') {
        currentRow.push(currentCell);
        currentCell = '';
      } else if (ch === '\n') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }
  currentRow.push(currentCell);
  rows.push(currentRow);

  if (rows.length === 0) {
    return null;
  }

  const colCount = rows[0].length;
  if (colCount < 2) {
    return null;
  }

  // Every row in a valid TSV clipboard selection must have the same column count (>= 2)
  for (const r of rows) {
    if (r.length !== colCount) {
      return null;
    }
  }

  // Guard against tab-indented source code (where the first column is always empty due to leading \t)
  const hasNonEmptyFirstCol = rows.some((r) => r[0].trim().length > 0);
  if (!hasNonEmptyFirstCol) {
    return null;
  }

  return rows;
}

/**
 * Formats a 2D cell matrix into a GFM Markdown table string.
 * Enforces the user rule: only convert when there are >= 2 cells (multi-column or multi-row)
 * and at least one cell is non-empty. A 1x1 single cell returns null.
 */
export function formatMatrixAsMarkdownTable(rows: string[][]): string | null {
  if (!rows || rows.length === 0) {
    return null;
  }

  const maxCols = rows.reduce((max, r) => Math.max(max, r.length), 0);
  if (maxCols === 0) {
    return null;
  }

  const totalCells = rows.length * maxCols;
  // Single cell (1x1) must remain plain text
  if (totalCells < 2) {
    return null;
  }

  const sanitizedRows = rows.map((row) => {
    const padded: string[] = [];
    for (let c = 0; c < maxCols; c++) {
      padded.push(sanitizeMarkdownTableCell(row[c] ?? ''));
    }
    return padded;
  });

  const hasAnyContent = sanitizedRows.some((r) => r.some((cell) => cell.length > 0));
  if (!hasAnyContent) {
    return null;
  }

  const formatRow = (cells: string[]): string => `| ${cells.join(' | ')} |`;
  const headerLine = formatRow(sanitizedRows[0]);
  const separatorLine = `| ${Array.from({ length: maxCols }, () => '---').join(' | ')} |`;
  const bodyLines = sanitizedRows.slice(1).map(formatRow);

  return [headerLine, separatorLine, ...bodyLines].join('\n');
}

/**
 * Determines how GoMDEDIT should handle a Ctrl+V paste event:
 * 1. If the clipboard contains text (plainText or HTML table), NEVER treat accompanying
 *    MS Office bitmap snapshots as an image paste.
 * 2. If editing a Markdown file (!isPlainTextFile) and the clipboard contains a 2+ cell
 *    table (HTML <table> or TSV), convert it to a GFM Markdown table.
 * 3. Only when the clipboard has NO text and contains an image/* item (e.g., Win+Shift+S
 *    screenshot, copied image file, or textless Office chart/shape), save to ./assets/.
 */
export function resolveClipboardPasteAction(
  input: ClipboardPasteInput
): ClipboardPasteDecision {
  const plainText = input.plainText ?? '';
  const htmlText = input.htmlText ?? '';
  const hasText = plainText.trim().length > 0;

  if (!input.isPlainTextFile) {
    const htmlMatrix = extractTableFromHtml(htmlText);
    if (htmlMatrix) {
      const mdTable = formatMatrixAsMarkdownTable(htmlMatrix);
      if (mdTable) {
        return { kind: 'markdown-table', textToInsert: mdTable };
      }
    }

    if (hasText) {
      const tsvMatrix = extractTableFromTsv(plainText);
      if (tsvMatrix) {
        const mdTable = formatMatrixAsMarkdownTable(tsvMatrix);
        if (mdTable) {
          return { kind: 'markdown-table', textToInsert: mdTable };
        }
      }
    }
  }

  if (hasText) {
    return { kind: 'native-text' };
  }

  if (input.hasImage) {
    return { kind: 'image' };
  }

  return { kind: 'native-text' };
}

/**
 * Inserts a Markdown table block cleanly at the current textarea selection,
 * ensuring proper surrounding newlines so the Markdown parser recognizes the table block.
 */
export function insertMarkdownTableAtSelection(
  currentContent: string,
  selectionStart: number,
  selectionEnd: number,
  mdTable: string
): { nextContent: string; nextCursorPos: number } {
  const before = currentContent.slice(0, selectionStart);
  const after = currentContent.slice(selectionEnd);

  let prefix = '';
  if (before.length > 0) {
    if (/\r?\n\s*\r?\n$/.test(before)) {
      prefix = '';
    } else if (/\r?\n$/.test(before)) {
      prefix = '\n';
    } else {
      prefix = '\n\n';
    }
  }

  let suffix = '';
  if (after.length > 0) {
    if (/^\r?\n\s*\r?\n/.test(after)) {
      suffix = '';
    } else if (/^\r?\n/.test(after)) {
      suffix = '\n';
    } else {
      suffix = '\n\n';
    }
  }

  const inserted = `${prefix}${mdTable}${suffix}`;
  const nextContent = `${before}${inserted}${after}`;
  const nextCursorPos = before.length + prefix.length + mdTable.length;

  return { nextContent, nextCursorPos };
}
