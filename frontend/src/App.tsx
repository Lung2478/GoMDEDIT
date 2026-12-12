import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { FilePlus, FileText, FolderOpen, BookOpen, Clock } from 'lucide-react';
import 'katex/dist/katex.min.css';
import 'highlight.js/styles/github-dark.css';
import './index.css';

import { AppConfig, FileTreeNode, TabItem } from './types';
import { I18N, WELCOME_MD_EN, WELCOME_MD_ZH } from './i18n';
import { DEFAULT_WATERMARK_CONFIG, desktopBridge } from './services/bridge';
import { extractOutline } from './utils/antigravityRenderer';
import { buildStandaloneHtmlDocument } from './utils/exportHtml';
import {
  validateDocumentSyntax,
  applyDiagnosticQuickFix,
  SyntaxDiagnostic,
} from './utils/syntaxChecker';
import {
  DetectedCodeSuggestion,
  analyzeDocumentCodeLanguage,
  applyDetectedCodeFence,
} from './utils/sourceHighlighter';
import { formatDocumentContent } from './utils/codeAssistant';
import { decodeFileArrayBuffer, restoreUtf8Mojibake } from './utils/encodingHelper';
import { TopNavbar } from './components/TopNavbar';
import { TabBar } from './components/TabBar';
import { Sidebar } from './components/Sidebar';
import { HybridEditor } from './components/HybridEditor';
import { StatusBar } from './components/StatusBar';
import { SearchBar, SearchTriggerRequest } from './components/SearchBar';
import { PrintWatermarkModal } from './components/PrintWatermarkModal';

function isPlainTextFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.md') || lower.endsWith('.markdown') || lower.endsWith('.mdx')) {
    return false;
  }
  return true;
}

function createWelcomeTab(lang: 'zh' | 'en'): TabItem {
  const content = lang === 'zh' ? WELCOME_MD_ZH : WELCOME_MD_EN;
  return {
    id: 'tab-welcome',
    path: null,
    name: 'Welcome_GoMDEDIT.md',
    baseDir: null,
    content,
    savedContent: content,
    encoding: 'UTF-8',
    isDirty: false,
    isPlainText: false,
    cursorLine: 1,
    cursorCol: 1,
  };
}

function getTabIdForFilePath(filePath: string): string {
  return `tab-file-${encodeURIComponent(filePath.trim().toLowerCase())}`;
}

