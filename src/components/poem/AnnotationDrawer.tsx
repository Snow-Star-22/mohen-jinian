import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Drawer } from 'vaul';
import { X } from 'lucide-react';
import type { AnnotationTab, PoemWork, SurfaceTone } from '../../types/exhibition';

interface AnnotationDrawerProps {
  open: boolean;
  poem: PoemWork;
  surfaceTone: SurfaceTone;
  isDesktopViewport: boolean;
  activeTab: AnnotationTab;
  activeAnnotationId: string | null;
  onTabChange: (tab: AnnotationTab) => void;
  onSelectAnnotation: (annotationId: string) => void;
  onClose: () => void;
}

const TABS: Array<{ id: AnnotationTab; label: string }> = [
  { id: 'allusions', label: '典故批注' },
  { id: 'translation', label: '白话译文' },
  { id: 'appreciation', label: '策展赏析' },
];

export function AnnotationDrawer({
  open,
  poem,
  surfaceTone,
  isDesktopViewport,
  activeTab,
  activeAnnotationId,
  onTabChange,
  onSelectAnnotation,
  onClose,
}: AnnotationDrawerProps) {
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Scroll the selected allusion card into view when triggered from poem text
  useEffect(() => {
    if (!open || activeTab !== 'allusions' || !activeAnnotationId) return;
    const frame = window.requestAnimationFrame(() => {
      const target = itemRefs.current[activeAnnotationId];
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeAnnotationId, activeTab, open]);

  if (!open) return null;

  const isDark = surfaceTone === 'dark';

  const surfaceClasses = isDark
    ? 'border-[#F5F0E6]/14 bg-[#151A20]/90 text-[#F4EFE4]'
    : 'border-[#1F1E1C]/14 bg-[#F7F2E8]/92 text-[#1F1E1C]';
  const borderClass = isDark ? 'border-[#F5F0E6]/12' : 'border-[#1F1E1C]/12';
  const mutedText = isDark ? 'text-[#D6CCBC]/70' : 'text-[#736D63]';
  const bodyText = isDark ? 'text-[#EDE6D8]/90' : 'text-[#2D2B28]/92';
  const highlightCard = isDark
    ? 'border-[#E37868]/65 bg-[#E37868]/14'
    : 'border-[#A83A2F]/55 bg-[#A83A2F]/[0.07]';
  const idleCard = isDark
    ? 'border-[#F5F0E6]/10 bg-white/[0.02] hover:border-[#F5F0E6]/25'
    : 'border-[#1F1E1C]/10 bg-black/[0.015] hover:border-[#1F1E1C]/25';

  const drawerInner = (
    <div className="flex h-full max-h-[82dvh] flex-col md:max-h-full">
      {/* Header */}
      <div className={`flex items-center justify-between border-b px-6 py-4 ${borderClass}`}>
        <div className="space-y-0.5">
          <p className="text-[11px] tracking-[0.22em] text-[var(--cinnabar)]">笺注</p>
          <h2 className="font-serif-poem text-base font-medium tracking-[0.1em]">
            《{poem.title}》
          </h2>
        </div>

        <button
          type="button"
          data-testid="annotation-close"
          onClick={onClose}
          aria-label="收起笺注抽屉"
          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] ${borderClass} ${mutedText} hover:opacity-100`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Three ARIA Tabs */}
      <div
        role="tablist"
        aria-label="笺注分区"
        className={`grid grid-cols-3 border-b px-4 ${borderClass}`}
      >
        {TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`annotation-tab-btn-${tab.id}`}
              aria-selected={selected}
              aria-controls={`annotation-panel-el-${tab.id}`}
              data-testid={`annotation-tab-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className={`relative cursor-pointer py-3 text-xs tracking-[0.18em] transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--cinnabar)] sm:text-[13px] ${
                selected ? 'font-medium opacity-100' : `${mutedText} hover:opacity-90`
              }`}
            >
              {tab.label}
              {selected ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-4 bottom-0 h-[1.5px] bg-[var(--cinnabar)]"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Active Tab Panel */}
      <div className="quiet-scrollbar flex-1 overflow-y-auto px-6 py-5">
        {activeTab === 'allusions' ? (
          <div
            role="tabpanel"
            id="annotation-panel-el-allusions"
            aria-labelledby="annotation-tab-btn-allusions"
            data-testid="annotation-panel-allusions"
            className="space-y-3"
          >
            {poem.annotations.length === 0 ? (
              <p className={`font-kai-note py-8 text-center text-sm ${mutedText}`}>
                本篇直白如话，暂无额外典故笺注。
              </p>
            ) : (
              <>
                <p className={`font-kai-note mb-3 text-xs leading-[1.7] ${mutedText}`}>
                  点选正文中朱砂微点或下方词条，可双向对照定位。
                </p>
                {poem.annotations.map((ann) => {
                  const isHighlighted = activeAnnotationId === ann.id;
                  return (
                    <button
                      key={ann.id}
                      ref={(el) => {
                        itemRefs.current[ann.id] = el;
                      }}
                      type="button"
                      data-testid={`annotation-item-${ann.id}`}
                      data-annotation-id={ann.id}
                      data-highlighted={isHighlighted ? 'true' : 'false'}
                      onClick={() => onSelectAnnotation(ann.id)}
                      className={`block w-full cursor-pointer rounded-[3px] border px-4 py-3.5 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] ${
                        isHighlighted ? highlightCard : idleCard
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-serif-poem text-[15px] font-medium tracking-[0.08em]">
                          {ann.term}
                        </span>
                        {ann.reading ? (
                          <span className={`text-xs tracking-[0.06em] ${mutedText}`}>
                            {ann.reading}
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={`font-kai-note mt-2 text-[14px] leading-[1.85] ${bodyText}`}
                      >
                        {ann.explanation}
                      </p>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        ) : null}

        {activeTab === 'translation' ? (
          <div
            role="tabpanel"
            id="annotation-panel-el-translation"
            aria-labelledby="annotation-tab-btn-translation"
            data-testid="annotation-panel-translation"
            className={`font-kai-note space-y-4 text-[15px] leading-[2] tracking-[0.02em] ${bodyText}`}
          >
            {poem.translation.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        ) : null}

        {activeTab === 'appreciation' ? (
          <div
            role="tabpanel"
            id="annotation-panel-el-appreciation"
            aria-labelledby="annotation-tab-btn-appreciation"
            data-testid="annotation-panel-appreciation"
            className={`font-kai-note space-y-4 text-[15px] leading-[2] tracking-[0.02em] ${bodyText}`}
          >
            {poem.appreciation.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );

  // Desktop: right translucent slide-out drawer ("左诗右注")
  if (isDesktopViewport) {
    return (
      <AnimatePresence>
        <motion.aside
          key="annotation-desktop-drawer"
          aria-label="诗词笺注"
          data-testid="annotation-drawer"
          data-presentation="desktop-drawer"
          data-surface-tone={surfaceTone}
          data-active-tab={activeTab}
          initial={{ x: '100%', opacity: 0.7 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0.7 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-y-0 right-0 z-40 w-[390px] border-l backdrop-blur-lg lg:w-[420px] ${surfaceClasses}`}
        >
          {drawerInner}
        </motion.aside>
      </AnimatePresence>
    );
  }

  // Mobile: native-feel vaul Bottom Sheet
  return (
    <Drawer.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px]" />
        <Drawer.Content
          data-testid="annotation-drawer"
          data-presentation="mobile-sheet"
          data-surface-tone={surfaceTone}
          data-active-tab={activeTab}
          className={`fixed inset-x-0 bottom-0 z-40 flex max-h-[84dvh] flex-col rounded-t-[14px] border-t pb-[env(safe-area-inset-bottom)] outline-none backdrop-blur-lg ${surfaceClasses}`}
        >
          <Drawer.Title className="sr-only">《{poem.title}》笺注</Drawer.Title>
          <Drawer.Description className="sr-only">
            典故批注、白话译文与策展赏析
          </Drawer.Description>
          <div
            className={`mx-auto mt-3 h-1 w-10 rounded-full ${
              isDark ? 'bg-white/25' : 'bg-black/20'
            }`}
          />
          {drawerInner}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
