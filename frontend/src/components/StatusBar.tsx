import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Code,
  Columns,
  Crosshair,
  AlignCenter,
  CheckCircle2,
  AlertTriangle,
  Wand2,
  RefreshCw,
  ChevronUp,
  CornerDownRight,
} from 'lucide-react';
import { AppConfig, EditorMode, TabItem } from '../types';
import { I18N } from '../i18n';
import {
  SyntaxDiagnostic,
  getDocumentLanguageLabel,
} from '../utils/syntaxChecker';
import { DetectedCodeSuggestion } from '../utils/sourceHighlighter';

interface StatusBarProps {
  config: AppConfig;
  activeTab: TabItem | null;
  diagnostics: SyntaxDiagnostic[];
  detectedCodeSuggestion: DetectedCodeSuggestion | null;
  onUpdateConfig: (partial: Partial<AppConfig>) => void;
  onJumpToLine: (line: number, expandBlock?: boolean) => void;
  onApplyQuickFix: (diag: SyntaxDiagnostic) => void;
  onApplyDetectedFence: (suggestion: DetectedCodeSuggestion) => void;
  onEncodingAction: (actionOrEncoding: string) => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  config,
  activeTab,
  diagnostics,
  detectedCodeSuggestion,
  onUpdateConfig,
  onJumpToLine,
  onApplyQuickFix,
  onApplyDetectedFence,
  onEncodingAction,
}) => {
  const t = I18N[config.language];
  const [issueCursor, setIssueCursor] = useState(0);
  const [diagMenuOpen, setDiagMenuOpen] = useState(false);
  const [encMenuOpen, setEncMenuOpen] = useState(false);
  const diagMenuRef = useRef<HTMLDivElement | null>(null);
  const encMenuRef = useRef<HTMLDivElement | null>(null);
  const diagTriggerRef = useRef<HTMLButtonElement | null>(null);
  const encTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (diagnostics.length === 0) {
      setDiagMenuOpen(false);
    }
  }, [diagnostics.length]);

  useEffect(() => {
    if (!encMenuOpen && !diagMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const targetNode = e.target as Node;
      if (encMenuOpen && encMenuRef.current && !encMenuRef.current.contains(targetNode)) {
        setEncMenuOpen(false);
      }
      if (diagMenuOpen && diagMenuRef.current && !diagMenuRef.current.contains(targetNode)) {
        setDiagMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (encMenuOpen) {
        e.preventDefault();
        setEncMenuOpen(false);
        encTriggerRef.current?.focus();
      } else if (diagMenuOpen) {
        e.preventDefault();
        setDiagMenuOpen(false);
        diagTriggerRef.current?.focus();
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [encMenuOpen, diagMenuOpen]);

  const { charCount, lineCount, wordCount } = useMemo(() => {
    if (!activeTab) {
      return { charCount: 0, lineCount: 0, wordCount: 0 };
    }
    const text = activeTab.content || '';
    const chars = text.length;
    const lines = text.split('\n').length;
    // Count CJK characters + English words accurately
    const cjkMatches = text.match(/[\u4e00-\u9fa5]/g) || [];
    const wordMatches = text
      .replace(/[\u4e00-\u9fa5]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return {
      charCount: chars,
      lineCount: lines,
      wordCount: cjkMatches.length + wordMatches.length,
    };
  }, [activeTab?.content]);

  const setMode = (mode: EditorMode) => {
    onUpdateConfig({ editorMode: mode });
  };

  const handleToggleDiagMenuAndJump = () => {
    if (diagnostics.length === 0) return;
    const idx = issueCursor % diagnostics.length;
    const target = diagnostics[idx];
    setIssueCursor((prev) => (prev + 1) % diagnostics.length);
    setDiagMenuOpen((prev) => !prev);
    setEncMenuOpen(false);
    onJumpToLine(target.line, true);
  };

  const issueTooltip =
    diagnostics.length > 0
      ? diagnostics
          .slice(0, 6)
          .map(
            (d) =>
              `[${t.ln} ${d.line}] ${
                config.language === 'zh' ? d.messageZh : d.messageEn
              }\n  -> ${config.language === 'zh' ? d.suggestionZh : d.suggestionEn}`
          )
          .join('\n') +
        (diagnostics.length > 6 ? `\n... (+${diagnostics.length - 6})` : '') +
        `\n(${t.syntaxJumpHint})`
      : t.syntaxOk;

  const langBadgeLabel = activeTab
    ? getDocumentLanguageLabel(activeTab.name, t.plainTextBadge, t.markdownBadge)
    : '';

  const encodingOptions = [
    { id: 'utf-8', label: t.encUtf8 },
    { id: 'cp950', label: t.encBig5 },
    { id: 'gb18030', label: t.encGbk },
    { id: 'utf-16', label: t.encUtf16 },
    { id: 'cp1252', label: t.encCp1252 },
  ];

  return (
    <footer className="gomd-statusbar no-print">
      <div className="gomd-status-left">
        <div className="gomd-mode-switcher" role="group" aria-label="Editor Mode">
          <button
            type="button"
            className={`gomd-status-btn ${config.editorMode === 'live' ? 'active' : ''}`}
            onClick={() => setMode('live')}
            title="Live Preview Mode (Ctrl+1)"
            aria-pressed={config.editorMode === 'live'}
          >
            <Eye size={13} aria-hidden="true" />
            <span>{t.modeLive}</span>
          </button>
          <button
            type="button"
            className={`gomd-status-btn ${config.editorMode === 'source' ? 'active' : ''}`}
            onClick={() => setMode('source')}
            title="Source Code Mode (Ctrl+/)"
            aria-pressed={config.editorMode === 'source'}
          >
            <Code size={13} aria-hidden="true" />
            <span>{t.modeSource}</span>
          </button>
          <button
            type="button"
            className={`gomd-status-btn ${config.editorMode === 'split' ? 'active' : ''}`}
            onClick={() => setMode('split')}
            title="Split View Mode (Ctrl+\)"
            aria-pressed={config.editorMode === 'split'}
          >
            <Columns size={13} aria-hidden="true" />
            <span>{t.modeSplit}</span>
          </button>
        </div>

        <div className="gomd-status-divider" />

        <button
          type="button"
          className={`gomd-status-btn ${config.focusMode ? 'active' : ''}`}
          onClick={() => onUpdateConfig({ focusMode: !config.focusMode })}
          title={t.focusMode}
          aria-pressed={config.focusMode}
        >
          <Crosshair size={13} aria-hidden="true" />
          <span>{t.focusMode}</span>
        </button>

        <button
          type="button"
          className={`gomd-status-btn ${config.typewriterMode ? 'active' : ''}`}
          onClick={() => onUpdateConfig({ typewriterMode: !config.typewriterMode })}
          title={t.typewriterMode}
          aria-pressed={config.typewriterMode}
        >
          <AlignCenter size={13} aria-hidden="true" />
          <span>{t.typewriterMode}</span>
        </button>
      </div>

      {activeTab && (
        <div className="gomd-status-right">
          {diagnostics.length === 0 ? (
            <span className="gomd-status-syntax is-ok" title={t.syntaxOk}>
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>{t.syntaxOk}</span>
            </span>
          ) : (
            <div
              className="gomd-diag-menu-wrapper"
              ref={diagMenuRef}
              onMouseDown={(e) => e.preventDefault()}
            >
              <button
                ref={diagTriggerRef}
                type="button"
                className="gomd-status-syntax has-issues"
                onClick={handleToggleDiagMenuAndJump}
                title={issueTooltip}
                aria-expanded={diagMenuOpen}
                aria-haspopup="menu"
              >
                <AlertTriangle size={12} aria-hidden="true" />
                <span>
                  {diagnostics.length} {t.syntaxIssues}
                </span>
                <ChevronUp size={11} aria-hidden="true" />
              </button>

              {diagMenuOpen && (
                <div className="gomd-diag-dropdown" role="menu">
                  <div className="gomd-diag-header">
                    <span>
                      {t.syntaxMenuTitle} ({diagnostics.length})
                    </span>
                  </div>
                  <div className="gomd-diag-list">
                    {diagnostics.map((d, i) => {
                      const msg = config.language === 'zh' ? d.messageZh : d.messageEn;
                      const sug =
                        config.language === 'zh' ? d.suggestionZh : d.suggestionEn;
                      return (
                        <div
                          key={`${d.line}-${d.rule}-${i}`}
                          className="gomd-diag-item"
                          onClick={() => onJumpToLine(d.line, true)}
                        >
                          <div className="gomd-diag-item-top">
                            <span className="gomd-diag-line-badge">
                              {t.ln} {d.line}
                            </span>
                            <span className="gomd-diag-msg">{msg}</span>
                          </div>
                          <div className="gomd-diag-suggestion">
                            <CornerDownRight
                              size={12}
                              className="gomd-diag-sug-icon"
                              aria-hidden="true"
                            />
                            <span>
                              <strong>{t.syntaxSuggestionPrefix}</strong>
                              {sug}
                            </span>
                          </div>
                          <div className="gomd-diag-actions">
                            <button
                              type="button"
                              className="gomd-diag-action-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                onJumpToLine(d.line, true);
                              }}
                            >
                              <span>
                                {t.syntaxJumpBtn} ({t.ln} {d.line})
                              </span>
                            </button>
                            {d.quickFix && (
                              <button
                                type="button"
                                className="gomd-diag-action-btn primary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onApplyQuickFix(d);
                                }}
                              >
                                <Wand2 size={11} aria-hidden="true" />
                                <span>
                                  {config.language === 'zh'
                                    ? d.quickFix.labelZh
                                    : d.quickFix.labelEn}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="gomd-status-divider" />

          <span className="gomd-status-item">
            {t.ln} {activeTab.cursorLine}, {t.col} {activeTab.cursorCol}
          </span>
          <span className="gomd-status-item">
            {t.words}: <strong>{wordCount}</strong>
          </span>
          <span className="gomd-status-item">
            {t.chars}: <strong>{charCount}</strong>
          </span>
          <span className="gomd-status-item">
            {t.lines}: <strong>{lineCount}</strong>
          </span>

          <div className="gomd-encoding-menu-wrapper" ref={encMenuRef}>
            <button
              ref={encTriggerRef}
              type="button"
              className={`gomd-status-badge gomd-encoding-btn ${
                (activeTab.encoding || '').includes('FIXED') ? 'is-fixed' : ''
              }`}
              onClick={() => {
                setEncMenuOpen((prev) => !prev);
                setDiagMenuOpen(false);
              }}
              title={t.encodingMenuHint}
              aria-expanded={encMenuOpen}
              aria-haspopup="menu"
            >
              <span>{activeTab.encoding || 'UTF-8'}</span>
              <ChevronUp size={11} aria-hidden="true" />
            </button>

            {encMenuOpen && (
              <div className="gomd-encoding-dropdown" role="menu">
                <div className="gomd-encoding-header">{t.encodingMenuTitle}</div>
                <button
                  type="button"
                  role="menuitem"
                  className="gomd-encoding-item primary-action"
                  onClick={() => {
                    setEncMenuOpen(false);
                    onEncodingAction('mojibake');
                  }}
                >
                  <Wand2 size={13} aria-hidden="true" />
                  <span>{t.fixMojibakeAction}</span>
                </button>

                <div className="gomd-encoding-divider" role="separator" />
                <div className="gomd-encoding-subheader">
                  <RefreshCw size={11} aria-hidden="true" />
                  <span>{t.reopenWithEncodingTitle}</span>
                </div>

                {encodingOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    className="gomd-encoding-item"
                    onClick={() => {
                      setEncMenuOpen(false);
                      onEncodingAction(opt.id);
                    }}
                  >
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {detectedCodeSuggestion && (
            <button
              type="button"
              className="gomd-status-badge gomd-detected-status-btn"
              onClick={() => onApplyDetectedFence(detectedCodeSuggestion)}
              title={`${t.detectedLangPrefix} ${detectedCodeSuggestion.displayName} · ${
                detectedCodeSuggestion.mode === 'tag-fence'
                  ? t.tagFenceAction
                  : t.wrapFenceAction
              } \`\`\`${detectedCodeSuggestion.langId}`}
            >
              <Code size={11} aria-hidden="true" />
              <span>
                {t.detectedLangPrefix}: {detectedCodeSuggestion.displayName} (
                {`\`\`\`${detectedCodeSuggestion.langId}`})
              </span>
            </button>
          )}

          <span className="gomd-status-badge accent">{langBadgeLabel}</span>
        </div>
      )}
    </footer>
  );
};
