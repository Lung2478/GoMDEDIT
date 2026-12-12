import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import katex from 'katex';
import { MarkdownBlock, OutlineItem } from '../types';
import { sanitizeRenderedHtml } from './htmlSanitizer';

const ALERT_CONFIG: Record<
  string,
  { label: string; className: string; iconSvg: string }
> = {
  NOTE: {
    label: 'Note',
    className: 'agy-alert-note',
    iconSvg: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path></svg>`,
  },
  TIP: {
    label: 'Tip',
    className: 'agy-alert-tip',
    iconSvg: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z"></path></svg>`,
  },
  IMPORTANT: {
    label: 'Important',
    className: 'agy-alert-important',
    iconSvg: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"></path></svg>`,
  },
  WARNING: {
    label: 'Warning',
    className: 'agy-alert-warning',
    iconSvg: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"></path></svg>`,
  },
  CAUTION: {
    label: 'Caution',
    className: 'agy-alert-caution',
    iconSvg: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"></path></svg>`,
  },
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
});

// Custom fence renderer for Mermaid & Highlight.js code blocks with Copy button
md.renderer.rules.fence = (tokens, idx) => {
  const token = tokens[idx];
  const info = token.info ? md.utils.unescapeAll(token.info).trim() : '';
  const langName = info.split(/\s+/g)[0].toLowerCase();
  const rawCode = token.content;

  if (langName === 'mermaid') {
    const encoded = encodeURIComponent(rawCode.trim());
    const zoomSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`;
    return `<div class="agy-mermaid-card" data-mermaid="${encoded}">
      <div class="agy-mermaid-toolbar">
        <span class="agy-code-lang">mermaid diagram</span>
        <div class="agy-mermaid-actions">
          <button type="button" class="agy-code-btn agy-mermaid-zoom-btn" title="Zoom Diagram">${zoomSvg}<span>Zoom</span></button>
          <button type="button" class="agy-code-btn agy-code-copy-btn" data-copy="${escapeHtml(rawCode)}">Copy</button>
        </div>
      </div>
      <div class="agy-mermaid-stage">Rendering diagram...</div>
    </div>`;
  }

  let highlighted = '';
  if (langName && hljs.getLanguage(langName)) {
    try {
      highlighted = hljs.highlight(rawCode, { language: langName, ignoreIllegals: true }).value;
    } catch {
      highlighted = escapeHtml(rawCode);
    }
  } else {
    try {
      highlighted = hljs.highlightAuto(rawCode).value;
    } catch {
      highlighted = escapeHtml(rawCode);
    }
  }

  const displayLang = langName || 'text';
  return `<div class="agy-code-block">
    <div class="agy-code-header">
      <span class="agy-code-lang">${escapeHtml(displayLang)}</span>
      <button type="button" class="agy-code-btn agy-code-copy-btn" data-copy="${escapeHtml(rawCode)}">Copy</button>
    </div>
    <pre class="hljs"><code class="language-${escapeHtml(displayLang)}">${highlighted}</code></pre>
  </div>`;
};

function renderMathExpressions(
  input: string,
  stashHtmlBlock?: (blockHtml: string) => string
): string {
  // Protect fenced code blocks and inline code from math parsing
  const placeholders: string[] = [];
  let protectedText = input.replace(/(```[\s\S]*?```|`[^`\n]+`)/g, (match) => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `@@AGY_CODE_PLACEHOLDER_${idx}@@`;
  });

  // Protect escaped \$
  protectedText = protectedText.replace(/\\\$/g, '@@AGY_ESCAPED_DOLLAR@@');

  const wrapDisplayMath = (htmlBlock: string): string =>
    stashHtmlBlock ? stashHtmlBlock(htmlBlock) : htmlBlock;

  // Display math: $$...$$ or \[...\]
  protectedText = protectedText.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
    try {
      return wrapDisplayMath(
        `<div class="agy-math-block">${katex.renderToString(expr.trim(), {
          displayMode: true,
          throwOnError: false,
        })}</div>`
      );
    } catch {
      return wrapDisplayMath(`<div class="agy-math-block">${escapeHtml(expr)}</div>`);
    }
  });

  protectedText = protectedText.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr) => {
    try {
      return wrapDisplayMath(
        `<div class="agy-math-block">${katex.renderToString(expr.trim(), {
          displayMode: true,
          throwOnError: false,
        })}</div>`
      );
    } catch {
      return wrapDisplayMath(`<div class="agy-math-block">${escapeHtml(expr)}</div>`);
    }
  });

  // Inline math: \(...\) or $...$ (single line, non-empty, not starting/ending with space)
  protectedText = protectedText.replace(/\\\((.+?)\\\)/g, (_, expr) => {
    try {
      return `<span class="agy-math-inline">${katex.renderToString(expr.trim(), {
        displayMode: false,
        throwOnError: false,
      })}</span>`;
    } catch {
      return escapeHtml(expr);
    }
  });

  protectedText = protectedText.replace(
    /(^|[^\\$])\$([^\s$][^$\n]*?[^\s$]|[^\s$])\$(?!\$)/g,
    (full, prefix, expr) => {
      try {
        const rendered = katex.renderToString(expr.trim(), {
          displayMode: false,
          throwOnError: false,
        });
        return `${prefix}<span class="agy-math-inline">${rendered}</span>`;
      } catch {
        return full;
      }
    }
  );

  protectedText = protectedText.replace(/@@AGY_ESCAPED_DOLLAR@@/g, '$');
  protectedText = protectedText.replace(/@@AGY_CODE_PLACEHOLDER_(\d+)@@/g, (_, i) => {
    return placeholders[Number(i)];
  });

  return protectedText;
}