export const App: React.FC = () => {
  const [config, setConfig] = useState<AppConfig>({
    theme: 'light',
    language: 'zh',
    autoSave: true,
    editorMode: 'live',
    focusMode: false,
    typewriterMode: false,
    sidebarOpen: true,
    sidebarTab: 'outline',
    recentFiles: [],
    recentFolders: [],
    lastFolder: '',
    watermark: { ...DEFAULT_WATERMARK_CONFIG },
  });

  const [tabs, setTabs] = useState<TabItem[]>(() => [createWelcomeTab('zh')]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-welcome');
  const [folderPath, setFolderPath] = useState<string | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [fileTree, setFileTree] = useState<FileTreeNode[]>([]);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchRequest, setSearchRequest] = useState<SearchTriggerRequest | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [jumpRequest, setJumpRequest] = useState<{
    line: number;
    expandBlock?: boolean;
    ts: number;
  } | null>(null);
  const [snippetRequest, setSnippetRequest] = useState<{ type: string; ts: number } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<SyntaxDiagnostic[]>([]);

  const liveDomRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const printResetTimerRef = useRef<number | null>(null);
  const lastValidatedTabIdRef = useRef<string>('');

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2800);
  }, []);

  // Helper to open external files (retaining Welcome tab and switching focus to the new tab)
  // and asynchronously load the parent folder tree in the background.
  const applyExternalFilesAndFolder = useCallback(
    (payload: {
      files?: any[];
      folderPath?: string | null;
      folderTreeObj?: any | null;
      config?: AppConfig;
    }) => {
      const lang: 'zh' | 'en' =
        payload.config?.language === 'en'
          ? 'en'
          : config.language === 'en'
          ? 'en'
          : 'zh';

      if (payload.config) {
        setConfig(payload.config);
        document.body.classList.toggle('theme-dark', payload.config.theme === 'dark');
      }

      const validFiles = (payload.files || []).filter((f) => f && f.success && f.path);
      if (validFiles.length > 0) {
        let anyFixed = false;
        let lastTargetTabId = '';
        let lastLineTarget: number | undefined;

        for (const sf of validFiles) {
          if (sf.mojibakeFixed) anyFixed = true;
          lastTargetTabId = getTabIdForFilePath(sf.path);
          if (sf.lineTarget) lastLineTarget = sf.lineTarget;
        }

        setTabs((prevTabs) => {
          const updated = prevTabs.map((tb) => {
            if (tb.id === 'tab-welcome' && !tb.isDirty && !tb.path && lang === 'en') {
              return createWelcomeTab('en');
            }
            return tb;
          });

          for (const sf of validFiles) {
            const normTarget = sf.path.toLowerCase();
            const existingIdx = updated.findIndex(
              (t) => t.path && t.path.toLowerCase() === normTarget
            );
            if (existingIdx >= 0) {
              lastTargetTabId = updated[existingIdx].id;
              if (sf.lineTarget) {
                updated[existingIdx] = {
                  ...updated[existingIdx],
                  cursorLine: sf.lineTarget,
                };
              }
            } else {
              const wasFixed = Boolean(sf.mojibakeFixed);
              const detId = getTabIdForFilePath(sf.path);
              const newTab: TabItem = {
                id: detId,
                path: sf.path,
                name: sf.name,
                baseDir: sf.baseDir || null,
                content: sf.content,
                savedContent: wasFixed ? '' : sf.content,
                encoding: sf.encoding || 'UTF-8',
                isDirty: wasFixed,
                isPlainText: isPlainTextFile(sf.name),
                cursorLine: sf.lineTarget || 1,
                cursorCol: 1,
              };
              updated.push(newTab);
              lastTargetTabId = detId;
            }
          }
          return updated;
        });

        if (lastTargetTabId) {
          setActiveTabId(lastTargetTabId);
        }
        if (lastLineTarget) {
          window.setTimeout(() => {
            setJumpRequest({ line: lastLineTarget!, ts: Date.now() });
          }, 90);
        }
        if (anyFixed) {
          showToast(I18N[lang].mojibakeFixedToast);
        }
      } else if (payload.config?.language === 'en') {
        setTabs((prevTabs) =>
          prevTabs.map((tb) => {
            if (tb.id === 'tab-welcome' && !tb.isDirty && !tb.path) {
              return createWelcomeTab('en');
            }
            return tb;
          })
        );
      }

      if (payload.folderTreeObj && payload.folderTreeObj.success) {
        setFolderPath(payload.folderTreeObj.folderPath);
        setFolderName(payload.folderTreeObj.folderName);
        setFileTree(payload.folderTreeObj.tree || []);
      } else if (payload.folderPath) {
        const targetDir = payload.folderPath;
        window.setTimeout(() => {
          desktopBridge.getFolderTree(targetDir).then((treeRes) => {
            if (treeRes && treeRes.success) {
              setFolderPath(treeRes.folderPath);
              setFolderName(treeRes.folderName);
              setFileTree(treeRes.tree || []);
            }
          });
        }, 40);
      }
    },
    [config.language, showToast]
  );

  // Register global receiver for Single-Instance IPC & Python loaded event verification
  useEffect(() => {
    window.__gomdeditOpenExternalFiles = (payload) => {
      if (!payload) return;
      applyExternalFilesAndFolder({
        files: payload.files || [],
        folderPath: payload.folderPath || null,
        config: payload.config,
      });
    };
    return () => {
      delete window.__gomdeditOpenExternalFiles;
    };
  }, [applyExternalFilesAndFolder]);

  // Load initial state from Python PyWebView bridge
  useEffect(() => {
    desktopBridge.getInitialState().then((init) => {
      const startupFilesList =
        init.startupFiles && init.startupFiles.length > 0
          ? init.startupFiles
          : init.startupFile
          ? [init.startupFile]
          : [];

      applyExternalFilesAndFolder({
        files: startupFilesList,
        folderPath: init.startupFolderPath || null,
        folderTreeObj: init.startupFolder || null,
        config: init.config,
      });
    });
  }, [applyExternalFilesAndFolder]);

  // Sync dark/light class to document body
  useEffect(() => {
    document.body.classList.toggle('theme-dark', config.theme === 'dark');
  }, [config.theme]);

  const updateConfig = useCallback((partial: Partial<AppConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      desktopBridge.saveConfig(partial);
      // If language changed and only untouched welcome tab is open, switch welcome language
      if (partial.language && partial.language !== prev.language) {
        setTabs((currTabs) =>
          currTabs.map((tb) => {
            if (tb.id === 'tab-welcome' && !tb.isDirty && !tb.path) {
              return createWelcomeTab(partial.language!);
            }
            return tb;
          })
        );
      }
      return next;
    });
  }, []);

  const activeTab = useMemo<TabItem | null>(() => {
    if (tabs.length === 0) return null;
    return tabs.find((t) => t.id === activeTabId) || tabs[0];
  }, [tabs, activeTabId]);

  const outline = useMemo(() => {
    if (!activeTab || activeTab.isPlainText) return [];
    return extractOutline(activeTab.content);
  }, [activeTab]);

  // 400ms debounced offline syntax checking (runs immediately on tab switch)
  useEffect(() => {
    if (!activeTab) {
      setDiagnostics([]);
      lastValidatedTabIdRef.current = '';
      return;
    }

    const isNewTabSwitch = lastValidatedTabIdRef.current !== activeTab.id;
    if (isNewTabSwitch) {
      lastValidatedTabIdRef.current = activeTab.id;
      setDiagnostics(validateDocumentSyntax(activeTab.content, activeTab.name));
      return;
    }

    const timer = window.setTimeout(() => {
      setDiagnostics(validateDocumentSyntax(activeTab.content, activeTab.name));
    }, 400);

    return () => window.clearTimeout(timer);
  }, [activeTab?.id, activeTab?.content, activeTab?.name]);

  // Update active tab content
  const handleContentChange = useCallback(
    (newContent: string, cursorLine?: number, cursorCol?: number) => {
      setTabs((prev) =>
        prev.map((tb) => {
          if (tb.id !== activeTabId) return tb;
          return {
            ...tb,
            content: newContent,
            isDirty: newContent !== tb.savedContent,
            cursorLine: cursorLine ?? tb.cursorLine,
            cursorCol: cursorCol ?? tb.cursorCol,
          };
        })
      );
    },
    [activeTabId]
  );

  // Open file by path (from Sidebar Tree, Recent Files, or file:// link)
  const openFileByPath = useCallback(
    async (rawPathOrUri: string) => {
      const res = await desktopBridge.readFile(rawPathOrUri);
      if (!res || !res.success) return;

      if (res.config?.recentFiles) {
        setConfig((c) => ({ ...c, recentFiles: res.config.recentFiles }));
      }

      const wasFixed = Boolean(res.mojibakeFixed);

      setTabs((prev) => {
        const existing = prev.find(
          (t) => t.path && t.path.toLowerCase() === res.path.toLowerCase()
        );
        if (existing) {
          setActiveTabId(existing.id);
          if (res.lineTarget) {
            setTimeout(() => setJumpRequest({ line: res.lineTarget, ts: Date.now() }), 80);
          }
          return prev;
        }
        const detId = res.path
          ? getTabIdForFilePath(res.path)
          : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newTab: TabItem = {
          id: detId,
          path: res.path,
          name: res.name,
          baseDir: res.baseDir || null,
          content: res.content,
          savedContent: wasFixed ? '' : res.content,
          encoding: res.encoding || 'UTF-8',
          isDirty: wasFixed,
          isPlainText: isPlainTextFile(res.name),
          cursorLine: res.lineTarget || 1,
          cursorCol: 1,
        };
        setActiveTabId(newTab.id);
        if (res.lineTarget) {
          setTimeout(() => setJumpRequest({ line: res.lineTarget, ts: Date.now() }), 100);
        }
        return [...prev, newTab];
      });

      if (wasFixed) {
        showToast(I18N[config.language].mojibakeFixedToast);
      }
    },
    [config.language, showToast]
  );

  // New Tab
  const handleNewTab = useCallback(() => {
    const untitledCount = tabs.filter((t) => t.name.startsWith('Untitled')).length + 1;
    const newTab: TabItem = {
      id: `tab-${Date.now()}`,
      path: null,
      name: `Untitled-${untitledCount}.md`,
      baseDir: folderPath,
      content: `# Untitled-${untitledCount}\n\n`,
      savedContent: '',
      encoding: 'UTF-8',
      isDirty: true,
      isPlainText: false,
      cursorLine: 2,
      cursorCol: 1,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  }, [tabs, folderPath]);

  // Open File Dialog
  const handleOpenFileDialog = useCallback(async () => {
    const res = await desktopBridge.openFileDialog();
    if (!res || !res.success || !res.files) return;

    if (res.config?.recentFiles) {
      setConfig((c) => ({ ...c, recentFiles: res.config.recentFiles }));
    }

    let anyFixed = false;

    setTabs((prev) => {
      const updated = [...prev];
      let lastId = activeTabId;
      for (const f of res.files) {
        const existing = updated.find(
          (t) => t.path && f.path && t.path.toLowerCase() === f.path.toLowerCase()
        );
        if (existing) {
          lastId = existing.id;
        } else {
          const wasFixed = Boolean(f.mojibakeFixed);
          if (wasFixed) anyFixed = true;
          const detId = f.path
            ? getTabIdForFilePath(f.path)
            : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const newTab: TabItem = {
            id: detId,
            path: f.path,
            name: f.name,
            baseDir: f.baseDir || null,
            content: f.content,
            savedContent: wasFixed ? '' : f.content,
            encoding: f.encoding || 'UTF-8',
            isDirty: wasFixed,
            isPlainText: isPlainTextFile(f.name),
            cursorLine: 1,
            cursorCol: 1,
          };
          updated.push(newTab);
          lastId = newTab.id;
        }
      }
      setActiveTabId(lastId);
      return updated;
    });

    if (anyFixed) {
      showToast(I18N[config.language].mojibakeFixedToast);
    }
  }, [activeTabId, config.language, showToast]);

  // Open Folder Dialog
  const handleOpenFolderDialog = useCallback(async () => {
    const res = await desktopBridge.openFolderDialog();
    if (res && res.success) {
      setFolderPath(res.folderPath);
      setFolderName(res.folderName);
      setFileTree(res.tree || []);
      updateConfig({ sidebarOpen: true, sidebarTab: 'files' });
    }
  }, [updateConfig]);

  const handleRefreshFolder = useCallback(async () => {
    if (!folderPath) return;
    const res = await desktopBridge.getFolderTree(folderPath);
    if (res && res.success) {
      setFileTree(res.tree || []);
    }
  }, [folderPath]);

  const handleCreateFileInFolder = useCallback(
    async (fileName: string) => {
      if (!folderPath) return;
      const isPlain = isPlainTextFile(fileName);
      const initial = isPlain ? '' : `# ${fileName.replace(/\.[^.]+$/, '')}\n\n`;
      const res = await desktopBridge.createNewFile(folderPath, fileName, initial);
      if (res && res.success) {
        await handleRefreshFolder();
        await openFileByPath(res.path);
      }
    },
    [folderPath, handleRefreshFolder, openFileByPath]
  );

  // Save Active File
  const handleSave = useCallback(async () => {
    if (!activeTab) return;
    const res = await desktopBridge.saveFile(
      activeTab.path,
      activeTab.content,
      activeTab.name
    );
    if (res && res.success) {
      setTabs((prev) =>
        prev.map((tb) => {
          if (tb.id !== activeTab.id) return tb;
          return {
            ...tb,
            path: res.path,
            name: res.name,
            baseDir: res.baseDir || tb.baseDir,
            savedContent: tb.content,
            encoding: 'UTF-8',
            isDirty: false,
            isPlainText: isPlainTextFile(res.name),
          };
        })
      );
      showToast(`${I18N[config.language].savedToast}: ${res.name}`);
      if (folderPath) handleRefreshFolder();
    }
  }, [activeTab, config.language, folderPath, handleRefreshFolder, showToast]);

  // Save As
  const handleSaveAs = useCallback(async () => {
    if (!activeTab) return;
    const res = await desktopBridge.saveFileAs(activeTab.name, activeTab.content);
    if (res && res.success) {
      setTabs((prev) =>
        prev.map((tb) => {
          if (tb.id !== activeTab.id) return tb;
          return {
            ...tb,
            path: res.path,
            name: res.name,
            baseDir: res.baseDir || tb.baseDir,
            savedContent: tb.content,
            encoding: 'UTF-8',
            isDirty: false,
            isPlainText: isPlainTextFile(res.name),
          };
        })
      );
      showToast(`${I18N[config.language].savedToast}: ${res.name}`);
      if (folderPath) handleRefreshFolder();
    }
  }, [activeTab, config.language, folderPath, handleRefreshFolder, showToast]);

  // Auto-save effect for existing files on disk (pauses when awaiting manual confirmation for mojibake repair)
  useEffect(() => {
    if (!config.autoSave || !activeTab || !activeTab.isDirty || !activeTab.path) return;
    if ((activeTab.encoding || '').includes('FIXED') && activeTab.savedContent === '') {
      return;
    }
    const timer = window.setTimeout(async () => {
      const res = await desktopBridge.saveFile(
        activeTab.path,
        activeTab.content,
        activeTab.name
      );
      if (res && res.success) {
        setTabs((prev) =>
          prev.map((tb) =>
            tb.id === activeTab.id
              ? { ...tb, savedContent: tb.content, encoding: 'UTF-8', isDirty: false }
              : tb
          )
        );
      }
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [config.autoSave, activeTab]);

  // Open or focus Welcome Guide Tab
  const handleOpenWelcome = useCallback(() => {
    setTabs((prev) => {
      const existing = prev.find((t) => t.id === 'tab-welcome');
      if (existing) {
        setActiveTabId(existing.id);
        return prev;
      }
      const welcome = createWelcomeTab(config.language);
      setActiveTabId(welcome.id);
      return [...prev, welcome];
    });
  }, [config.language]);

  // Close Tab (Allow closing all tabs including Welcome document)
  const handleCloseTab = useCallback(
    (tabId: string, e?: React.MouseEvent) => {
      if (!tabId) return;
      e?.stopPropagation();
      const target = tabs.find((t) => t.id === tabId);
      if (!target) return;
      if (target.isDirty && target.path) {
        const ok = window.confirm(I18N[config.language].unsavedConfirm);
        if (!ok) return;
      }
      setTabs((prev) => {
        const remaining = prev.filter((t) => t.id !== tabId);
        if (remaining.length === 0) {
          setActiveTabId('');
          return [];
        }
        if (activeTabId === tabId) {
          setActiveTabId(remaining[remaining.length - 1].id);
        }
        return remaining;
      });
    },
    [tabs, activeTabId, config.language]
  );

  // Reorder Tabs via Drag and Drop
  const handleReorderTabs = useCallback((fromIndex: number, toIndex: number) => {
    setTabs((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  // Export Standalone Offline HTML
  const handleExportHtml = useCallback(async () => {
    if (!activeTab) return;
    const fullHtml = buildStandaloneHtmlDocument(
      activeTab.name,
      activeTab.content,
      config.theme,
      liveDomRef.current
    );
    const res = await desktopBridge.exportHtmlDialog(activeTab.name, fullHtml);
    if (res && res.success) {
      showToast(`${I18N[config.language].exportedHtmlToast}`);
    }
  }, [activeTab, config.theme, config.language, showToast]);

  // Sync browser native print lifecycle (e.g., WebView2 context menu Print) to lazy print container
  useEffect(() => {
    const handleBeforePrint = () => {
      if (printResetTimerRef.current) {
        window.clearTimeout(printResetTimerRef.current);
        printResetTimerRef.current = null;
      }
      setIsPrinting(true);
    };
    const handleAfterPrint = () => {
      if (printResetTimerRef.current) {
        window.clearTimeout(printResetTimerRef.current);
        printResetTimerRef.current = null;
      }
      setIsPrinting(false);
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      if (printResetTimerRef.current) {
        window.clearTimeout(printResetTimerRef.current);
      }
    };
  }, []);

  // Open Print & Watermark Settings Modal (Ctrl+P or File -> Print / Export PDF)
  const handlePrintPdf = useCallback(() => {
    if (!activeTab) return;
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement.classList.contains('gomd-block-textarea')
    ) {
      document.activeElement.blur();
    }
    setPrintModalOpen(true);
  }, [activeTab]);

  // Execute System Print after user confirms in PrintWatermarkModal
  const handleConfirmSystemPrint = useCallback(() => {
    if (printResetTimerRef.current) {
      window.clearTimeout(printResetTimerRef.current);
      printResetTimerRef.current = null;
    }
    setIsPrinting(true);
    setPrintModalOpen(false);
    window.setTimeout(() => {
      void desktopBridge.printDocument().finally(() => {
        printResetTimerRef.current = window.setTimeout(() => {
          setIsPrinting(false);
          printResetTimerRef.current = null;
        }, 1200);
      });
    }, 60);
  }, []);

  // Open Find (Ctrl+F) or Find & Replace (Ctrl+H) with selection pick-up & block commit
  const handleOpenSearchOrReplace = useCallback(
    (mode: 'find' | 'replace') => {
      if (!activeTab) return;

      let selectedText = '';
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLTextAreaElement) {
        const rawSel = activeEl.value.slice(activeEl.selectionStart, activeEl.selectionEnd);
        if (rawSel && !rawSel.includes('\n') && rawSel.length <= 120) {
          selectedText = rawSel;
        }
      } else {
        const domSel = window.getSelection()?.toString() || '';
        if (domSel && !domSel.includes('\n') && domSel.length <= 120) {
          selectedText = domSel;
        }
      }

      if (
        activeEl instanceof HTMLElement &&
        activeEl.classList.contains('gomd-block-textarea')
      ) {
        activeEl.blur();
      }

      if (!searchVisible) {
        setSearchVisible(true);
        setSearchRequest({ mode, selectedText, ts: Date.now() });
        return;
      }

      const activeRole = activeEl?.getAttribute('data-search-role');
      if (mode === 'find') {
        if (activeRole === 'find' && !selectedText) {
          setSearchVisible(false);
        } else {
          setSearchRequest({
            mode: 'find',
            focusTarget: 'find',
            selectedText,
            ts: Date.now(),
          });
        }
      } else {
        if (activeRole === 'replace' && !selectedText) {
          setSearchVisible(false);
        } else {
          setSearchRequest({
            mode: 'replace',
            focusTarget: 'replace',
            selectedText,
            ts: Date.now(),
          });
        }
      }
    },
    [activeTab, searchVisible]
  );

  // One-click auto-format code & tags (Shift + Alt + F)
  const handleFormatDocument = useCallback(() => {
    if (!activeTab) return;
    const { formatted, changed } = formatDocumentContent(
      activeTab.content,
      activeTab.name
    );
    if (changed) {
      handleContentChange(formatted);
      showToast(I18N[config.language].formattedToast);
    } else {
      showToast(I18N[config.language].formatNoChangeToast);
    }
  }, [activeTab, config.language, handleContentChange, showToast]);

  // Apply suggested quick fix for a syntax diagnostic
  const handleApplyQuickFix = useCallback(
    (diag: SyntaxDiagnostic) => {
      if (!activeTab) return;
      const fixedContent = applyDiagnosticQuickFix(activeTab.content, diag);
      if (fixedContent !== activeTab.content) {
        handleContentChange(fixedContent, diag.line, 1);
        showToast(I18N[config.language].syntaxQuickFixAppliedToast);
      }
    },
    [activeTab, config.language, handleContentChange, showToast]
  );

  // Detect unfenced or unlabeled code language in Markdown document
  const detectedCodeSuggestion = useMemo<DetectedCodeSuggestion | null>(() => {
    if (!activeTab || activeTab.isPlainText) return null;
    return analyzeDocumentCodeLanguage(
      activeTab.content,
      activeTab.name,
      activeTab.cursorLine
    );
  }, [activeTab?.content, activeTab?.name, activeTab?.cursorLine, activeTab?.isPlainText]);

  // Apply one-click ```<lang> code fence for auto-detected language
  const handleApplyDetectedFence = useCallback(
    (suggestion: DetectedCodeSuggestion) => {
      if (!activeTab) return;
      const updated = applyDetectedCodeFence(activeTab.content, suggestion);
      if (updated !== activeTab.content) {
        handleContentChange(updated, suggestion.startLine + 1, 1);
        showToast(
          `${I18N[config.language].appliedCodeFenceToast}: \`\`\`${suggestion.langId}`
        );
      }
    },
    [activeTab, config.language, handleContentChange, showToast]
  );

  // Manual Mojibake Repair or Re-open with Encoding from StatusBar
  const handleEncodingAction = useCallback(
    async (actionOrEncoding: string) => {
      if (!activeTab) return;
      const tStrings = I18N[config.language];

      if (actionOrEncoding === 'mojibake') {
        const memRestored = restoreUtf8Mojibake(activeTab.content);
        if (memRestored.fixedCount > 0) {
          setTabs((prev) =>
            prev.map((tb) =>
              tb.id === activeTab.id
                ? {
                    ...tb,
                    content: memRestored.text,
                    savedContent: '',
                    encoding: 'UTF-8 (FIXED)',
                    isDirty: true,
                  }
                : tb
            )
          );
          showToast(tStrings.mojibakeFixedToast);
          return;
        }

        if (activeTab.path) {
          const res = await desktopBridge.readFileWithEncoding(
            activeTab.path,
            'mojibake'
          );
          if (res && res.success && (res.mojibakeFixed || res.content !== activeTab.content)) {
            setTabs((prev) =>
              prev.map((tb) =>
                tb.id === activeTab.id
                  ? {
                      ...tb,
                      content: res.content,
                      savedContent: '',
                      encoding: res.encoding || 'UTF-8 (FIXED)',
                      isDirty: true,
                    }
                  : tb
              )
            );
            showToast(tStrings.mojibakeFixedToast);
            return;
          }
        }

        showToast(tStrings.mojibakeNoChangeToast);
        return;
      }

      // Specific encoding selected ('utf-8', 'cp950', 'gb18030', 'utf-16', 'cp1252')
      if (activeTab.path) {
        const res = await desktopBridge.readFileWithEncoding(
          activeTab.path,
          actionOrEncoding
        );
        if (res && res.success) {
          const wasFixed = Boolean(res.mojibakeFixed);
          setTabs((prev) =>
            prev.map((tb) =>
              tb.id === activeTab.id
                ? {
                    ...tb,
                    content: res.content,
                    savedContent: wasFixed ? '' : res.content,
                    encoding: res.encoding || actionOrEncoding.toUpperCase(),
                    isDirty: wasFixed,
                  }
                : tb
            )
          );
          showToast(
            wasFixed
              ? tStrings.mojibakeFixedToast
              : `${tStrings.reloadedEncodingToast}: ${res.encoding || actionOrEncoding.toUpperCase()}`
          );
          return;
        }
      }

      // Fallback for in-memory / browser-dropped tabs without disk path
      const memRestored = restoreUtf8Mojibake(activeTab.content);
      if (memRestored.fixedCount > 0) {
        setTabs((prev) =>
          prev.map((tb) =>
            tb.id === activeTab.id
              ? {
                  ...tb,
                  content: memRestored.text,
                  savedContent: '',
                  encoding: 'UTF-8 (FIXED)',
                  isDirty: true,
                }
              : tb
          )
        );
        showToast(tStrings.mojibakeFixedToast);
      } else {
        showToast(tStrings.mojibakeNoChangeToast);
      }
    },
    [activeTab, config.language, showToast]
  );

  // Global Keyboard Shortcuts (Typora + Antigravity IDE)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Shift + Alt + F: Format Document
      if (e.shiftKey && e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleFormatDocument();
        return;
      }

      const ctrl = e.ctrlKey || e.metaKey;
      if (!ctrl) return;

      // Cycle through tabs in current order via Ctrl+Tab / Ctrl+Shift+Tab / Ctrl+PageDown / Ctrl+PageUp
      if (e.key === 'Tab' || e.key === 'PageDown' || e.key === 'PageUp') {
        if (tabs.length > 1 && activeTab) {
          e.preventDefault();
          const currIdx = tabs.findIndex((t) => t.id === activeTab.id);
          if (currIdx !== -1) {
            const goPrev = e.key === 'PageUp' || (e.key === 'Tab' && e.shiftKey);
            const nextIdx = goPrev
              ? (currIdx - 1 + tabs.length) % tabs.length
              : (currIdx + 1) % tabs.length;
            setActiveTabId(tabs[nextIdx].id);
          }
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        if (e.shiftKey) handleSaveAs();
        else handleSave();
      } else if (key === 'o') {
        e.preventDefault();
        handleOpenFileDialog();
      } else if (key === 'n') {
        e.preventDefault();
        handleNewTab();
      } else if (key === 'w') {
        e.preventDefault();
        if (activeTab) handleCloseTab(activeTab.id);
      } else if (!e.shiftKey && !e.altKey && key === 'f') {
        e.preventDefault();
        handleOpenSearchOrReplace('find');
      } else if (!e.shiftKey && !e.altKey && key === 'h') {
        e.preventDefault();
        handleOpenSearchOrReplace('replace');
      } else if (!e.shiftKey && !e.altKey && key === 'p') {
        e.preventDefault();
        handlePrintPdf();
      } else if (e.key === '/') {
        // Typora classic shortcut Ctrl+/ to toggle Source Code mode
        e.preventDefault();
        updateConfig({
          editorMode: config.editorMode === 'source' ? 'live' : 'source',
        });
      } else if (e.key === '\\') {
        // Split View shortcut Ctrl+\
        e.preventDefault();
        updateConfig({
          editorMode: config.editorMode === 'split' ? 'live' : 'split',
        });
      } else if (e.key === '1') {
        e.preventDefault();
        updateConfig({ editorMode: 'live' });
      } else if (e.shiftKey && key === 'l') {
        e.preventDefault();
        updateConfig({ sidebarOpen: !config.sidebarOpen });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleSave,
    handleSaveAs,
    handleOpenFileDialog,
    handleNewTab,
    handleCloseTab,
    handleOpenSearchOrReplace,
    handlePrintPdf,
    handleFormatDocument,
    tabs,
    activeTab,
    config.editorMode,
    config.sidebarOpen,
    updateConfig,
  ]);

  // Support dragging and dropping files onto the GoMDEDIT window
  const handleDropFiles = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!e.dataTransfer?.files || e.dataTransfer.files.length === 0) return;

    let anyFixed = false;
    for (const file of Array.from(e.dataTransfer.files)) {
      if (file.type.startsWith('image/')) continue; // handled by editor paste/drop
      const buf = await file.arrayBuffer();
      const decoded = decodeFileArrayBuffer(buf);
      if (decoded.mojibakeFixed) anyFixed = true;
      const newTab: TabItem = {
        id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        path: (file as any).path || null,
        name: file.name,
        baseDir: null,
        content: decoded.content,
        savedContent: decoded.mojibakeFixed ? '' : decoded.content,
        encoding: decoded.encoding,
        isDirty: decoded.mojibakeFixed,
        isPlainText: isPlainTextFile(file.name),
        cursorLine: 1,
        cursorCol: 1,
      };
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
    }

    if (anyFixed) {
      showToast(I18N[config.language].mojibakeFixedToast);
    }
  };

  const t = I18N[config.language];

  return (
    <div
      className={`gomd-app-shell ${config.theme === 'dark' ? 'theme-dark' : 'theme-light'}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropFiles}
    >
      <TopNavbar
        config={config}
        isDirty={Boolean(activeTab?.isDirty)}
        onUpdateConfig={updateConfig}
        onNewTab={handleNewTab}
        onOpenFile={handleOpenFileDialog}
        onOpenFolder={handleOpenFolderDialog}
        onOpenWelcome={handleOpenWelcome}
        onOpenRecentFile={openFileByPath}
        onSave={handleSave}
        onSaveAs={handleSaveAs}
        onExportHtml={handleExportHtml}
        onPrintPdf={handlePrintPdf}
        onInsertSnippet={(type) => {
          if (!activeTab) {
            handleNewTab();
          }
          setTimeout(() => setSnippetRequest({ type, ts: Date.now() }), 30);
        }}
        onFormatDocument={handleFormatDocument}
        onToggleSearch={() => {
          handleOpenSearchOrReplace('find');
        }}
      />

      <div className="gomd-main-body">
        <Sidebar
          config={config}
          folderPath={folderPath}
          folderName={folderName}
          fileTree={fileTree}
          outline={outline}
          activeFilePath={activeTab?.path || null}
          onUpdateConfig={updateConfig}
          onOpenFolder={handleOpenFolderDialog}
          onRefreshFolder={handleRefreshFolder}
          onSelectFileFromTree={openFileByPath}
          onCreateFileInFolder={handleCreateFileInFolder}
          onJumpToLine={(line) => setJumpRequest({ line, ts: Date.now() })}
        />

        <main className="gomd-center-stage">
          <TabBar
            tabs={tabs}
            activeTabId={activeTab?.id || ''}
            onSelectTab={setActiveTabId}
            onCloseTab={handleCloseTab}
            onNewTab={handleNewTab}
            onReorderTabs={handleReorderTabs}
          />

          {activeTab ? (
            <>
              <SearchBar
                visible={searchVisible}
                searchRequest={searchRequest}
                language={config.language}
                content={activeTab.content}
                onClose={() => setSearchVisible(false)}
                onReplaceContent={(updated) => {
                  if (
                    document.activeElement instanceof HTMLElement &&
                    document.activeElement.classList.contains('gomd-block-textarea')
                  ) {
                    document.activeElement.blur();
                  }
                  handleContentChange(updated);
                }}
                onFindLine={(line) => setJumpRequest({ line, ts: Date.now() })}
              />

              <HybridEditor
                config={config}
                tab={activeTab}
                currentFolderPath={folderPath}
                diagnostics={diagnostics}
                detectedCodeSuggestion={detectedCodeSuggestion}
                jumpRequest={jumpRequest}
                snippetRequest={snippetRequest}
                liveDomRef={liveDomRef}
                printActive={printModalOpen || isPrinting}
                onChangeContent={handleContentChange}
                onApplyQuickFix={handleApplyQuickFix}
                onApplyDetectedFence={handleApplyDetectedFence}
                onOpenFileLink={openFileByPath}
                onShowToast={showToast}
              />
            </>
          ) : (
            <div className="gomd-empty-workspace no-print">
              <div className="gomd-empty-card">
                <div className="brand-logo gomd-empty-logo">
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

                <h2 className="gomd-empty-title">{t.emptyStateTitle}</h2>
                <p className="gomd-empty-sub">{t.emptyStateSub}</p>

                <div className="gomd-empty-actions">
                  <button
                    type="button"
                    className="gomd-empty-action-btn"
                    onClick={handleNewTab}
                  >
                    <span className="gomd-empty-action-left">
                      <FilePlus size={16} />
                      <span>{t.newFile}</span>
                    </span>
                    <kbd className="gomd-kbd">Ctrl+N</kbd>
                  </button>

                  <button
                    type="button"
                    className="gomd-empty-action-btn"
                    onClick={handleOpenFileDialog}
                  >
                    <span className="gomd-empty-action-left">
                      <FileText size={16} />
                      <span>{t.openFile}</span>
                    </span>
                    <kbd className="gomd-kbd">Ctrl+O</kbd>
                  </button>

                  <button
                    type="button"
                    className="gomd-empty-action-btn"
                    onClick={handleOpenFolderDialog}
                  >
                    <span className="gomd-empty-action-left">
                      <FolderOpen size={16} />
                      <span>{t.openFolder}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="gomd-empty-action-btn"
                    onClick={handleOpenWelcome}
                  >
                    <span className="gomd-empty-action-left">
                      <BookOpen size={16} />
                      <span>{t.openWelcomeGuide}</span>
                    </span>
                  </button>
                </div>

                {config.recentFiles.length > 0 && (
                  <div className="gomd-empty-recent">
                    <div className="gomd-empty-recent-header">
                      <Clock size={13} />
                      <span>{t.recentFilesTitle}</span>
                    </div>
                    <div className="gomd-empty-recent-list">
                      {config.recentFiles.slice(0, 5).map((rf) => {
                        const base = rf.split(/[\\/]/).pop() || rf;
                        return (
                          <button
                            key={rf}
                            type="button"
                            className="gomd-empty-recent-item"
                            onClick={() => openFileByPath(rf)}
                            title={rf}
                          >
                            <FileText size={13} />
                            <span className="gomd-empty-recent-name">{base}</span>
                            <span className="gomd-empty-recent-path">{rf}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      <StatusBar
        config={config}
        activeTab={activeTab}
        diagnostics={diagnostics}
        detectedCodeSuggestion={detectedCodeSuggestion}
        onUpdateConfig={updateConfig}
        onJumpToLine={(line, expandBlock) =>
          setJumpRequest({ line, expandBlock, ts: Date.now() })
        }
        onApplyQuickFix={handleApplyQuickFix}
        onApplyDetectedFence={handleApplyDetectedFence}
        onEncodingAction={handleEncodingAction}
      />

      <PrintWatermarkModal
        visible={printModalOpen}
        language={config.language}
        activeFileName={activeTab?.name || 'Untitled.md'}
        watermark={config.watermark || DEFAULT_WATERMARK_CONFIG}
        onChangeWatermark={(nextWm) => updateConfig({ watermark: nextWm })}
        onClose={() => setPrintModalOpen(false)}
        onConfirmPrint={handleConfirmSystemPrint}
      />

      {toastMsg && (
        <div className="gomd-toast no-print" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export default App;
