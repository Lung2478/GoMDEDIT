/**
 * GoMDEDIT — Offline Untrusted HTML Sanitizer (Zero External Dependencies).
 * Protects WebView2 (which exposes window.pywebview.api) from XSS payloads inside
 * external untrusted Markdown files while preserving Antigravity alerts, carousels,
 * Mermaid cards, KaTeX MathML/SVG, task checkboxes, and local relative image links.
 */

const FORBIDDEN_ELEMENTS = new Set([
  'script',
  'iframe',
  'object',
  'embed',
  'applet',
  'base',
  'meta',
  'link',
  'form',
  'style',
  'template',
  'noscript',
  'frame',
  'frameset',
  'portal',
  'textarea',
  'select',
  'option',
  'audio',
  'video',
  'source',
  'track',
]);

const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'formaction']);

function isSafeUrl(rawVal: string, attrName: string): boolean {
  // Strip ASCII control characters and whitespace before scheme inspection
  const cleaned = rawVal.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
  if (!cleaned) return true;
  if (cleaned.startsWith('javascript:') || cleaned.startsWith('vbscript:')) {
    return false;
  }
  if (cleaned.startsWith('data:')) {
    if (attrName === 'src') {
      return /^data:image\/(?:png|jpeg|jpg|gif|webp|bmp|ico);base64,/i.test(cleaned);
    }
    return false;
  }
  return true;
}

function isTrustedInternalControl(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  const cls = el.getAttribute('class') || '';
  if (tag === 'input') {
    const type = (el.getAttribute('type') || '').toLowerCase();
    return type === 'checkbox' && cls.split(/\s+/).includes('agy-task-checkbox');
  }
  if (tag === 'button') {
    return /\bagy-(?:code-btn|carousel-btn|carousel-dot)\b/.test(cls);
  }
  return true;
}

function sanitizeDomTree(root: Element): void {
  const children = Array.from(root.children);
  for (const el of children) {
    const tag = el.tagName.toLowerCase();
    if (FORBIDDEN_ELEMENTS.has(tag) || !isTrustedInternalControl(el)) {
      el.remove();
      continue;
    }

    // Strip unsafe attributes (inline event handlers, srcdoc, dangerous URLs)
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction') {
        el.removeAttribute(attr.name);
        continue;
      }
      if (URL_ATTRS.has(name) && !isSafeUrl(attr.value, name)) {
        el.removeAttribute(attr.name);
        continue;
      }
    }

    sanitizeDomTree(el);
  }
}

/**
 * Sanitizes rendered Markdown HTML using an inert DOMParser document (never executes
 * scripts or fires image loads while parsing). Falls back to conservative regex stripping
 * if invoked outside a DOM environment.
 */
export function sanitizeRenderedHtml(rawHtml: string): string {
  if (!rawHtml) return '';

  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(rawHtml, 'text/html');
      if (doc && doc.body) {
        sanitizeDomTree(doc.body);
        return doc.body.innerHTML;
      }
    } catch {
      // Fall through to conservative regex strip below
    }
  }

  return rawHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<(?:iframe|object|embed|applet|base|meta|link|form|style|template|noscript)\b[^>]*>[\s\S]*?<\/(?:iframe|object|embed|applet|base|meta|link|form|style|template|noscript)>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|src)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}
