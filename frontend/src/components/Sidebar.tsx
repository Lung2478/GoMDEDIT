import React, { useState } from 'react';
import {
  Folder,
  FolderOpen,
  FileText,
  FileCode,
  ChevronRight,
  ChevronDown,
  ListTree,
  FolderTree,
  RefreshCw,
  FilePlus2,
  Clock,
} from 'lucide-react';
import { AppConfig, FileTreeNode, OutlineItem } from '../types';
import { I18N } from '../i18n';

interface SidebarProps {
  config: AppConfig;
  folderPath: string | null;
  folderName: string | null;
  fileTree: FileTreeNode[];
  outline: OutlineItem[];
  activeFilePath: string | null;
  onUpdateConfig: (partial: Partial<AppConfig>) => void;
  onOpenFolder: () => void;
  onRefreshFolder: () => void;
  onSelectFileFromTree: (filePath: string) => void;
  onCreateFileInFolder: (fileName: string) => void;
  onJumpToLine: (line: number) => void;
}

const TreeNodeView: React.FC<{
  node: FileTreeNode;
  activeFilePath: string | null;
  filterText: string;
  onSelectFile: (filePath: string) => void;
  depth?: number;
}> = ({ node, activeFilePath, filterText, onSelectFile, depth = 0 }) => {
  const [expanded, setExpanded] = useState(depth < 1 || Boolean(filterText));

  const matchesFilter = (n: FileTreeNode): boolean => {
    if (!filterText) return true;
    const q = filterText.toLowerCase();
    if (n.name.toLowerCase().includes(q)) return true;
    if (n.isDir && n.children) {
      return n.children.some(matchesFilter);
    }
    return false;
  };

  if (!matchesFilter(node)) return null;

  if (node.isDir) {
    return (
      <div className="gomd-tree-dir">
        <button
          type="button"
          className="gomd-tree-row dir-row"
          style={{ paddingLeft: `${10 + depth * 14}px` }}
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
        >
          {expanded ? (
            <ChevronDown size={14} aria-hidden="true" />
          ) : (
            <ChevronRight size={14} aria-hidden="true" />
          )}
          {expanded ? (
            <FolderOpen size={14} className="dir-icon" aria-hidden="true" />
          ) : (
            <Folder size={14} className="dir-icon" aria-hidden="true" />
          )}
          <span className="gomd-tree-label">{node.name}</span>
        </button>
        {expanded && node.children && (
          <div className="gomd-tree-children">
            {node.children.map((child) => (
              <TreeNodeView
                key={child.path}
                node={child}
                activeFilePath={activeFilePath}
                filterText={filterText}
                onSelectFile={onSelectFile}
                depth={depth + 1}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const isMd = /\.(md|markdown|mdx)$/i.test(node.name);
  const isActive = activeFilePath && activeFilePath.toLowerCase() === node.path.toLowerCase();

  return (
    <button
      type="button"
      className={`gomd-tree-row file-row ${isActive ? 'active' : ''}`}
      style={{ paddingLeft: `${22 + depth * 14}px` }}
      onClick={() => onSelectFile(node.path)}
      title={node.path}
      aria-current={isActive ? 'page' : undefined}
    >
      {isMd ? (
        <FileText size={14} className="md-icon" aria-hidden="true" />
      ) : (
        <FileCode size={14} className="txt-icon" aria-hidden="true" />
      )}
      <span className="gomd-tree-label">{node.name}</span>
    </button>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  config,
  folderPath,
  folderName,
  fileTree,
  outline,
  activeFilePath,
  onUpdateConfig,
  onOpenFolder,
  onRefreshFolder,
  onSelectFileFromTree,
  onCreateFileInFolder,
  onJumpToLine,
}) => {
  const t = I18N[config.language];
  const [filterText, setFilterText] = useState('');
  const [creatingFile, setCreatingFile] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  if (!config.sidebarOpen) return null;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    const finalName = newFileName.includes('.') ? newFileName.trim() : `${newFileName.trim()}.md`;
    onCreateFileInFolder(finalName);
    setNewFileName('');
    setCreatingFile(false);
  };

  return (
    <aside className="gomd-sidebar no-print" aria-label="Workspace Navigation">
      <div className="gomd-sidebar-tabs" role="tablist" aria-label="Sidebar Panels">
        <button
          type="button"
          role="tab"
          aria-selected={config.sidebarTab === 'files'}
          className={`gomd-sidebar-tab ${config.sidebarTab === 'files' ? 'active' : ''}`}
          onClick={() => onUpdateConfig({ sidebarTab: 'files' })}
        >
          <FolderTree size={14} aria-hidden="true" />
          <span>{t.sidebarFiles}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={config.sidebarTab === 'outline'}
          className={`gomd-sidebar-tab ${config.sidebarTab === 'outline' ? 'active' : ''}`}
          onClick={() => onUpdateConfig({ sidebarTab: 'outline' })}
        >
          <ListTree size={14} aria-hidden="true" />
          <span>{t.sidebarOutline}</span>
        </button>
      </div>

      {config.sidebarTab === 'files' ? (
        <div className="gomd-sidebar-body">
          {folderPath ? (
            <>
              <div className="gomd-folder-header">
                <span className="gomd-folder-title" title={folderPath}>
                  {folderName}
                </span>
                <div className="gomd-folder-actions">
                  <button
                    type="button"
                    className="gomd-mini-btn"
                    onClick={onOpenFolder}
                    title={t.switchFolder || t.openFolder}
                    aria-label={t.switchFolder || t.openFolder}
                  >
                    <FolderOpen size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="gomd-mini-btn"
                    onClick={() => setCreatingFile(!creatingFile)}
                    title={t.createFileInFolder}
                    aria-label={t.createFileInFolder}
                    aria-expanded={creatingFile}
                  >
                    <FilePlus2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="gomd-mini-btn"
                    onClick={onRefreshFolder}
                    title={t.refreshFolder}
                    aria-label={t.refreshFolder}
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {creatingFile && (
                <form className="gomd-newfile-form" onSubmit={handleCreateSubmit}>
                  <input
                    type="text"
                    aria-label={t.createFileInFolder}
                    placeholder="filename.md"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    autoFocus
                  />
                  <button type="submit">OK</button>
                </form>
              )}

              <div className="gomd-filter-box">
                <input
                  type="text"
                  aria-label={t.filterFiles}
                  placeholder={t.filterFiles}
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                />
              </div>

              <div className="gomd-tree-list">
                {fileTree.map((node) => (
                  <TreeNodeView
                    key={node.path}
                    node={node}
                    activeFilePath={activeFilePath}
                    filterText={filterText}
                    onSelectFile={onSelectFileFromTree}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="gomd-empty-folder">
              <p>{t.noFolderOpen}</p>
              <button type="button" className="gomd-btn-cement" onClick={onOpenFolder}>
                <FolderOpen size={15} aria-hidden="true" />
                <span>{t.openFolderBtn}</span>
              </button>

              {config.recentFiles.length > 0 && (
                <div className="gomd-recent-section">
                  <div className="gomd-recent-title">
                    <Clock size={13} aria-hidden="true" />
                    <span>{t.recentFilesTitle}</span>
                  </div>
                  {config.recentFiles.slice(0, 8).map((rf) => {
                    const base = rf.split(/[\\/]/).pop() || rf;
                    return (
                      <button
                        key={rf}
                        type="button"
                        className="gomd-recent-item"
                        onClick={() => onSelectFileFromTree(rf)}
                        title={rf}
                      >
                        <FileText size={13} aria-hidden="true" />
                        <span>{base}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="gomd-sidebar-body gomd-outline-list">
          {outline.length === 0 ? (
            <div className="gomd-empty-outline">{t.noOutline}</div>
          ) : (
            outline.map((item, idx) => (
              <button
                key={`${item.line}-${idx}`}
                type="button"
                className={`gomd-outline-item level-${item.level}`}
                style={{ paddingLeft: `${12 + (item.level - 1) * 14}px` }}
                onClick={() => onJumpToLine(item.line)}
              >
                <span className="gomd-outline-badge">H{item.level}</span>
                <span className="gomd-outline-text">{item.text}</span>
              </button>
            ))
          )}
        </div>
      )}
    </aside>
  );
};