function processCarouselsAndAlerts(
  markdownText: string,
  startLineOffset: number,
  stashHtmlBlock: (blockHtml: string) => string
): string {
  // 1. Handle ````carousel ... ```` blocks
  let processed = markdownText.replace(
    /^(`{4,})carousel\s*\n([\s\S]*?)^\1\s*$/gm,
    (_, _fence: string, innerContent: string) => {
      const slides = innerContent
        .split(/<!--\s*slide\s*-->/i)
        .map((s) => s.trim())
        .filter(Boolean);

      if (slides.length === 0) return '';

      const slidesHtml = slides
        .map((slideMd, idx) => {
          const slideHtml = renderAntigravityMarkdown(slideMd, startLineOffset, true).trim();
          return `<div class="agy-carousel-slide ${idx === 0 ? 'active' : ''}" data-slide-idx="${idx}">${slideHtml}</div>`;
        })
        .join('');

      const dotsHtml = slides
        .map(
          (_, idx) =>
            `<button type="button" class="agy-carousel-dot ${idx === 0 ? 'active' : ''}" data-target-slide="${idx}"></button>`
        )
        .join('');

      const layersSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`;
      const prevSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
      const nextSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;

      const carouselHtml = [
        `<div class="agy-carousel" data-current-slide="0" data-total-slides="${slides.length}">`,
        `<div class="agy-carousel-header">`,
        `<span class="agy-carousel-badge">${layersSvg}<span>Antigravity Carousel</span></span>`,
        `<div class="agy-carousel-controls">`,
        `<button type="button" class="agy-carousel-nav-btn" data-carousel-dir="-1" title="Previous Slide">${prevSvg}</button>`,
        `<span class="agy-carousel-counter">1 / ${slides.length}</span>`,
        `<button type="button" class="agy-carousel-nav-btn" data-carousel-dir="1" title="Next Slide">${nextSvg}</button>`,
        `</div>`,
        `</div>`,
        `<div class="agy-carousel-viewport">${slidesHtml}</div>`,
        `<div class="agy-carousel-dots">${dotsHtml}</div>`,
        `</div>`,
      ].join('');

      return stashHtmlBlock(carouselHtml);
    }
  );

  // 2. Handle GitHub-style Alerts (> [!NOTE], > [!TIP], > [!IMPORTANT], > [!WARNING], > [!CAUTION])
  const lines = processed.split('\n');
  const outLines: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const alertMatch = lines[i].match(/^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
    if (alertMatch) {
      const alertType = alertMatch[1].toUpperCase();
      const firstLineExtra = alertMatch[2]?.trim() || '';
      const alertBodyLines: string[] = [];
      if (firstLineExtra) alertBodyLines.push(firstLineExtra);
      i++;
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        alertBodyLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      const cfg = ALERT_CONFIG[alertType] || ALERT_CONFIG.NOTE;
      const bodyHtml = renderAntigravityMarkdown(
        alertBodyLines.join('\n'),
        startLineOffset,
        true
      ).trim();
      const alertHtml = [
        `<div class="agy-alert ${cfg.className}">`,
        `<div class="agy-alert-title">${cfg.iconSvg}<span>${cfg.label}</span></div>`,
        `<div class="agy-alert-body">${bodyHtml}</div>`,
        `</div>`,
      ].join('');
      outLines.push(stashHtmlBlock(alertHtml));
    } else {
      outLines.push(lines[i]);
      i++;
    }
  }

  return outLines.join('\n');
}

