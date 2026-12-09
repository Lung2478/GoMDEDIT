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

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const runMenuAction = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  return (
    <nav className="gomd-navbar no-print">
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
        >
          <PanelLeft size={17} />
        </button>

        <div className="gomd-divider" />

        {/* Unified "File ▾" Dropdown Menu + Quick Save Icon Button */}
        <div className="gomd-file-menu-wrapper" ref={menuRef}>
          <button
            type="button"
            className={`gomd-tool-btn gomd-file-menu-trigger ${menuOpen ? 'active' : ''}`}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <FolderOpen size={15} />
            <span>{t.fileMenu || (config.language === 'zh' ? '檔案' : 'File')}</span>
            <ChevronDown size={13} />
          </button>

          {menuOpen && (
            <div className="gomd-file-dropdown">
              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onNewTab)}
              >
                <span className="gomd-dropdown-left">
                  <FilePlus size={14} />
                  <span>{t.newFile}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+N</kbd>
              </button>

              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onOpenFile)}
              >
                <span className="gomd-dropdown-left">
                  <FileText size={14} />
                  <span>{t.openFile}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+O</kbd>
              </button>

              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onOpenFolder)}
              >
                <span className="gomd-dropdown-left">
                  <FolderOpen size={14} />
                  <span>{t.openFolder}</span>
                </span>
              </button>

              <div className="gomd-dropdown-divider" />

              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onSave)}
              >
                <span className="gomd-dropdown-left">
                  <Save size={14} />
                  <span>{t.save}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+S</kbd>
              </button>

              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onSaveAs)}
              >
                <span className="gomd-dropdown-left">
                  <FileCheck size={14} />
                  <span>{t.saveAs}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+Shift+S</kbd>
              </button>

              <div className="gomd-dropdown-divider" />

              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onExportHtml)}
              >
                <span className="gomd-dropdown-left">
                  <Download size={14} />
                  <span>{t.exportHtml}</span>
                </span>
              </button>

              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onPrintPdf)}
              >
                <span className="gomd-dropdown-left">
                  <Printer size={14} />
                  <span>{t.exportPdf}</span>
                </span>
                <kbd className="gomd-kbd">Ctrl+P</kbd>
              </button>

              <div className="gomd-dropdown-divider" />

              <button
                type="button"
                className="gomd-dropdown-item"
                onClick={() => runMenuAction(onOpenWelcome)}
              >
                <span className="gomd-dropdown-left">
                  <BookOpen size={14} />
                  <span>{t.openWelcomeGuide}</span>
                </span>
              </button>

              {config.recentFiles.length > 0 && (
                <>
                  <div className="gomd-dropdown-divider" />
                  <div className="gomd-dropdown-section-label">
                    <Clock size={12} />
                    <span>{t.recentFilesTitle}</span>
                  </div>
                  {config.recentFiles.slice(0, 6).map((rf) => {
                    const base = rf.split(/[\\/]/).pop() || rf;
                    return (
                      <button
                        key={rf}
                        type="button"
                        className="gomd-dropdown-item recent-file-item"
                        onClick={() => runMenuAction(() => onOpenRecentFile(rf))}
                        title={rf}
                      >
                        <span className="gomd-dropdown-left">
                          <FileText size={13} />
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
        >
          <Save size={16} />
          {isDirty && <span className="gomd-quicksave-dot" />}
        </button>

        <div className="gomd-divider" />

        {/* Antigravity Quick Insert Toolbar */}
        <div className="gomd-toolbar-group gomd-format-bar">
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('heading')}
            title={t.insertHeading}
          >
            <Heading2 size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('bold')}
            title={t.insertBold}
          >
            <Bold size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('italic')}
            title={t.insertItalic}
          >
            <Italic size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('table')}
            title={t.insertTable}
          >
            <Table size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('alert')}
            title={t.insertAlert}
          >
            <AlertCircle size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('mermaid')}
            title={t.insertMermaid}
          >
            <GitBranch size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('carousel')}
            title={t.insertCarousel}
          >
            <Layers size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('math')}
            title={t.insertMath}
          >
            <Sigma size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={() => onInsertSnippet('code')}
            title={t.insertCode}
          >
            <Code2 size={16} />
          </button>
          <button
            type="button"
            className="gomd-icon-btn"
            onClick={onFormatDocument}
            title={t.formatCode}
          >
            <Wand2 size={16} />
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
        >
          <Search size={16} />
        </button>

        <button
          type="button"
          className={`gomd-autosave-toggle ${config.autoSave ? 'active' : ''}`}
          onClick={() => onUpdateConfig({ autoSave: !config.autoSave })}
          title={t.autoSave}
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
        >
          {config.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        <button
          type="button"
          className="lang-switch"
          onClick={() => onUpdateConfig({ language: config.language === 'zh' ? 'en' : 'zh' })}
        >
          {config.language === 'zh' ? 'EN' : '中'}
        </button>
      </div>
    </nav>
  );
};
