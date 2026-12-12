import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Code } from 'lucide-react';
import mermaid from 'mermaid';
import { AppConfig, TabItem } from '../types';
import { I18N } from '../i18n';
import {
  parseMarkdownBlocks,
  renderAntigravityMarkdown,
} from '../utils/antigravityRenderer';
import {
  DetectedCodeSuggestion,
  detectCodeLanguage,
  highlightSourceLines,
} from '../utils/sourceHighlighter';
import { SyntaxDiagnostic } from '../utils/syntaxChecker';
import { handleCodeEditorKeyDown } from '../utils/codeAssistant';
import {
  insertMarkdownTableAtSelection,
  resolveClipboardPasteAction,
} from '../utils/clipboardHelper';
import { buildWatermarkSvgHtml } from '../utils/watermarkRenderer';
import { desktopBridge } from '../services/bridge';

interface HybridEditorProps {
  config: AppConfig;
  tab: TabItem;
  currentFolderPath: string | null;
  diagnostics: SyntaxDiagnostic[];
  detectedCodeSuggestion: DetectedCodeSuggestion | null;
  jumpRequest: { line: number; expandBlock?: boolean; ts: number } | null;
  snippetRequest: { type: string; ts: number } | null;
  liveDomRef: React.RefObject<HTMLDivElement | null>;
  printActive?: boolean;
  onChangeContent: (newContent: string, cursorLine?: number, cursorCol?: number) => void;
  onApplyQuickFix: (diag: SyntaxDiagnostic) => void;
  onApplyDetectedFence: (suggestion: DetectedCodeSuggestion) => void;
  onOpenFileLink: (fileUri: string) => void;
  onShowToast: (msg: string) => void;
}

interface RenderedMarkdownBlockProps {
  raw: string;
  startLine: number;
  className: string;
  title?: string;
  blockIdx?: number;
  dataBlockIdx?: number;
  dataStartLine?: number;
  dataEndLine?: number;
  onBlockClick?: (e: React.MouseEvent<HTMLDivElement>, blockIdx?: number) => void;
}

