export type ThemeMode = 'light' | 'dark';
export type Language = 'zh' | 'en';
export type EditorMode = 'live' | 'source' | 'split';
export type SidebarTab = 'files' | 'outline';
export type WatermarkMode = 'text' | 'image';
export type WatermarkLayout = 'tiled' | 'center';
export type WatermarkDensity = 'compact' | 'normal' | 'spacious';

export interface WatermarkConfig {
  enabled: boolean;
  mode: WatermarkMode;
  text: string;
  includeDate: boolean;
  includeFilename: boolean;
  imageDataUrl: string;
  imageName: string;
  layout: WatermarkLayout;
  density: WatermarkDensity;
  opacity: number;
  rotate: number;
  scale: number;
  color: string;
}

export interface AppConfig {
  theme: ThemeMode;
  language: Language;
  autoSave: boolean;
  editorMode: EditorMode;
  focusMode: boolean;
  typewriterMode: boolean;
  sidebarOpen: boolean;
  sidebarTab: SidebarTab;
  recentFiles: string[];
  recentFolders: string[];
  lastFolder: string;
  watermark?: WatermarkConfig;
}

export interface TabItem {
  id: string;
  path: string | null;
  name: string;
  baseDir: string | null;
  content: string;
  savedContent: string;
  encoding: string;
  isDirty: boolean;
  isPlainText: boolean;
  cursorLine: number;
  cursorCol: number;
  scrollTop?: number;
  highlightLineRange?: [number, number] | null;
}

export interface FileTreeNode {
  name: string;
  path: string;
  isDir: boolean;
  ext?: string;
  children?: FileTreeNode[];
}

export interface OutlineItem {
  level: number;
  text: string;
  line: number;
  id: string;
}

export interface MarkdownBlock {
  id: string;
  type:
    | 'heading'
    | 'code'
    | 'mermaid'
    | 'carousel'
    | 'alert'
    | 'math'
    | 'table'
    | 'blockquote'
    | 'list'
    | 'hr'
    | 'paragraph'
    | 'empty';
  startLine: number; // 1-indexed inclusive
  endLine: number;   // 1-indexed inclusive
  raw: string;
}

export interface PyWebViewApi {
  get_initial_state: () => Promise<{
    config: AppConfig;
    startupFile: any | null;
    startupFiles?: any[];
    startupFolderPath?: string | null;
    startupFolder: any | null;
  }>;
  save_config: (partial: Partial<AppConfig>) => Promise<{ success: boolean; config: AppConfig }>;
  read_file: (filePath: string) => Promise<any>;
  read_file_with_encoding: (filePath: string, targetEncoding: string) => Promise<any>;
  open_file_dialog: () => Promise<any>;
  save_file: (filePath: string | null, content: string, suggestedName?: string) => Promise<any>;
  save_file_as: (defaultName: string, content: string) => Promise<any>;
  open_folder_dialog: () => Promise<any>;
  get_folder_tree: (folderPath: string) => Promise<any>;
  create_new_file: (folderPath: string, fileName: string, initialContent?: string) => Promise<any>;
  delete_item: (targetPath: string) => Promise<any>;
  save_clipboard_image: (
    base64Data: string,
    currentFilePath: string | null,
    currentFolderPath: string | null,
    extHint?: string
  ) => Promise<{
    success: boolean;
    relativePath?: string;
    absolutePath?: string;
    fileName?: string;
    dataUrl?: string;
    error?: string;
  }>;
  resolve_local_image: (
    src: string,
    currentFilePath: string | null,
    currentFolderPath: string | null
  ) => Promise<{
    success: boolean;
    dataUrl?: string;
    resolvedPath?: string;
    error?: string;
  }>;
  export_html_dialog: (defaultName: string, htmlContent: string) => Promise<any>;
  select_watermark_image?: () => Promise<{
    success: boolean;
    cancelled?: boolean;
    dataUrl?: string;
    name?: string;
    path?: string;
    error?: string;
  }>;
  print_document?: () => Promise<{ success: boolean; error?: string }>;
}

declare global {
  interface Window {
    pywebview?: {
      api: PyWebViewApi;
    };
    __gomdeditOpenExternalFiles?: (payload: {
      files?: any[];
      folderPath?: string | null;
      config?: AppConfig;
    }) => void;
  }
}
