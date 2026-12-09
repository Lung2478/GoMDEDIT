import { renderAntigravityMarkdown } from './antigravityRenderer';
import { ThemeMode } from '../types';

export function buildStandaloneHtmlDocument(
  title: string,
  markdownContent: string,
  theme: ThemeMode,
  liveDomContainer?: HTMLElement | null
): string {
  // If we have a live DOM container with already-rendered Mermaid SVGs and resolved images,
  // clone its rendered innerHTML or fall back to renderAntigravityMarkdown
  let bodyHtml = '';
  if (liveDomContainer) {
    const blocks = liveDomContainer.querySelectorAll('.gomd-rendered-block');
    if (blocks.length > 0) {
      bodyHtml = Array.from(blocks)
        .map((b) => b.innerHTML)
        .join('\n');
    } else {
      bodyHtml = renderAntigravityMarkdown(markdownContent, 1);
    }
  } else {
    bodyHtml = renderAntigravityMarkdown(markdownContent, 1);
  }

  const isDark = theme === 'dark';

  return `<!DOCTYPE html>
<html lang="zh-Hant" class="${isDark ? 'theme-dark' : 'theme-light'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — Exported by GoMDEDIT</title>
  <style>
    :root {
      --theme-color: ${isDark ? '#a1a1aa' : '#52525b'};
      --bg-color: ${isDark ? '#121316' : '#ffffff'};
      --surface-color: ${isDark ? '#1b1c20' : '#f4f4f5'};
      --border-color: ${isDark ? '#2e3038' : '#e4e4e7'};
      --text-main: ${isDark ? '#e4e4e7' : '#18181b'};
      --text-muted: ${isDark ? '#9ca3af' : '#71717a'};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 48px 24px;
      background: var(--bg-color);
      color: var(--text-main);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft JhengHei", sans-serif;
      line-height: 1.75;
    }
    .export-container {
      max-width: 880px;
      margin: 0 auto;
    }
    h1, h2, h3, h4, h5, h6 {
      color: var(--text-main);
      font-weight: 700;
      line-height: 1.3;
      margin-top: 1.6em;
      margin-bottom: 0.6em;
    }
    h1 { font-size: 2rem; border-bottom: 2px solid var(--border-color); padding-bottom: 0.35em; }
    h2 { font-size: 1.5rem; border-bottom: 1px solid var(--border-color); padding-bottom: 0.25em; }
    h3 { font-size: 1.25rem; }
    a { color: var(--theme-color); text-decoration: underline; }
    code {
      font-family: "JetBrains Mono", "Cascadia Code", Consolas, monospace;
      background: var(--surface-color);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.9em;
    }
    .agy-code-block {
      margin: 16px 0;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      overflow: hidden;
      background: ${isDark ? '#18191d' : '#1e1e24'};
      color: #e4e4e7;
    }
    .agy-code-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 14px;
      background: rgba(255,255,255,0.06);
      font-size: 12px;
      color: #a1a1aa;
    }
    .agy-code-btn { display: none; }
    .agy-code-block pre {
      margin: 0;
      padding: 14px 16px;
      overflow-x: auto;
    }
    .agy-code-block code {
      background: transparent;
      padding: 0;
      color: inherit;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 18px 0;
    }
    th, td {
      border: 1px solid var(--border-color);
      padding: 10px 14px;
      text-align: left;
    }
    th { background: var(--surface-color); font-weight: 600; }
    blockquote {
      margin: 16px 0;
      padding: 10px 16px;
      border-left: 4px solid var(--theme-color);
      background: var(--surface-color);
      border-radius: 0 6px 6px 0;
    }
    .agy-alert {
      margin: 16px 0;
      padding: 14px 18px;
      border-radius: 8px;
      border-left: 4px solid var(--theme-color);
      background: var(--surface-color);
    }
    .agy-alert-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .agy-alert-note { border-left-color: #3b82f6; background: rgba(59, 130, 246, 0.08); }
    .agy-alert-note .agy-alert-title { color: #3b82f6; }
    .agy-alert-tip { border-left-color: #10b981; background: rgba(16, 185, 129, 0.08); }
    .agy-alert-tip .agy-alert-title { color: #10b981; }
    .agy-alert-important { border-left-color: #8b5cf6; background: rgba(139, 92, 246, 0.08); }
    .agy-alert-important .agy-alert-title { color: #8b5cf6; }
    .agy-alert-warning { border-left-color: #f59e0b; background: rgba(245, 158, 11, 0.08); }
    .agy-alert-warning .agy-alert-title { color: #f59e0b; }
    .agy-alert-caution { border-left-color: #ef4444; background: rgba(239, 68, 68, 0.08); }
    .agy-alert-caution .agy-alert-title { color: #ef4444; }
    .agy-mermaid-card {
      margin: 18px 0;
      padding: 16px;
      border: 1px solid var(--border-color);
      border-radius: 8px;
      background: var(--surface-color);
      text-align: center;
    }
    .agy-mermaid-toolbar { display: none; }
    img { max-width: 100%; border-radius: 6px; }
  </style>
</head>
<body>
  <div class="export-container">
    ${bodyHtml}
  </div>
</body>
</html>`;
}