export function renderAntigravityMarkdown(
  rawMarkdown: string,
  startLineOffset = 1,
  isNested = false
): string {
  if (!rawMarkdown.trim()) return '';

  const htmlBlockPlaceholders: string[] = [];
  const stashHtmlBlock = (blockHtml: string): string => {
    const idx = htmlBlockPlaceholders.length;
    htmlBlockPlaceholders.push(blockHtml.trim());
    return `\n\n@@AGY_HTML_BLOCK_${idx}@@\n\n`;
  };

  // Map task list items (- [ ] / - [x]) with exact line numbers before markdown-it rendering
  const rawLines = rawMarkdown.replace(/\r\n?/g, '\n').split('\n');
  let activeCodeFence: string | null = null;
  const taskAnnotatedLines = rawLines.map((line, idx) => {
    const trimmed = line.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const fenceToken = fenceMatch[1];
      const info = fenceMatch[2].trim().toLowerCase();
      if (!activeCodeFence) {
        if (!info.startsWith('carousel')) {
          activeCodeFence = fenceToken;
        }
      } else if (
        fenceToken[0] === activeCodeFence[0] &&
        fenceToken.length >= activeCodeFence.length &&
        info === ''
      ) {
        activeCodeFence = null;
      }
      return line;
    }
    if (activeCodeFence) return line;
    const taskMatch = line.match(/^(\s*[-*+]\s+)\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      const prefix = taskMatch[1];
      const checked = taskMatch[2].toLowerCase() === 'x';
      const rest = taskMatch[3];
      const absLine = startLineOffset + idx;
      return `${prefix}<label class="agy-task-label"><input type="checkbox" class="agy-task-checkbox" data-task-line="${absLine}" ${
        checked ? 'checked' : ''
      } /><span class="${checked ? 'agy-task-done' : ''}">${rest}</span></label>`;
    }
    return line;
  });

  let stage = taskAnnotatedLines.join('\n');
  if (!isNested) {
    stage = processCarouselsAndAlerts(stage, startLineOffset, stashHtmlBlock);
  }
  stage = renderMathExpressions(stage, stashHtmlBlock);

  let html = md.render(stage);

  // Restore stashed HTML blocks (Carousels, Alerts, Display Math) without markdown-it re-parsing
  html = html.replace(/<p>\s*@@AGY_HTML_BLOCK_(\d+)@@\s*<\/p>/g, (_, idx) => {
    return htmlBlockPlaceholders[Number(idx)] ?? '';
  });
  html = html.replace(/@@AGY_HTML_BLOCK_(\d+)@@/g, (_, idx) => {
    return htmlBlockPlaceholders[Number(idx)] ?? '';
  });

  // Annotate local images with data-local-src so the component can resolve relative ./assets/ paths
  html = html.replace(/<img\s+([^>]*?)src="([^"]+)"([^>]*?)>/gi, (full, pre, src, post) => {
    if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
      return full;
    }
    return `<img ${pre}src="${src}" data-local-src="${escapeHtml(src)}"${post}>`;
  });

  // Sanitize untrusted raw HTML tags/attributes while preserving Antigravity & KaTeX nodes
  return isNested ? html : sanitizeRenderedHtml(html);
}

