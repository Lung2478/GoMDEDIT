import React, { useEffect, useRef, useState } from 'react';
import {
  FilePlus,
  FolderOpen,
  FileText,
  Save,
  Download,
  Printer,
  Sun,
  Moon,
  PanelLeft,
  Bold,
  Italic,
  Heading2,
  Table,
  AlertCircle,
  GitBranch,
  Layers,
  Sigma,
  Code2,
  Search,
  ChevronDown,
  Clock,
  FileCheck,
  BookOpen,
  Wand2,
} from 'lucide-react';
import { AppConfig } from '../types';
import { I18N } from '../i18n';

interface TopNavbarProps {
  config: AppConfig;
  isDirty: boolean;
  onUpdateConfig: (partial: Partial<AppConfig>) => void;
  onNewTab: () => void;
  onOpenFile: () => void;
  onOpenFolder: () => void;
  onOpenWelcome: () => void;
  onOpenRecentFile: (filePath: string) => void;
  onSave: () => void;
  onSaveAs: () => void;
  onExportHtml: () => void;
  onPrintPdf: () => void;
  onInsertSnippet: (snippetType: string) => void;
  onFormatDocument: () => void;
  onToggleSearch: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  config,
  isDirty,
  onUpdateConfig,
  onNewTab,
  onOpenFile,
  onOpenFolder,
  onOpenWelcome,
  onOpenRecentFile,
  onSave,
  onSaveAs,
  onExportHtml,
  onPrintPdf,
  onInsertSnippet,
  onFormatDocument,
  onToggleSearch,
}) => {
  const t = I18N[config.language];
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) {
        e.preventDefault();
        setMenuOpen(false);
        fileMenuTriggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const runMenuAction = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  return (
    <nav className="gomd-navbar no-print" aria-label="Main Toolbar">
      <div className="gomd-nav-left">
        {/* GoMDEDIT Architectural Cement Gray Brand Logo */}
        <div className="brand-logo" title="GoMDEDIT — Markdown & Text Editor">
          <div className="logo-box">
            <div className="logo-md">MD</div>
            <div className="logo-icon">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9"></path>
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
              </svg>
            </div>
          </div>
          <div className="logo-text">
            Go<span className="highlight">MDEDIT</span>
          </div>
        </div>

        <button
          type="button"
          className={`gomd-icon-btn ${config.sidebarOpen ? 'active' : ''}`}
          onClick={() => onUpdateConfig({ sidebarOpen: !config.sidebarOpen })}
          title="Toggle Sidebar (Ctrl+Shift+L)"
          aria-label="Toggle Sidebar"
          aria-pressed={config.sidebarOpen}
        >
          <PanelLeft size={17} aria-hidden="true" />
        </button>

        <div className="gomd-divider" />

        {/* Unified "File ▾" Dropdown Menu + Quick Save Icon Button */}
        <div className="gomd-file-menu-wrapper" ref={menuRef}>
          <button
            ref={fileMenuTriggerRef}
            type="button"
            className={`gomd-tool-btn gomd-file-menu-trigger ${menuOpen ? 'active' : ''}`}
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
          >
            <FolderOpen size={15} aria-hidden="true" />
            <span>{t.fileMenu || (config.language === 'zh' ? '檔案' : 'File')}</span>
            <ChevronDown size={13} aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="gomd-file-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onNewTab)}
              >
                <span className="gomd-dropdown-left">
                  <FilePlus size={14} aria-hidden="true" />
                  <span>{t.newFile}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+N</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onOpenFile)}
              >
                <span className="gomd-dropdown-left">
                  <FileText size={14} aria-hidden="true" />
                  <span>{t.openFile}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+O</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onOpenFolder)}
              >
                <span className="gomd-dropdown-left">
                  <FolderOpen size={14} aria-hidden="true" />
                  <span>{t.openFolder}</span>
                </span>
              </button>

              <div className="gomd-dropdown-divider" role="separator" />

              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onSave)}
              >
                <span className="gomd-dropdown-left">
                  <Save size={14} aria-hidden="true" />
                  <span>{t.save}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+S</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onSaveAs)}
              >
                <span className="gomd-dropdown-left">
                  <FileCheck size={14} aria-hidden="true" />
                  <span>{t.saveAs}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+Shift+S</kbd>
              </button>

              <div className="gomd-dropdown-divider" role="separator" />

              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onExportHtml)}
              >
                <span className="gomd-dropdown-left">
                  <Download size={14} aria-hidden="true" />
                  <span>{t.exportHtml}</span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onPrintPdf)}
              >
                <span className="gomd-dropdown-left">
                  <Printer size={14} aria-hidden="true" />
                  <span>{t.exportPdf}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+P</kbd>
              </button>

              <div className="gomd-dropdown-divider" role="separator" />

              <button
                type="button"
                role="menuitem"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onOpenWelcome)}
              >
                <span className="gomd-dropdown-left">
                  <BookOpen size={14} aria-hidden="true" />
                  <span>{t.openWelcomeGuide}</span>
                </span>
              </button>

              {config.recentFiles.length > 0 && (
                <>
                  <div className="gomd-dropdown-divider" role="separator" />
                  <div className="gomd-dropdown-section-label">
                    <Clock size={12} aria-hidden="true" />
                    <span>{t.recentFilesTitle}</span>
                  </div>
                  {config.recentFiles.slice(0, 6).map((rf) => {
                    const base = rf.split(/[\\/]/).pop() || rf;
                    return (
                      <button
                        key={rf}
                        type="button"
                        role="menuitem"
                        className="gomd-dropdown-item recent-file-item"
                        onClick={() => runMenuAction(() => onOpenRecentFile(rf))}
                        title={rf}
                      >
                        <span className="gomd-dropdown-left">
                          <FileText size={13} aria-hidden="true" />
                          <span className="gomd-recent-filename">{base}</span>
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>

        {/* Compact Quick-Save Icon Button */}
        <button
          type="button"
          className={`gomd-icon-btn gomd-quicksave-btn ${isDirty ? 'is-dirty' : ''}`}
          onClick={onSave}
          title={`${t.save} (Ctrl+S)`}
          aria-label={t.save}
        >
          <Save size={16} aria-hidden="true" />
          {isDirty && <span className="gomd-quicksave-dot" aria-hidden="true" />}
        </button>

        <div className="gomd-divider" />

        {/* Antigravity Quick Insert Toolbar */}
        <div className="gomd-toolbar-group gomd-format-bar">
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('heading')}
            title={t.insertHeading}
            aria-label={t.insertHeading}
          >
            <Heading2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('bold')}
            title={t.insertBold}
            aria-label={t.insertBold}
          >
            <Bold size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('italic')}
            title={t.insertItalic}
            aria-label={t.insertItalic}
          >
            <Italic size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('table')}
            title={t.insertTable}
            aria-label={t.insertTable}
          >
            <Table size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('alert')}
            title={t.insertAlert}
            aria-label={t.insertAlert}
          >
            <AlertCircle size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('mermaid')}
            title={t.insertMermaid}
            aria-label={t.insertMermaid}
          >
            <GitBranch size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('carousel')}
            title={t.insertCarousel}
            aria-label={t.insertCarousel}
          >
            <Layers size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('math')}
            title={t.insertMath}
            aria-label={t.insertMath}
          >
            <Sigma size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('code')}
            title={t.insertCode}
            aria-label={t.insertCode}
          >
            <Code2 size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={onFormatDocument}
            title={t.formatCode}
            aria-label={t.formatCode}
          >
            <Wand2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Right Controls: Search, Auto-Save, Theme, Language (Always visible, never clipped) */}
      <div className="gomd-nav-right">
        <button
          type="button"
          className="gomd-icon-btn"
          onClick={onToggleSearch}
          title="Find & Replace (Ctrl+F / Ctrl+H)"
          aria-label="Find and Replace"
        >
          <Search size={16} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`gomd-autosave-toggle ${config.autoSave ? 'active' : ''}`}
          onClick={() => onUpdateConfig({ autoSave: !config.autoSave })}
          title={t.autoSave}
          aria-pressed={config.autoSave}
        >
          <span>{t.autoSave}</span>
        </button>

        <button
          type="button"
          className="gomd-icon-btn"
          onClick={() => onUpdateConfig({ theme: config.theme === 'light' ? 'dark' : 'light' })}
          title={
            config.theme === 'light'
              ? 'Switch to Dark Cement Mode'
              : 'Switch to Light Cement Mode'
          }
          aria-label={
            config.theme === 'light'
              ? 'Switch to Dark Cement Mode'
              : 'Switch to Light Cement Mode'
          }
        >
          {config.theme === 'light' ? (
            <Moon size={16} aria-hidden="true" />
          ) : (
            <Sun size={16} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className="lang-switch"
          onClick={() => onUpdateConfig({ language: config.language === 'zh' ? 'en' : 'zh' })}
          aria-label={
            config.language === 'zh' ? 'Switch language to English' : '切換語言為繁體中文'
          }
        >
          {config.language === 'zh' ? 'EN' : '中'}
        </button>
      </div>
    </nav>
  );
};
