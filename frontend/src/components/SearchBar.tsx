import React, { useEffect, useRef, useState } from 'react';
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

  if (!visible) return null;

  const findMatchedLines = (): number[] => {
    if (!query) return [];
    const q = query.toLowerCase();
    const lines = content.split('\n');
    const matched: number[] = [];
    lines.forEach((l, idx) => {
      if (l.toLowerCase().includes(q)) {
        matched.push(idx + 1);
      }
    });
    return matched;
  };

  const matches = findMatchedLines();

  const handleFindNext = () => {
    if (matches.length === 0) return;
    const nextIdx = (matchIndex + 1) % matches.length;
    setMatchIndex(nextIdx);
    onFindLine(matches[nextIdx]);
  };

  const handleReplaceOne = () => {
    if (!query) return;
    const idx = content.toLowerCase().indexOf(query.toLowerCase());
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
    <div className="gomd-searchbar no-print">
      <div className="gomd-search-row">
        <input
          ref={searchInputRef}
          data-search-role="find"
          type="text"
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
            if (e.key === 'Enter') handleFindNext();
            if (e.key === 'Escape') onClose();
          }}
          autoFocus
        />
        <span className="gomd-search-count">
          {matches.length > 0 ? `${(matchIndex % matches.length) + 1}/${matches.length}` : '0/0'}
        </span>
        <button type="button" className="gomd-mini-btn" onClick={handleFindNext} title="Next Match">
          <ArrowDown size={14} />
        </button>
        <button type="button" className="gomd-mini-btn" onClick={onClose} title={t.closeModal}>
          <X size={14} />
        </button>
      </div>
      <div className="gomd-search-row">
        <input
          ref={replaceInputRef}
          data-search-role="replace"
          type="text"
          value={replaceText}
          placeholder={t.replacePlaceholder}
          onChange={(e) => setReplaceText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleReplaceOne();
            if (e.key === 'Escape') onClose();
          }}
        />
        <button type="button" className="gomd-search-btn" onClick={handleReplaceOne}>
          <Replace size={12} /> {t.replaceBtn}
        </button>
        <button type="button" className="gomd-search-btn" onClick={handleReplaceAll}>
          {t.replaceAllBtn}
        </button>
      </div>
    </div>
  );
};