export function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip standalone blank lines or group them with minimal spacing
    if (trimmed === '') {
      i++;
      continue;
    }

    const startLine = i + 1;

    // 1. 4-backtick Carousel block
    if (/^`{4,}carousel/i.test(trimmed)) {
      const fenceMatch = trimmed.match(/^(`{4,})/);
      const fence = fenceMatch ? fenceMatch[1] : '````';
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) {
        i++;
      }
      if (i < lines.length) i++; // include closing fence
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: 'carousel',
        startLine,
        endLine,
        raw: lines.slice(startLine - 1, endLine).join('\n'),
      });
      continue;
    }

    // 2. 3+ backtick or tilde fenced code / mermaid block
    const codeFenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (codeFenceMatch) {
      const fenceChars = codeFenceMatch[1];
      const info = codeFenceMatch[2].trim().toLowerCase();
      const isMermaid = info.startsWith('mermaid');
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fenceChars)) {
        i++;
      }
      if (i < lines.length) i++;
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: isMermaid ? 'mermaid' : 'code',
        startLine,
        endLine,
        raw: lines.slice(startLine - 1, endLine).join('\n'),
      });
      continue;
    }

    // 3. Display Math block ($$ ... $$)
    if (trimmed.startsWith('$$')) {
      if (trimmed !== '$$' && trimmed.endsWith('$$') && trimmed.length > 4) {
        i++;
      } else {
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          i++;
        }
        if (i < lines.length) i++;
      }
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: 'math',
        startLine,
        endLine,
        raw: lines.slice(startLine - 1, endLine).join('\n'),
      });
      continue;
    }

    // 4. Heading (# .. ######)
    if (/^#{1,6}\s+/.test(trimmed)) {
      i++;
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: 'heading',
        startLine,
        endLine,
        raw: line,
      });
      continue;
    }

    // 5. Horizontal Rule
    if (/^(?:---|\*\*\*|___)\s*$/.test(trimmed)) {
      i++;
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: 'hr',
        startLine,
        endLine,
        raw: line,
      });
      continue;
    }

    // 6. Blockquote or GitHub Alert (> ...)
    if (trimmed.startsWith('>')) {
      const isAlert = /^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i.test(trimmed);
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        i++;
      }
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: isAlert ? 'alert' : 'blockquote',
        startLine,
        endLine,
        raw: lines.slice(startLine - 1, endLine).join('\n'),
      });
      continue;
    }

    // 7. GFM Table (starts with | or has | on current & next separator line)
    if (
      trimmed.startsWith('|') ||
      (trimmed.includes('|') &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1]))
    ) {
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        i++;
      }
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: 'table',
        startLine,
        endLine,
        raw: lines.slice(startLine - 1, endLine).join('\n'),
      });
      continue;
    }

    // 8. List (- , * , + , 1. )
    if (/^(\s*[-*+]|\s*\d+\.)\s+/.test(line)) {
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        (/^(\s*[-*+]|\s*\d+\.)\s+/.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))
      ) {
        i++;
      }
      const endLine = i;
      blocks.push({
        id: `block-${startLine}-${endLine}`,
        type: 'list',
        startLine,
        endLine,
        raw: lines.slice(startLine - 1, endLine).join('\n'),
      });
      continue;
    }

    // 9. Standard Paragraph
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6}\s+|`{3,}|~{3,}|\$\$|>|(?:---|\*\*\*|___)\s*$|(\s*[-*+]|\s*\d+\.)\s+)/.test(
        lines[i].trim()
      ) &&
      !lines[i].trim().startsWith('|')
    ) {
      i++;
    }
    const endLine = Math.max(startLine, i);
    blocks.push({
      id: `block-${startLine}-${endLine}`,
      type: 'paragraph',
      startLine,
      endLine,
      raw: lines.slice(startLine - 1, endLine).join('\n'),
    });
  }

  return blocks;
}

export function extractOutline(content: string): OutlineItem[] {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const outline: OutlineItem[] = [];
  let activeFence: string | null = null;

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const fenceToken = fenceMatch[1];
      const info = fenceMatch[2].trim();
      if (!activeFence) {
        activeFence = fenceToken;
      } else if (
        fenceToken[0] === activeFence[0] &&
        fenceToken.length >= activeFence.length &&
        info === ''
      ) {
        activeFence = null;
      }
      return;
    }
    if (activeFence) return;

    const m = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (m) {
      const level = m[1].length;
      const text = m[2].replace(/[#*`~]/g, '').trim();
      outline.push({
        level,
        text,
        line: idx + 1,
        id: `heading-line-${idx + 1}`,
      });
    }
  });

  return outline;
}
