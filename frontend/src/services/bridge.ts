import { AppConfig, WatermarkConfig } from '../types';
import { decodeFileArrayBuffer } from '../utils/encodingHelper';

export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  enabled: false,
  mode: 'text',
  text: 'CONFIDENTIAL',
  includeDate: false,
  includeFilename: false,
  imageDataUrl: '',
  imageName: '',
  layout: 'tiled',
  density: 'normal',
  opacity: 0.14,
  rotate: -30,
  scale: 1.0,
  color: '#52525b',
};

const DEFAULT_CONFIG: AppConfig = {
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
};

const imageCache = new Map<string, string>();

export function isPyWebViewReady(): boolean {
  return typeof window !== 'undefined' && Boolean(window.pywebview?.api);
}

export async function waitForPyWebView(timeoutMs = 8000): Promise<boolean> {
  if (isPyWebViewReady()) return true;
  return new Promise((resolve) => {
    let resolved = false;
    let pollTimer: number | null = null;
    const finish = (ready: boolean) => {
      if (resolved) return;
      resolved = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      window.removeEventListener('pywebviewready', onReady);
      resolve(ready);
    };
    const onReady = () => {
      if (isPyWebViewReady()) {
        finish(true);
      }
    };
    window.addEventListener('pywebviewready', onReady);
    pollTimer = window.setInterval(() => {
      if (isPyWebViewReady()) {
        finish(true);
      }
    }, 50);
    window.setTimeout(() => {
      finish(isPyWebViewReady());
    }, timeoutMs);
  });
}

