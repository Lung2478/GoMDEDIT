import React, { useEffect, useRef, useState } from 'react';
import { FileCode, FileText, Plus, X } from 'lucide-react';
import { TabItem } from '../types';

interface TabBarProps {
  tabs: TabItem[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string, e: React.MouseEvent) => void;
  onNewTab: () => void;
  onReorderTabs: (fromIndex: number, toIndex: number) => void;
}

interface DragSession {
  tabId: string;
  startX: number;
  isDragging: boolean;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onReorderTabs,
}) => {
  const [draggingTabId, setDraggingTabId] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragSessionRef = useRef<DragSession | null>(null);
  const tabsRef = useRef<TabItem[]>(tabs);
  const onReorderTabsRef = useRef(onReorderTabs);

  tabsRef.current = tabs;
  onReorderTabsRef.current = onReorderTabs;

  // Keep the active tab scrolled into view when switching tabs
  useEffect(() => {
    if (!activeTabId) return;
    const activeEl = tabRefs.current[activeTabId];
    if (activeEl) {
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      activeEl.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [activeTabId]);

  useEffect(() => {
    const handlePointerMove = (ev: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (!session.isDragging) {
        if (Math.abs(ev.clientX - session.startX) < 5) {
          return;
        }
        session.isDragging = true;
        setDraggingTabId(session.tabId);
      }

      // Edge auto-scroll when dragging near left/right edge of tab scroll container
      const scrollEl = scrollContainerRef.current;
      if (scrollEl && scrollEl.scrollWidth > scrollEl.clientWidth) {
        const sRect = scrollEl.getBoundingClientRect();
        const edgeZone = 36;
        if (ev.clientX < sRect.left + edgeZone) {
          scrollEl.scrollLeft -= 12;
        } else if (ev.clientX > sRect.right - edgeZone) {
          scrollEl.scrollLeft += 12;
        }
      }

      const currTabs = tabsRef.current;
      const currIdx = currTabs.findIndex((t) => t.id === session.tabId);
      if (currIdx === -1) return;

      // Check swap with previous tab when crossing its horizontal midpoint
      if (currIdx > 0) {
        const prevTab = currTabs[currIdx - 1];
        const prevEl = tabRefs.current[prevTab.id];
        if (prevEl) {
          const rect = prevEl.getBoundingClientRect();
          const midX = rect.left + rect.width / 2;
          if (ev.clientX < midX) {
            onReorderTabsRef.current(currIdx, currIdx - 1);
            return;
          }
        }
      }

      // Check swap with next tab when crossing its horizontal midpoint
      if (currIdx < currTabs.length - 1) {
        const nextTab = currTabs[currIdx + 1];
        const nextEl = tabRefs.current[nextTab.id];
        if (nextEl) {
          const rect = nextEl.getBoundingClientRect();
          const midX = rect.left + rect.width / 2;
          if (ev.clientX > midX) {
            onReorderTabsRef.current(currIdx, currIdx + 1);
            return;
          }
        }
      }
    };

    const endDrag = () => {
      if (dragSessionRef.current) {
        dragSessionRef.current = null;
        setDraggingTabId(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('blur', endDrag);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('blur', endDrag);
    };
  }, []);

  const handleTabPointerDown = (e: React.PointerEvent<HTMLDivElement>, tabId: string) => {
    // Only handle primary mouse button and ignore clicks on the close button
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('.gomd-tab-close')) return;

    if (tabId !== activeTabId) {
      onSelectTab(tabId);
    }

    dragSessionRef.current = {
      tabId,
      startX: e.clientX,
      isDragging: false,
    };
  };

  const handleWheelScroll = (e: React.WheelEvent<HTMLDivElement>) => {
    const scrollEl = scrollContainerRef.current;
    if (!scrollEl) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      scrollEl.scrollLeft += e.deltaY;
    }
  };

  return (
    <div
      className={`gomd-tabbar no-print ${draggingTabId ? 'is-dragging-tab' : ''}`}
    >
      <div
        className="gomd-tabs-scroll"
        ref={scrollContainerRef}
        role="tablist"
        aria-label="Open documents"
        onWheel={handleWheelScroll}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const isDragging = tab.id === draggingTabId;
          return (
            <div
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              className={`gomd-tab ${isActive ? 'active' : ''} ${
                isDragging ? 'is-dragging' : ''
              }`}
              onPointerDown={(e) => handleTabPointerDown(e, tab.id)}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab.id);
                }
              }}
              onAuxClick={(e) => {
                if (e.button === 1) onCloseTab(tab.id, e);
              }}
              title={tab.path || tab.name}
            >
              <span className="gomd-tab-icon" aria-hidden="true">
                {tab.isPlainText ? <FileCode size={14} /> : <FileText size={14} />}
              </span>
              <span className="gomd-tab-name">{tab.name}</span>
              {tab.isDirty && (
                <span className="gomd-tab-dirty" title="Unsaved changes" aria-label="Unsaved changes">
                  ●
                </span>
              )}
              <button
                type="button"
                className="gomd-tab-close"
                onClick={(e) => onCloseTab(tab.id, e)}
                title="Close Tab (Ctrl+W)"
                aria-label={`Close ${tab.name}`}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="gomd-tab-add"
        onClick={onNewTab}
        title="New Tab (Ctrl+N)"
        aria-label="New Tab"
      >
        <Plus size={15} aria-hidden="true" />
      </button>
    </div>
  );
};
