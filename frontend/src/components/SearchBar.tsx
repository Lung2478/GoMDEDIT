import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, ArrowDown, Replace } from 'lucide-react';
import { Language } from '../types';
import { I18N } from '../i18n';

export interface SearchTriggerRequest {
  mode: 'find' | 'replace';
  focusTarget?: 'find' | 'replace';
  selectedText?: string;
  ts: number;
}

interface SearchBarProps {
  visible: boolean;
  searchRequest?: SearchTriggerRequest | null;
  language: Language;
  content: string;
  onClose: () => void;
  onReplaceContent: (newContent: string) => void;
  onFindLine: (line: number) => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  visible,
  searchRequest,
  language,
  content,
  onClose,
  onReplaceContent,
  onFindLine,
}) => {
  const t = I18N[language];
  const [query, setQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!visible) return;
    const picked = searchRequest?.selectedText?.trim() || '';
    if (picked) {
      setQuery(picked);
      setMatchIndex(0);
      const firstLine = content
        .split('\n')
        .findIndex((l) => l.toLowerCase().includes(picked.toLowerCase()));
      if (firstLine !== -1) {
        onFindLine(firstLine + 1);
      }
    }

    const effectiveQuery = picked || query;
    const shouldFocusReplace =
      searchRequest?.focusTarget === 'replace' ||
      (searchRequest?.mode === 'replace' && Boolean(effectiveQuery));

    window.setTimeout(() => {
      if (shouldFocusReplace && replaceInputRef.current) {
        replaceInputRef.current.focus();
        replaceInputRef.current.select();
      } else if (searchInputRef.current) {
        searchInputRef.current.focus();
        searchInputRef.current.select();
      }
    }, 15);
  }, [visible, searchRequest]);

  const matches = useMemo(() => {
    if (!query) return [];
    const q = query.toLowerCase();
    const lines = content.split('\n');
    const matched: number[] = [];
    for (let idx = 0; idx < lines.length; idx++) {
      if (lines[idx].toLowerCase().includes(q)) {
        matched.push(idx + 1);
      }
    }
    return matched;
  }, [content, query]);

  if (!visible) return null;

  const handleFindNext = () => {
    if (matches.length === 0) return;
    const nextIdx = (matchIndex + 1) % matches.length;
    setMatchIndex(nextIdx);
    onFindLine(matches[nextIdx]);
  };

  const handleReplaceOne = () => {
    if (!query) return;
    const lowerQuery = query.toLowerCase();
    if (matches.length > 0) {
      const targetLineNo = matches[matchIndex % matches.length];
      const lines = content.split('\n');
      const lineIdx = targetLineNo - 1;
      if (lineIdx >= 0 && lineIdx < lines.length) {
        const posInLine = lines[lineIdx].toLowerCase().indexOf(lowerQuery);
        if (posInLine !== -1) {
          lines[lineIdx] =
            lines[lineIdx].slice(0, posInLine) +
            replaceText +
            lines[lineIdx].slice(posInLine + query.length);
          onReplaceContent(lines.join('\n'));
          return;
        }
      }
    }
    const idx = content.toLowerCase().indexOf(lowerQuery);
    if (idx === -1) return;
    const updated = content.slice(0, idx) + replaceText + content.slice(idx + query.length);
    onReplaceContent(updated);
  };

  const handleReplaceAll = () => {
    if (!query) return;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    onReplaceContent(content.replace(regex, replaceText));
  };

  return (
    <div
      className="gomd-searchbar no-print"
      role="search"
      aria-label={language === 'zh' ? '搜尋與取代' : 'Find and Replace'}
    >
      <div className="gomd-search-row">
        <input
          ref={searchInputRef}
          data-search-role="find"
          type="text"
          aria-label={t.searchPlaceholder}
          value={query}
          placeholder={t.searchPlaceholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setMatchIndex(0);
            const q = e.target.value.toLowerCase();
            if (q) {
              const firstLine = content
                .split('\n')
                .findIndex((l) => l.toLowerCase().includes(q));
              if (firstLine !== -1) onFindLine(firstLine + 1);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              handleFindNext();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
          autoFocus
        />
        <span className="gomd-search-count" aria-live="polite">
          {matches.length > 0 ? `${(matchIndex % matches.length) + 1}/${matches.length}` : '0/0'}
        </span>
        <button
          type="button"
          className="gomd-mini-btn"
          onClick={handleFindNext}
          title={language === 'zh' ? '下一個符合項目' : 'Next Match'}
          aria-label={language === 'zh' ? '下一個符合項目' : 'Next Match'}
        >
          <ArrowDown size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="gomd-mini-btn"
          onClick={onClose}
          title={t.closeModal}
          aria-label={t.closeModal}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="gomd-search-row">
        <input
          ref={replaceInputRef}
          data-search-role="replace"
          type="text"
          aria-label={t.replacePlaceholder}
          value={replaceText}
          placeholder={t.replacePlaceholder}
          onChange={(e) => setReplaceText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              handleReplaceOne();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            }
          }}
        />
        <button type="button" className="gomd-search-btn" onClick={handleReplaceOne}>
          <Replace size={12} aria-hidden="true" /> {t.replaceBtn}
        </button>
        <button type="button" className="gomd-search-btn" onClick={handleReplaceAll}>
          {t.replaceAllBtn}
        </button>
      </div>
    </div>
  );
};