export const desktopBridge = {
  async getInitialState() {
    const ready = await waitForPyWebView(8000);
    if (ready && window.pywebview?.api) {
      const res = await window.pywebview.api.get_initial_state();
      if (res && res.config) {
        res.config = {
          ...DEFAULT_CONFIG,
          ...res.config,
          watermark: {
            ...DEFAULT_WATERMARK_CONFIG,
            ...(res.config.watermark || {}),
            enabled: false,
          },
        };
      }
      return res;
    }
    const saved = localStorage.getItem('gomdedit_config');
    const parsed = saved ? JSON.parse(saved) : {};
    const config: AppConfig = {
      ...DEFAULT_CONFIG,
      ...parsed,
      watermark: {
        ...DEFAULT_WATERMARK_CONFIG,
        ...(parsed.watermark || {}),
        enabled: false,
      },
    };
    localStorage.setItem('gomdedit_config', JSON.stringify(config));
    return {
      config,
      startupFile: null,
      startupFiles: [],
      startupFolderPath: null,
      startupFolder: null,
    };
  },

  async saveConfig(partial: Partial<AppConfig>) {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.save_config(partial);
    }
    const current = localStorage.getItem('gomdedit_config');
    const prevObj = current ? JSON.parse(current) : DEFAULT_CONFIG;
    const merged: AppConfig = {
      ...DEFAULT_CONFIG,
      ...prevObj,
      ...partial,
      watermark: partial.watermark
        ? {
            ...DEFAULT_WATERMARK_CONFIG,
            ...(prevObj.watermark || {}),
            ...partial.watermark,
          }
        : {
            ...DEFAULT_WATERMARK_CONFIG,
            ...(prevObj.watermark || {}),
          },
    };
    localStorage.setItem('gomdedit_config', JSON.stringify(merged));
    return { success: true, config: merged };
  },

  async openFileDialog() {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.open_file_dialog();
    }
    // Browser fallback using <input type="file">
    return new Promise<any>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.accept = '.md,.markdown,.txt,.json,.yaml,.yml,.log,.py,.js,.ts,.tsx,.css,.html,.csv';
      input.onchange = async () => {
        if (!input.files || input.files.length === 0) {
          resolve({ success: false, cancelled: true });
          return;
        }
        const files = [];
        for (const f of Array.from(input.files)) {
          const buf = await f.arrayBuffer();
          const decoded = decodeFileArrayBuffer(buf);
          files.push({
            success: true,
            path: f.name,
            name: f.name,
            baseDir: null,
            content: decoded.content,
            encoding: decoded.encoding,
            mojibakeFixed: decoded.mojibakeFixed,
            mtime: f.lastModified,
          });
        }
        resolve({ success: true, files });
      };
      input.click();
    });
  },

  async readFile(filePath: string) {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.read_file(filePath);
    }
    return { success: false, error: 'Native file access requires desktop mode.' };
  },

  async readFileWithEncoding(filePath: string, targetEncoding: string) {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.read_file_with_encoding(filePath, targetEncoding);
    }
    return { success: false, error: 'Native file access requires desktop mode.' };
  },

  async saveFile(filePath: string | null, content: string, suggestedName = 'Untitled.md') {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.save_file(filePath, content, suggestedName);
    }
    // Browser fallback download
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filePath || suggestedName;
    a.click();
    URL.revokeObjectURL(url);
    return {
      success: true,
      path: filePath || suggestedName,
      name: filePath || suggestedName,
      baseDir: null,
      mtime: Date.now(),
    };
  },

  async saveFileAs(defaultName: string, content: string) {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.save_file_as(defaultName, content);
    }
    return this.saveFile(null, content, defaultName);
  },

  async openFolderDialog() {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.open_folder_dialog();
    }
    return { success: false, cancelled: true };
  },

  async getFolderTree(folderPath: string) {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.get_folder_tree(folderPath);
    }
    return { success: false, error: 'Folder tree requires desktop mode.' };
  },

  async createNewFile(folderPath: string, fileName: string, initialContent = '') {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.create_new_file(folderPath, fileName, initialContent);
    }
    return { success: false, error: 'Requires desktop mode.' };
  },

  async saveClipboardImage(
    base64Data: string,
    currentFilePath: string | null,
    currentFolderPath: string | null,
    extHint = 'png'
  ) {
    if (isPyWebViewReady() && window.pywebview?.api) {
      const res = await window.pywebview.api.save_clipboard_image(
        base64Data,
        currentFilePath,
        currentFolderPath,
        extHint
      );
      if (res.success && res.relativePath && res.dataUrl) {
        imageCache.set(`${currentFilePath || ''}::${res.relativePath}`, res.dataUrl);
      }
      return res;
    }
    return {
      success: true,
      relativePath: base64Data,
      dataUrl: base64Data,
    };
  },

  async resolveLocalImage(
    src: string,
    currentFilePath: string | null,
    currentFolderPath: string | null
  ): Promise<string> {
    if (!src || src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
      return src;
    }
    const key = `${currentFilePath || ''}::${currentFolderPath || ''}::${src}`;
    if (imageCache.has(key)) {
      return imageCache.get(key)!;
    }
    if (isPyWebViewReady() && window.pywebview?.api) {
      const res = await window.pywebview.api.resolve_local_image(
        src,
        currentFilePath,
        currentFolderPath
      );
      if (res.success && res.dataUrl) {
        imageCache.set(key, res.dataUrl);
        return res.dataUrl;
      }
    }
    return src;
  },

  async exportHtmlDialog(defaultName: string, htmlContent: string) {
    if (isPyWebViewReady() && window.pywebview?.api) {
      return await window.pywebview.api.export_html_dialog(defaultName, htmlContent);
    }
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultName.replace(/\.[^.]+$/, '') + '.html';
    a.click();
    URL.revokeObjectURL(url);
    return { success: true, path: a.download };
  },

  async selectWatermarkImage(): Promise<{
    success: boolean;
    cancelled?: boolean;
    dataUrl?: string;
    name?: string;
    path?: string;
    error?: string;
  }> {
    if (isPyWebViewReady() && window.pywebview?.api?.select_watermark_image) {
      return await window.pywebview.api.select_watermark_image();
    }
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.png,.svg,.jpg,.jpeg,.webp,.gif,image/*';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) {
          resolve({ success: false, cancelled: true });
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          resolve({
            success: true,
            dataUrl: String(reader.result || ''),
            name: file.name,
            path: file.name,
          });
        };
        reader.onerror = () => {
          resolve({ success: false, error: 'Failed to read image file.' });
        };
        reader.readAsDataURL(file);
      };
      input.click();
    });
  },

  async printDocument() {
    if (isPyWebViewReady() && window.pywebview?.api?.print_document) {
      try {
        const res = await window.pywebview.api.print_document();
        if (res && res.success) {
          return res;
        }
      } catch {
        // Fall through to window.print()
      }
    }
    window.print();
    return { success: true };
  },
};