const RenderedMarkdownBlock = React.memo<RenderedMarkdownBlockProps>(
  ({
    raw,
    startLine,
    className,
    title,
    blockIdx,
    dataBlockIdx,
    dataStartLine,
    dataEndLine,
    onBlockClick,
  }) => {
    const html = useMemo(() => renderAntigravityMarkdown(raw, startLine), [raw, startLine]);
    return (
      <div
        data-block-idx={dataBlockIdx}
        data-start-line={dataStartLine}
        data-end-line={dataEndLine}
        className={className}
        title={title}
        onClick={onBlockClick ? (e) => onBlockClick(e, blockIdx) : undefined}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
);

function getPreferredScrollBehavior(): ScrollBehavior {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto';
  }
  return 'smooth';
}

let mermaidCounter = 0;

export const HybridEditor: React.FC<HybridEditorProps> = ({
  config,
  tab,
  currentFolderPath,
  diagnostics,
  detectedCodeSuggestion,
  jumpRequest,
  snippetRequest,
  liveDomRef,
  printActive = false,
  onChangeContent,
  onApplyQuickFix,
  onApplyDetectedFence,
  onOpenFileLink,
  onShowToast,
}) => {
  const t = I18N[config.language];
  const effectiveMode = tab.isPlainText ? 'source' : config.editorMode;

  const [editingBlockIdx, setEditingBlockIdx] = useState<number | null>(null);
  const [editingBlockText, setEditingBlockText] = useState<string>('');
  const [zoomedSvg, setZoomedSvg] = useState<string | null>(null);

  const blockTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const sourceTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightBackdropRef = useRef<HTMLDivElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const splitPreviewRef = useRef<HTMLDivElement | null>(null);
  const printContainerRef = useRef<HTMLDivElement | null>(null);
  const zoomDialogRef = useRef<HTMLDialogElement | null>(null);
  const zoomPointerDownOutsideRef = useRef(false);
  const activeScrollPaneRef = useRef<'source' | 'preview' | null>(null);
  const scrollLockTimerRef = useRef<number | null>(null);

  const blocks = useMemo(() => {
    if (effectiveMode !== 'live' && effectiveMode !== 'split') return [];
    return parseMarkdownBlocks(tab.content);
  }, [tab.content, effectiveMode]);

  // Reset active block when switching tabs or modes
  useEffect(() => {
    setEditingBlockIdx(null);
  }, [tab.id, effectiveMode]);

  // Commit currently edited block in Live Preview mode
  const commitActiveBlock = useCallback(
    (nextBlockIdx: number | null = null) => {
      if (editingBlockIdx === null) return;
      const targetBlock = blocks[editingBlockIdx];
      if (!targetBlock) {
        setEditingBlockIdx(nextBlockIdx);
        return;
      }
      const allLines = tab.content.replace(/\r\n?/g, '\n').split('\n');
      const before = allLines.slice(0, targetBlock.startLine - 1);
      const after = allLines.slice(targetBlock.endLine);
      const replacementLines = editingBlockText.replace(/\r\n?/g, '\n').split('\n');
      const updatedContent = [...before, ...replacementLines, ...after].join('\n');

      if (updatedContent !== tab.content) {
        onChangeContent(updatedContent, targetBlock.startLine, 1);
      }
      setEditingBlockIdx(nextBlockIdx);
      if (nextBlockIdx !== null && blocks[nextBlockIdx]) {
        setEditingBlockText(blocks[nextBlockIdx].raw);
      }
    },
    [editingBlockIdx, editingBlockText, blocks, tab.content, onChangeContent]
  );

  // Start editing a specific block in Live Preview mode
  const startEditingBlock = (idx: number) => {
    if (editingBlockIdx !== null && editingBlockIdx !== idx) {
      commitActiveBlock(idx);
      return;
    }
    const blk = blocks[idx];
    if (!blk) return;
    setEditingBlockIdx(idx);
    setEditingBlockText(blk.raw);
  };

  // Auto-resize inline block textarea
  useEffect(() => {
    if (editingBlockIdx !== null && blockTextareaRef.current) {
      const el = blockTextareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${Math.max(58, el.scrollHeight + 6)}px`;
      el.focus();
      if (config.typewriterMode) {
        el.scrollIntoView({ behavior: getPreferredScrollBehavior(), block: 'center' });
      }
    }
  }, [editingBlockIdx, editingBlockText, config.typewriterMode]);

  // Handle jump-to-line requests from Sidebar Outline, SearchBar, StatusBar Diagnostics, or file://#L10-L20 links
  useEffect(() => {
    if (!jumpRequest) return;
    const targetLine = Math.max(1, jumpRequest.line);

    if (effectiveMode === 'live') {
      if (blocks.length === 0) return;
      const exactIdx = blocks.findIndex(
        (b) => targetLine >= b.startLine && targetLine <= b.endLine
      );
      const nextIdx = blocks.findIndex((b) => b.startLine >= targetLine);
      const chosenIdx =
        exactIdx !== -1
          ? exactIdx
          : nextIdx !== -1
          ? nextIdx
          : blocks.length - 1;

      if (chosenIdx !== -1) {
        const blk = blocks[chosenIdx];
        if (jumpRequest.expandBlock && blk) {
          setEditingBlockIdx(chosenIdx);
          setEditingBlockText(blk.raw);
          setTimeout(() => {
            if (liveDomRef.current) {
              const blockEl = liveDomRef.current.querySelector(
                `[data-block-idx="${chosenIdx}"]`
              ) as HTMLElement | null;
              blockEl?.scrollIntoView({
                behavior: getPreferredScrollBehavior(),
                block: 'center',
              });
            }
            if (blockTextareaRef.current) {
              const ta = blockTextareaRef.current;
              const blkLines = blk.raw.replace(/\r\n?/g, '\n').split('\n');
              const relIdx = Math.max(
                0,
                Math.min(blkLines.length - 1, targetLine - blk.startLine)
              );
              let startPos = 0;
              for (let i = 0; i < relIdx; i++) {
                startPos += blkLines[i].length + 1;
              }
              const endPos = startPos + (blkLines[relIdx]?.length || 0);
              ta.focus();
              ta.setSelectionRange(startPos, endPos);
            }
          }, 30);
        } else if (liveDomRef.current) {
          const blockEl = liveDomRef.current.querySelector(
            `[data-block-idx="${chosenIdx}"]`
          ) as HTMLElement | null;
          if (blockEl) {
            blockEl.scrollIntoView({
              behavior: getPreferredScrollBehavior(),
              block: 'center',
            });
            blockEl.classList.add('gomd-flash-highlight');
            setTimeout(() => blockEl.classList.remove('gomd-flash-highlight'), 1600);
          }
        }
      }
    } else if (sourceTextareaRef.current) {
      const el = sourceTextareaRef.current;
      const lines = tab.content.replace(/\r\n?/g, '\n').split('\n');
      let charPos = 0;
      for (let i = 0; i < Math.min(targetLine - 1, lines.length); i++) {
        charPos += lines[i].length + 1;
      }
      el.focus();
      el.setSelectionRange(charPos, charPos + (lines[targetLine - 1]?.length || 0));
      const targetScroll = Math.max(0, getSourceYForLine(targetLine) - el.clientHeight * 0.25);
      el.scrollTop = targetScroll;
      if (gutterRef.current) gutterRef.current.scrollTop = targetScroll;
      if (highlightBackdropRef.current) highlightBackdropRef.current.scrollTop = targetScroll;

      if (effectiveMode === 'split' && splitPreviewRef.current) {
        const targetIdx = blocks.findIndex(
          (b) => targetLine >= b.startLine && targetLine <= b.endLine
        );
        const nextIdx = blocks.findIndex((b) => b.startLine >= targetLine);
        const chosenIdx =
          targetIdx !== -1
            ? targetIdx
            : nextIdx !== -1
            ? nextIdx
            : blocks.length - 1;
        if (chosenIdx !== -1) {
          const blockEl = splitPreviewRef.current.querySelector(
            `[data-block-idx="${chosenIdx}"]`
          ) as HTMLElement | null;
          if (blockEl) {
            blockEl.classList.add('gomd-flash-highlight');
            setTimeout(() => blockEl.classList.remove('gomd-flash-highlight'), 1600);
          }
        }
      }
    }
  }, [jumpRequest]);

  // Handle toolbar snippet insertion requests
  useEffect(() => {
    if (!snippetRequest) return;
    const snippets: Record<string, string> = {
      heading: '\n## 新章節標題 (Section Title)\n',
      bold: '**粗體文字**',
      italic: '*斜體文字*',
      table:
        '\n| 欄位 A | 欄位 B | 欄位 C |\n| :--- | :---: | :--- |\n| 項目 1 | 狀態正常 | 說明內容 |\n| 項目 2 | 進行中 | 備註事項 |\n',
      alert:
        '\n> [!NOTE]\n> 在此輸入 Antigravity 提示或重要背景說明（支援 `NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION`）。\n',
      mermaid:
        '\n```mermaid\nflowchart LR\n    Start["開始"] --> Process["處理邏輯"]\n    Process --> End["完成"]\n```\n',
      carousel:
        '\n````carousel\n### 第一頁投影片\n在此撰寫第一張卡片內容\n<!-- slide -->\n### 第二頁投影片\n在此撰寫第二張卡片內容\n````\n',
      math: '\n$$\n\\int_{-\\infty}^{\\infty} e^{-x^2} \\,dx = \\sqrt{\\pi}\n$$\n',
      code: '\n```typescript\nfunction greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n```\n',
    };

    const insertText = snippets[snippetRequest.type] || '';
    if (!insertText) return;

    if (effectiveMode === 'live' && editingBlockIdx !== null && blockTextareaRef.current) {
      const el = blockTextareaRef.current;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      if (snippetRequest.type === 'code' && start < end) {
        const selected = editingBlockText.slice(start, end);
        const det = detectCodeLanguage(selected);
        const langId = det ? det.langId : 'typescript';
        const wrapped = `\n\`\`\`${langId}\n${selected.trim()}\n\`\`\`\n`;
        const updated =
          editingBlockText.slice(0, start) + wrapped + editingBlockText.slice(end);
        setEditingBlockText(updated);
        return;
      }
      const updated =
        editingBlockText.slice(0, start) + insertText + editingBlockText.slice(end);
      setEditingBlockText(updated);
      return;
    }

    if (sourceTextareaRef.current && effectiveMode !== 'live') {
      const el = sourceTextareaRef.current;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      if (snippetRequest.type === 'code') {
        if (start < end) {
          const selected = tab.content.slice(start, end);
          const det = detectCodeLanguage(selected);
          const langId = det ? det.langId : 'typescript';
          const wrapped = `\n\`\`\`${langId}\n${selected.trim()}\n\`\`\`\n`;
          const updated =
            tab.content.slice(0, start) + wrapped + tab.content.slice(end);
          onChangeContent(updated);
          onShowToast(`${t.appliedCodeFenceToast}: \`\`\`${langId}`);
          return;
        }
        if (detectedCodeSuggestion) {
          onApplyDetectedFence(detectedCodeSuggestion);
          return;
        }
      }
      const updated = tab.content.slice(0, start) + insertText + tab.content.slice(end);
      onChangeContent(updated);
      return;
    }

    if (snippetRequest.type === 'code' && detectedCodeSuggestion) {
      onApplyDetectedFence(detectedCodeSuggestion);
      return;
    }

    // Default: append to document in Live mode
    const updated = tab.content.replace(/\s*$/, '') + '\n' + insertText.trim() + '\n';
    onChangeContent(updated);
  }, [snippetRequest]);

  // Post-process Mermaid diagrams and local relative images whenever rendered DOM updates
  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: config.theme === 'dark' ? 'dark' : 'neutral',
      securityLevel: 'loose',
      fontFamily: "'Inter', 'Microsoft JhengHei', sans-serif",
    });

    const containers: HTMLElement[] = [];
    if (liveDomRef.current) containers.push(liveDomRef.current);
    if (splitPreviewRef.current) containers.push(splitPreviewRef.current);
    if (printActive && printContainerRef.current) {
      containers.push(printContainerRef.current);
    }

    containers.forEach((root) => {
      // 1. Render Mermaid diagrams offline
      const mermaidCards = root.querySelectorAll('.agy-mermaid-card[data-mermaid]');
      mermaidCards.forEach(async (card) => {
        const stage = card.querySelector('.agy-mermaid-stage') as HTMLElement | null;
        const encoded = card.getAttribute('data-mermaid');
        if (!stage || !encoded) return;
        const rawCode = decodeURIComponent(encoded);
        if (stage.getAttribute('data-rendered-code') === `${config.theme}::${rawCode}`) {
          return;
        }
        try {
          mermaidCounter += 1;
          const id = `gomd-mermaid-${Date.now()}-${mermaidCounter}`;
          const { svg } = await mermaid.render(id, rawCode);
          stage.innerHTML = svg;
          stage.setAttribute('data-rendered-code', `${config.theme}::${rawCode}`);
        } catch (err: any) {
          const pre = document.createElement('pre');
          pre.className = 'agy-mermaid-error';
          pre.textContent = `Mermaid Syntax Error:\n${err?.message || String(err)}`;
          stage.replaceChildren(pre);
        }
      });

      // 2. Resolve relative ./assets/ local images to Data URLs
      const localImgs = root.querySelectorAll('img[data-local-src]');
      localImgs.forEach(async (imgEl) => {
        const rawSrc = imgEl.getAttribute('data-local-src');
        if (!rawSrc || imgEl.getAttribute('data-resolved') === 'true') return;
        const resolvedUrl = await desktopBridge.resolveLocalImage(
          rawSrc,
          tab.path,
          currentFolderPath
        );
        if (resolvedUrl && resolvedUrl.startsWith('data:')) {
          imgEl.setAttribute('src', resolvedUrl);
          imgEl.setAttribute('data-resolved', 'true');
        }
      });
    });
  }, [
    tab.content,
    editingBlockIdx,
    effectiveMode,
    config.theme,
    tab.path,
    currentFolderPath,
    printActive,
  ]);

  // Sync Mermaid fullscreen zoom native <dialog> open state
  useEffect(() => {
    const dialog = zoomDialogRef.current;
    if (!dialog) return;
    if (zoomedSvg) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [zoomedSvg]);

  // Handle interactive clicks inside rendered Antigravity HTML (Checkboxes, Carousels, Copy Code, Zoom Mermaid, file:// links)
  const handleRenderedClick = (
    e: React.MouseEvent<HTMLElement>,
    blockIdx?: number
  ) => {
    const target = e.target as HTMLElement;

    // 1. Task list checkbox toggle (- [ ] <-> - [x])
    if (target.classList.contains('agy-task-checkbox')) {
      e.stopPropagation();
      const lineStr = target.getAttribute('data-task-line');
      if (lineStr) {
        const lineNum = Number(lineStr);
        const lines = tab.content.split('\n');
        if (lines[lineNum - 1]) {
          lines[lineNum - 1] = lines[lineNum - 1].replace(
            /^(\s*[-*+]\s+)\[([ xX])\]/,
            (_, prefix, state) => `${prefix}[${state.toLowerCase() === 'x' ? ' ' : 'x'}]`
          );
          onChangeContent(lines.join('\n'), lineNum, 1);
        }
      }
      return;
    }

    // 2. Code copy button
    const copyBtn = target.closest('.agy-code-copy-btn') as HTMLElement | null;
    if (copyBtn) {
      e.stopPropagation();
      const code = copyBtn.getAttribute('data-copy') || '';
      navigator.clipboard?.writeText(code);
      const orig = copyBtn.textContent;
      copyBtn.textContent = t.copiedCode;
      setTimeout(() => {
        copyBtn.textContent = orig || t.copyCode;
      }, 1500);
      return;
    }

    // 3. Mermaid Zoom button
    const zoomBtn = target.closest('.agy-mermaid-zoom-btn') as HTMLElement | null;
    if (zoomBtn) {
      e.stopPropagation();
      const card = zoomBtn.closest('.agy-mermaid-card');
      const stage = card?.querySelector('.agy-mermaid-stage');
      if (stage && stage.innerHTML) {
        setZoomedSvg(stage.innerHTML);
      }
      return;
    }

    // 4. Carousel navigation (Prev / Next / Dot)
    const carouselNav = target.closest('.agy-carousel-nav-btn') as HTMLElement | null;
    if (carouselNav) {
      e.stopPropagation();
      const carousel = carouselNav.closest('.agy-carousel') as HTMLElement | null;
      if (!carousel) return;
      const total = Number(carousel.getAttribute('data-total-slides') || '1');
      const curr = Number(carousel.getAttribute('data-current-slide') || '0');
      const dir = Number(carouselNav.getAttribute('data-carousel-dir') || '1');
      const next = (curr + dir + total) % total;
      updateCarouselSlide(carousel, next, total);
      return;
    }

    const carouselDot = target.closest('.agy-carousel-dot') as HTMLElement | null;
    if (carouselDot) {
      e.stopPropagation();
      const carousel = carouselDot.closest('.agy-carousel') as HTMLElement | null;
      if (!carousel) return;
      const total = Number(carousel.getAttribute('data-total-slides') || '1');
      const next = Number(carouselDot.getAttribute('data-target-slide') || '0');
      updateCarouselSlide(carousel, next, total);
      return;
    }

    // 5. Links (file:///path#L10-L20 or external links)
    const anchor = target.closest('a') as HTMLAnchorElement | null;
    if (anchor) {
      e.preventDefault();
      e.stopPropagation();
      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('file://') || /^[a-zA-Z]:[\\/]/.test(href) || href.endsWith('.md')) {
        onOpenFileLink(href);
      } else if (href.startsWith('#')) {
        const lineMatch = href.match(/L(\d+)/i);
        if (lineMatch) {
          onOpenFileLink(`${tab.path || ''}#L${lineMatch[1]}`);
        }
      } else if (href.startsWith('http://') || href.startsWith('https://')) {
        window.open(href, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    // 6. Otherwise, if in Live Preview mode, expand this block for Typora-style inline editing!
    if (typeof blockIdx === 'number' && effectiveMode === 'live') {
      // Do not interrupt if user is selecting text with mouse
      const sel = window.getSelection();
      if (sel && sel.toString().length > 0) return;
      startEditingBlock(blockIdx);
    }
  };

  const handleRenderedClickRef = useRef(handleRenderedClick);
  handleRenderedClickRef.current = handleRenderedClick;

  const stableBlockClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>, blockIdx?: number) => {
      handleRenderedClickRef.current(e, blockIdx);
    },
    []
  );

  const updateCarouselSlide = (carousel: HTMLElement, nextIdx: number, total: number) => {
    carousel.setAttribute('data-current-slide', String(nextIdx));
    const slides = carousel.querySelectorAll('.agy-carousel-slide');
    slides.forEach((s, i) => s.classList.toggle('active', i === nextIdx));
    const dots = carousel.querySelectorAll('.agy-carousel-dot');
    dots.forEach((d, i) => d.classList.toggle('active', i === nextIdx));
    const counter = carousel.querySelector('.agy-carousel-counter');
    if (counter) counter.textContent = `${nextIdx + 1} / ${total}`;
  };

  // Handle Ctrl+V clipboard paste:
  // 1. Prioritizes text/plain and Excel/Word table-to-Markdown conversion over MS Office bitmap snapshots
  // 2. Saves pure clipboard images (screenshots / copied images without text) into ./assets/
  const handlePasteImage = async (
    e: React.ClipboardEvent<HTMLTextAreaElement>,
    isBlockEditor: boolean
  ) => {
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    const plainText = clipboardData.getData('text/plain') || '';
    const htmlText = clipboardData.getData('text/html') || '';
    const itemList = clipboardData.items ? Array.from(clipboardData.items) : [];
    const imageItem = itemList.find((item) => item.type.startsWith('image/'));

    const decision = resolveClipboardPasteAction({
      plainText,
      htmlText,
      hasImage: Boolean(imageItem),
      isPlainTextFile: Boolean(tab.isPlainText),
    });

    if (decision.kind === 'native-text') {
      // Allow browser/WebView2 native plain text paste (ignores MS Office image/png snapshot)
      return;
    }

    if (decision.kind === 'markdown-table' && decision.textToInsert) {
      e.preventDefault();
      if (isBlockEditor && blockTextareaRef.current) {
        const el = blockTextareaRef.current;
        const { nextContent, nextCursorPos } = insertMarkdownTableAtSelection(
          editingBlockText,
          el.selectionStart,
          el.selectionEnd,
          decision.textToInsert
        );
        setEditingBlockText(nextContent);
        window.setTimeout(() => {
          el.selectionStart = nextCursorPos;
          el.selectionEnd = nextCursorPos;
        }, 0);
      } else if (sourceTextareaRef.current) {
        const el = sourceTextareaRef.current;
        const { nextContent, nextCursorPos } = insertMarkdownTableAtSelection(
          tab.content,
          el.selectionStart,
          el.selectionEnd,
          decision.textToInsert
        );
        const upToCursor = nextContent.slice(0, nextCursorPos);
        const lines = upToCursor.split('\n');
        const ln = lines.length;
        const col = lines[lines.length - 1].length + 1;
        onChangeContent(nextContent, ln, col);
        window.setTimeout(() => {
          el.selectionStart = nextCursorPos;
          el.selectionEnd = nextCursorPos;
        }, 0);
      }
      return;
    }

    if (decision.kind === 'image' && imageItem) {
      e.preventDefault();
      const file = imageItem.getAsFile();
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result as string;
        const ext = file.type.split('/')[1] || 'png';
        const res = await desktopBridge.saveClipboardImage(
          base64Data,
          tab.path,
          currentFolderPath,
          ext
        );
        if (res.success && res.relativePath) {
          const mdImage = `![${res.fileName || 'image'}](${res.relativePath})`;
          if (isBlockEditor && blockTextareaRef.current) {
            const el = blockTextareaRef.current;
            const start = el.selectionStart;
            const end = el.selectionEnd;
            const updated =
              editingBlockText.slice(0, start) + mdImage + editingBlockText.slice(end);
            setEditingBlockText(updated);
          } else if (sourceTextareaRef.current) {
            const el = sourceTextareaRef.current;
            const start = el.selectionStart;
            const end = el.selectionEnd;
            const updated =
              tab.content.slice(0, start) + mdImage + tab.content.slice(end);
            onChangeContent(updated);
          }
          onShowToast(t.imagePastedToast);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Source mode cursor tracking & scroll sync
  const updateSourceCursor = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart;
    const upToCursor = el.value.slice(0, pos);
    const lines = upToCursor.split('\n');
    const ln = lines.length;
    const col = lines[lines.length - 1].length + 1;
    onChangeContent(el.value, ln, col);

    if (config.typewriterMode) {
      const lineHeight = 24;
      const targetScroll = Math.max(0, ln * lineHeight - el.clientHeight / 2);
      el.scrollTop = targetScroll;
      if (gutterRef.current) gutterRef.current.scrollTop = targetScroll;
      if (highlightBackdropRef.current) highlightBackdropRef.current.scrollTop = targetScroll;
    }
  };

  const lineCount = useMemo(() => tab.content.split('\n').length, [tab.content]);

  const lockScrollPane = (pane: 'source' | 'preview') => {
    activeScrollPaneRef.current = pane;
    if (scrollLockTimerRef.current !== null) {
      window.clearTimeout(scrollLockTimerRef.current);
    }
    scrollLockTimerRef.current = window.setTimeout(() => {
      activeScrollPaneRef.current = null;
    }, 90);
  };

  // Map a Y pixel offset inside the source pane to a continuous 1-based line number
  const getSourceLineAtY = (y: number): number => {
    const backdrop = highlightBackdropRef.current;
    if (!backdrop || backdrop.children.length === 0) {
      return Math.max(1, 1 + (y - 20) / 24);
    }
    const children = backdrop.children;
    const count = children.length;
    const firstEl = children[0] as HTMLElement;
    if (y <= firstEl.offsetTop) {
      return 1;
    }
    const lastEl = children[count - 1] as HTMLElement;
    const lastBottom = lastEl.offsetTop + lastEl.offsetHeight;
    if (y >= lastBottom) {
      return count + 1;
    }
    let low = 0;
    let high = count - 1;
    let matchIdx = 0;
    while (low <= high) {
      const mid = (low + high) >> 1;
      const child = children[mid] as HTMLElement;
      if (child.offsetTop <= y) {
        matchIdx = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const matchedEl = children[matchIdx] as HTMLElement;
    const h = Math.max(1, matchedEl.offsetHeight);
    const frac = Math.max(0, Math.min(1, (y - matchedEl.offsetTop) / h));
    return matchIdx + 1 + frac;
  };

  // Inverse: map a continuous 1-based line number to a Y pixel offset inside the source pane
  const getSourceYForLine = (lineFloat: number): number => {
    const backdrop = highlightBackdropRef.current;
    if (!backdrop || backdrop.children.length === 0) {
      return 20 + Math.max(0, lineFloat - 1) * 24;
    }
    const children = backdrop.children;
    const count = children.length;
    if (lineFloat <= 1) {
      return (children[0] as HTMLElement).offsetTop;
    }
    if (lineFloat >= count + 1) {
      const lastEl = children[count - 1] as HTMLElement;
      return lastEl.offsetTop + lastEl.offsetHeight;
    }
    const idx = Math.min(count - 1, Math.max(0, Math.floor(lineFloat) - 1));
    const frac = Math.max(0, Math.min(1, lineFloat - (idx + 1)));
    const child = children[idx] as HTMLElement;
    return child.offsetTop + frac * child.offsetHeight;
  };

  // Build monotonic (line, y) anchor table from rendered blocks in Split View right pane
  const buildPreviewLineAnchors = (
    previewEl: HTMLElement
  ): Array<{ line: number; y: number }> => {
    const anchors: Array<{ line: number; y: number }> = [{ line: 1, y: 0 }];
    const previewRect = previewEl.getBoundingClientRect();
    const blockEls = previewEl.querySelectorAll<HTMLElement>(
      '.gomd-split-block[data-start-line]'
    );

    blockEls.forEach((blockEl) => {
      const sLine = Number(blockEl.getAttribute('data-start-line') || '1');
      const eLine = Number(blockEl.getAttribute('data-end-line') || String(sLine));
      const rect = blockEl.getBoundingClientRect();
      const topY = Math.max(0, rect.top - previewRect.top + previewEl.scrollTop);
      const bottomY = Math.max(topY, topY + rect.height);

      const prev = anchors[anchors.length - 1];
      if (sLine > prev.line && topY >= prev.y) {
        anchors.push({ line: sLine, y: topY });
      }
      const endAnchorLine = Math.max(sLine + 0.01, eLine + 1);
      const lastNow = anchors[anchors.length - 1];
      if (endAnchorLine > lastNow.line) {
        anchors.push({
          line: endAnchorLine,
          y: Math.max(lastNow.y, bottomY),
        });
      }
    });

    const last = anchors[anchors.length - 1];
    const finalLine = Math.max(lineCount + 1, last.line + 0.01);
    const finalY = Math.max(previewEl.scrollHeight, last.y);
    anchors.push({ line: finalLine, y: finalY });
    return anchors;
  };

  const getPreviewYForLine = (previewEl: HTMLElement, lineFloat: number): number => {
    const anchors = buildPreviewLineAnchors(previewEl);
    if (lineFloat <= anchors[0].line) return anchors[0].y;
    const last = anchors[anchors.length - 1];
    if (lineFloat >= last.line) return last.y;

    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (lineFloat >= a.line && lineFloat <= b.line) {
        const span = Math.max(0.0001, b.line - a.line);
        const tRatio = (lineFloat - a.line) / span;
        return a.y + tRatio * (b.y - a.y);
      }
    }
    return last.y;
  };

  const getPreviewLineAtY = (previewEl: HTMLElement, y: number): number => {
    const anchors = buildPreviewLineAnchors(previewEl);
    if (y <= anchors[0].y) return anchors[0].line;
    const last = anchors[anchors.length - 1];
    if (y >= last.y) return last.line;

    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (y >= a.y && y <= b.y) {
        const span = Math.max(0.0001, b.y - a.y);
        const tRatio = (y - a.y) / span;
        return a.line + tRatio * (b.line - a.line);
      }
    }
    return last.line;
  };

  const handleSourceScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (gutterRef.current) {
      gutterRef.current.scrollTop = el.scrollTop;
    }
    if (highlightBackdropRef.current) {
      highlightBackdropRef.current.scrollTop = el.scrollTop;
      highlightBackdropRef.current.scrollLeft = el.scrollLeft;
    }

    if (effectiveMode === 'split' && splitPreviewRef.current) {
      if (activeScrollPaneRef.current === 'preview') return;
      lockScrollPane('source');
      const previewEl = splitPreviewRef.current;
      const maxSourceScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const maxPreviewScroll = Math.max(0, previewEl.scrollHeight - previewEl.clientHeight);
      if (maxSourceScroll <= 0 || maxPreviewScroll <= 0) return;

      // Exact top and bottom boundary clamping
      if (el.scrollTop <= 2) {
        previewEl.scrollTop = 0;
        return;
      }
      if (el.scrollTop >= maxSourceScroll - 2) {
        previewEl.scrollTop = maxPreviewScroll;
        return;
      }

      const ratio = Math.max(0, Math.min(1, el.scrollTop / maxSourceScroll));
      const srcRefY = el.scrollTop + ratio * el.clientHeight;
      const refLine = getSourceLineAtY(srcRefY);
      const prevRefY = getPreviewYForLine(previewEl, refLine);
      const targetPreviewScroll = Math.max(
        0,
        Math.min(maxPreviewScroll, prevRefY - ratio * previewEl.clientHeight)
      );
      previewEl.scrollTop = targetPreviewScroll;
    }
  };

  const handlePreviewScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (effectiveMode !== 'split' || !sourceTextareaRef.current) return;
    if (activeScrollPaneRef.current === 'source') return;
    lockScrollPane('preview');

    const previewEl = e.currentTarget;
    const sourceEl = sourceTextareaRef.current;
    const maxPreviewScroll = Math.max(0, previewEl.scrollHeight - previewEl.clientHeight);
    const maxSourceScroll = Math.max(0, sourceEl.scrollHeight - sourceEl.clientHeight);
    if (maxPreviewScroll <= 0 || maxSourceScroll <= 0) return;

    let targetScrollTop: number;
    if (previewEl.scrollTop <= 2) {
      targetScrollTop = 0;
    } else if (previewEl.scrollTop >= maxPreviewScroll - 2) {
      targetScrollTop = maxSourceScroll;
    } else {
      const ratio = Math.max(0, Math.min(1, previewEl.scrollTop / maxPreviewScroll));
      const prevRefY = previewEl.scrollTop + ratio * previewEl.clientHeight;
      const refLine = getPreviewLineAtY(previewEl, prevRefY);
      const srcRefY = getSourceYForLine(refLine);
      targetScrollTop = Math.max(
        0,
        Math.min(maxSourceScroll, srcRefY - ratio * sourceEl.clientHeight)
      );
    }

    sourceEl.scrollTop = targetScrollTop;
    if (gutterRef.current) {
      gutterRef.current.scrollTop = targetScrollTop;
    }
    if (highlightBackdropRef.current) {
      highlightBackdropRef.current.scrollTop = targetScrollTop;
    }
  };

  const diagnosticsByLine = useMemo(() => {
    const map = new Map<number, SyntaxDiagnostic[]>();
    for (const d of diagnostics) {
      const list = map.get(d.line) || [];
      list.push(d);
      map.set(d.line, list);
    }
    return map;
  }, [diagnostics]);

  const errorLineSet = useMemo(() => {
    return new Set<number>(diagnostics.map((d) => d.line));
  }, [diagnostics]);

  const highlightedSourceHtml = useMemo(() => {
    if (effectiveMode === 'live') return '';
    return highlightSourceLines(
      tab.content,
      tab.name,
      tab.cursorLine || 1,
      errorLineSet
    );
  }, [tab.content, tab.name, tab.cursorLine, effectiveMode, errorLineSet]);

  const printHtml = useMemo(() => {
    if (!printActive) return '';
    if (tab.isPlainText) {
      const ext = tab.name.includes('.')
        ? tab.name.split('.').pop()?.toLowerCase() || 'text'
        : 'text';
      const fence = '``````';
      return renderAntigravityMarkdown(
        `# ${tab.name}\n\n${fence}${ext}\n${tab.content}\n${fence}`,
        1
      );
    }
    return renderAntigravityMarkdown(tab.content, 1);
  }, [printActive, tab.content, tab.isPlainText, tab.name]);

  const printWatermarkHtml = useMemo(() => {
    if (!printActive) return '';
    return buildWatermarkSvgHtml(config.watermark, tab.name);
  }, [printActive, config.watermark, tab.name]);

  return (
    <div
      className={`gomd-editor-workspace mode-${effectiveMode} ${
        config.focusMode ? 'focus-mode-enabled' : ''
      }`}
    >
      {/* MODE 1: Typora-Style Seamless Live Preview */}
      {effectiveMode === 'live' && (
        <div
          ref={liveDomRef}
          className="gomd-live-canvas"
          onClick={(e) => {
            if (e.target === e.currentTarget && editingBlockIdx !== null) {
              commitActiveBlock(null);
            }
          }}
        >
          <div className="gomd-live-document">
            {blocks.map((block, idx) => {
              const isEditing = editingBlockIdx === idx;
              const blockDiagnostics = diagnostics.filter(
                (d) =>
                  d.line >= block.startLine &&
                  (d.line <= block.endLine ||
                    (idx === blocks.length - 1 && d.line > block.endLine))
              );
              const hasBlockError = blockDiagnostics.length > 0;
              return (
                <div
                  key={block.id}
                  data-block-idx={idx}
                  data-start-line={block.startLine}
                  data-end-line={block.endLine}
                  className={`gomd-block-wrapper ${
                    isEditing ? 'is-editing' : 'is-rendered'
                  } ${hasBlockError ? 'has-block-error' : ''} ${
                    idx >= 10 && !isEditing ? 'gomd-deferred-block' : ''
                  }`}
                >
                  {isEditing ? (
                    <div className="gomd-inline-editor-card no-print">
                      <div className="gomd-inline-editor-bar">
                        <span className="gomd-inline-badge">
                          {block.type.toUpperCase()} · L{block.startLine}
                          {block.endLine > block.startLine ? `–L${block.endLine}` : ''}
                        </span>
                        <span className="gomd-inline-hint">{t.editingBlockHint}</span>
                        <button
                          type="button"
                          className="gomd-inline-done-btn"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            commitActiveBlock(null);
                          }}
                        >
                          {t.doneEditing}
                        </button>
                      </div>
                      {blockDiagnostics.map((d, dIdx) => (
                        <div
                          key={`${d.line}-${dIdx}`}
                          className="gomd-inline-diag-banner"
                        >
                          <div className="gomd-inline-diag-top">
                            <span className="gomd-diag-line-badge">
                              {t.ln} {d.line}
                            </span>
                            <span className="gomd-inline-diag-msg">
                              {config.language === 'zh' ? d.messageZh : d.messageEn}
                            </span>
                          </div>
                          <div className="gomd-inline-diag-bottom">
                            <span className="gomd-inline-diag-sug">
                              <strong>{t.syntaxSuggestionPrefix}</strong>
                              {config.language === 'zh' ? d.suggestionZh : d.suggestionEn}
                            </span>
                            {d.quickFix && (
                              <button
                                type="button"
                                className="gomd-diag-action-btn primary"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setEditingBlockIdx(null);
                                  onApplyQuickFix(d);
                                }}
                              >
                                <span>
                                  {config.language === 'zh'
                                    ? d.quickFix.labelZh
                                    : d.quickFix.labelEn}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                      <textarea
                        ref={blockTextareaRef}
                        className="gomd-inline-textarea"
                        value={editingBlockText}
                        onChange={(e) => setEditingBlockText(e.target.value)}
                        onBlur={() => commitActiveBlock(null)}
                        onPaste={(e) => handlePasteImage(e, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            commitActiveBlock(null);
                            return;
                          }
                          if (
                            handleCodeEditorKeyDown({
                              e,
                              value: editingBlockText,
                              fileName: tab.name,
                              onApplyEdit: (nextVal, selStart, selEnd = selStart) => {
                                const el = e.currentTarget;
                                setEditingBlockText(nextVal);
                                setTimeout(() => {
                                  el.selectionStart = selStart;
                                  el.selectionEnd = selEnd;
                                }, 0);
                              },
                            })
                          ) {
                            return;
                          }
                          // Smooth Up/Down arrow block navigation like Typora
                          if (e.key === 'ArrowUp' && idx > 0) {
                            const el = e.currentTarget;
                            const beforeCursor = editingBlockText.slice(0, el.selectionStart);
                            if (!beforeCursor.includes('\n')) {
                              e.preventDefault();
                              commitActiveBlock(idx - 1);
                            }
                          } else if (e.key === 'ArrowDown' && idx < blocks.length - 1) {
                            const el = e.currentTarget;
                            const afterCursor = editingBlockText.slice(el.selectionEnd);
                            if (!afterCursor.includes('\n')) {
                              e.preventDefault();
                              commitActiveBlock(idx + 1);
                            }
                          }
                        }}
                      />
                    </div>
                  ) : (
                    <RenderedMarkdownBlock
                      raw={block.raw}
                      startLine={block.startLine}
                      className="gomd-rendered-block agy-markdown-body"
                      title={t.clickToEditHint}
                      blockIdx={idx}
                      onBlockClick={stableBlockClick}
                    />
                  )}
                </div>
              );
            })}

            {/* Clickable bottom area to append new content effortlessly */}
            <div
              className="gomd-live-append-zone no-print"
              onClick={() => {
                if (editingBlockIdx !== null) {
                  commitActiveBlock(null);
                  return;
                }
                if (blocks.length > 0) {
                  startEditingBlock(blocks.length - 1);
                } else {
                  onChangeContent('# 新文件標題\n\n開始輸入內容...');
                }
              }}
            >
              <span>+ {t.clickToEditHint}</span>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2 & 3: Source Code Editor with Antigravity Multi-Color Syntax Highlighting */}
      {(effectiveMode === 'source' || effectiveMode === 'split') && (
        <div className="gomd-source-pane no-print">
          <div ref={gutterRef} className="gomd-line-gutter" aria-hidden="true">
            {Array.from({ length: lineCount }).map((_, i) => {
              const ln = i + 1;
              const lineDiags = diagnosticsByLine.get(ln);
              const hasErr = Boolean(lineDiags && lineDiags.length > 0);
              const errTooltip = hasErr
                ? lineDiags!
                    .map((d) => (config.language === 'zh' ? d.messageZh : d.messageEn))
                    .join('\n')
                : undefined;
              return (
                <div
                  key={ln}
                  className={`gomd-gutter-num ${
                    tab.cursorLine === ln ? 'active-line' : ''
                  } ${hasErr ? 'has-error' : ''}`}
                  title={errTooltip}
                >
                  {hasErr && <span className="gomd-gutter-error-dot" />}
                  {ln}
                </div>
              );
            })}
          </div>
          <div className="gomd-source-editor-wrapper">
            {detectedCodeSuggestion && (
              <div className="gomd-detected-lang-floating no-print">
                <button
                  type="button"
                  className="gomd-detected-lang-pill"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onApplyDetectedFence(detectedCodeSuggestion);
                  }}
                  title={`${t.detectedLangPrefix} ${detectedCodeSuggestion.displayName} (L${detectedCodeSuggestion.startLine}–L${detectedCodeSuggestion.endLine})`}
                >
                  <Code size={12} aria-hidden="true" />
                  <span>
                    {t.detectedLangPrefix}{' '}
                    <strong>{detectedCodeSuggestion.displayName}</strong> ·{' '}
                    {detectedCodeSuggestion.mode === 'tag-fence'
                      ? t.tagFenceAction
                      : t.wrapFenceAction}{' '}
                    <code>{`\`\`\`${detectedCodeSuggestion.langId}`}</code>
                  </span>
                </button>
              </div>
            )}
            <div
              ref={highlightBackdropRef}
              className="gomd-source-backdrop"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: highlightedSourceHtml }}
            />
            <textarea
              ref={sourceTextareaRef}
              className="gomd-source-textarea"
              value={tab.content}
              spellCheck={false}
              onChange={(e) => updateSourceCursor(e.currentTarget)}
              onClick={(e) => updateSourceCursor(e.currentTarget)}
              onKeyUp={(e) => updateSourceCursor(e.currentTarget)}
              onScroll={handleSourceScroll}
              onPaste={(e) => handlePasteImage(e, false)}
              onKeyDown={(e) => {
                handleCodeEditorKeyDown({
                  e,
                  value: tab.content,
                  fileName: tab.name,
                  onApplyEdit: (nextVal, selStart, selEnd = selStart) => {
                    const el = e.currentTarget;
                    const upToCursor = nextVal.slice(0, selStart);
                    const lines = upToCursor.split('\n');
                    const ln = lines.length;
                    const col = lines[lines.length - 1].length + 1;
                    onChangeContent(nextVal, ln, col);
                    setTimeout(() => {
                      el.selectionStart = selStart;
                      el.selectionEnd = selEnd;
                    }, 0);
                  },
                });
              }}
            />
          </div>
        </div>
      )}

      {/* MODE 3: Bi-Directionally Synchronized Antigravity Preview Pane (Right Pane of Split View) */}
      {effectiveMode === 'split' && (
        <div
          ref={splitPreviewRef}
          className="gomd-split-preview-pane no-print"
          onScroll={handlePreviewScroll}
        >
          <div
            className="gomd-live-document agy-markdown-body gomd-rendered-block"
            onClick={(e) => handleRenderedClick(e)}
          >
            {blocks.map((block, idx) => (
              <RenderedMarkdownBlock
                key={block.id}
                raw={block.raw}
                startLine={block.startLine}
                dataBlockIdx={idx}
                dataStartLine={block.startLine}
                dataEndLine={block.endLine}
                className="gomd-split-block"
              />
            ))}
          </div>
        </div>
      )}

      {/* Print-only container so Ctrl+P / Export PDF works from ANY mode */}
      <div
        ref={printContainerRef}
        className="print-only agy-markdown-body"
        dangerouslySetInnerHTML={{
          __html: printHtml,
        }}
      />

      {/* Print-only fixed watermark overlay rendered across all printed pages */}
      {printWatermarkHtml && (
        <div
          className="print-only gomd-print-watermark-overlay"
          aria-hidden="true"
          dangerouslySetInnerHTML={{
            __html: printWatermarkHtml,
          }}
        />
      )}

      {/* Mermaid Diagram Fullscreen Zoom Modal (Native Top-Layer <dialog>) */}
      <dialog
        ref={zoomDialogRef}
        className="gomd-zoom-dialog no-print"
        aria-labelledby="gomd-zoom-title"
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setZoomedSvg(null)}
        onPointerDown={(e) => {
          if ('closedBy' in HTMLDialogElement.prototype) return;
          const dialog = zoomDialogRef.current;
          if (!dialog || e.target !== dialog) {
            zoomPointerDownOutsideRef.current = false;
            return;
          }
          const rect = dialog.getBoundingClientRect();
          zoomPointerDownOutsideRef.current =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
        }}
        onPointerUp={(e) => {
          if ('closedBy' in HTMLDialogElement.prototype) return;
          const dialog = zoomDialogRef.current;
          if (!dialog || !zoomPointerDownOutsideRef.current || e.target !== dialog) {
            zoomPointerDownOutsideRef.current = false;
            return;
          }
          zoomPointerDownOutsideRef.current = false;
          const rect = dialog.getBoundingClientRect();
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (outside) dialog.close();
        }}
      >
        {zoomedSvg && (
          <div className="gomd-zoom-card">
            <div className="gomd-zoom-header">
              <span id="gomd-zoom-title">Mermaid Diagram Preview</span>
              <button
                type="button"
                className="gomd-btn-cement"
                aria-label={t.closeModal}
                onClick={() => zoomDialogRef.current?.close()}
              >
                {t.closeModal}
              </button>
            </div>
            <div
              className="gomd-zoom-body"
              dangerouslySetInnerHTML={{ __html: zoomedSvg }}
            />
          </div>
        )}
      </dialog>
    </div>
  );
};
