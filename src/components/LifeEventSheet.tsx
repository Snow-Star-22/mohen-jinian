import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Drawer } from 'vaul';
import { ArrowRight, Compass, X } from 'lucide-react';
import type { TimelineNode } from '../types/exhibition';

interface LifeEventSheetProps {
  open: boolean;
  node: TimelineNode | null;
  context: 'timeline' | 'poem';
  isDesktopViewport: boolean;
  onClose: () => void;
  onAction: (node: TimelineNode) => void;
}

export function LifeEventSheet({
  open,
  node,
  context,
  isDesktopViewport,
  onClose,
  onAction,
}: LifeEventSheetProps) {
  // Capture-phase Escape handler so dismissing the sheet inside PoemImmersivePage
  // closes ONLY this sheet and never leaks out to unmount the poem route.
  useEffect(() => {
    if (!open || !isDesktopViewport) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, isDesktopViewport, onClose]);

  if (!open || !node) return null;

  const { event, poem } = node;
  const ctaLabel =
    context === 'timeline' ? `品读《${poem.title}》` : '回到时间轴 · 该节点';

  const bodyContent = (
    <div className="flex max-h-[78dvh] flex-col">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] px-6 pb-4 pt-6 sm:px-8 sm:pt-7">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tracking-[0.14em] text-[var(--ink-muted)]">
            <span className="font-medium text-[var(--cinnabar)]">{event.dateLabel}</span>
            {event.eraLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{event.eraLabel}</span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            <span>{event.ageLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{event.location}</span>
          </div>
          <h2 className="font-serif-poem text-xl font-medium tracking-[0.06em] text-[var(--ink-primary)] sm:text-2xl">
            {event.title}
          </h2>
        </div>

        <button
          type="button"
          data-testid="life-event-close"
          onClick={onClose}
          aria-label="关闭纪事浮层"
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--hairline-strong)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable biographical narrative */}
      <div className="quiet-scrollbar flex-1 space-y-5 overflow-y-auto px-6 py-6 sm:px-8">
        <div className="font-kai-note space-y-4 text-[16px] leading-[1.95] tracking-[0.02em] text-[var(--ink-primary)]/90">
          {event.narrative.map((para, index) => (
            <p key={index}>{para}</p>
          ))}
        </div>

        {event.quote ? (
          <blockquote className="border-l-2 border-[var(--cinnabar)]/70 pl-4 font-kai-note text-[15px] leading-[1.85] text-[var(--ink-secondary)]">
            {event.quote}
          </blockquote>
        ) : null}

        {event.historicalNote ? (
          <p className="rounded-[2px] border border-[var(--hairline)] bg-black/[0.02] px-4 py-3 font-kai-note text-[13px] leading-[1.8] text-[var(--ink-muted)]">
            <span className="mr-2 text-[var(--ink-secondary)]">史注</span>
            {event.historicalNote}
          </p>
        ) : null}
      </div>

      {/* Context-aware bidirectional CTA footer */}
      <div className="flex items-center justify-between gap-4 border-t border-[var(--hairline)] px-6 py-4 sm:px-8">
        <span className="truncate text-xs tracking-[0.1em] text-[var(--ink-muted)]">
          {event.shortTag}
        </span>

        <button
          type="button"
          data-testid="life-event-cta"
          onClick={() => onAction(node)}
          className="group inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-[2px] border border-[var(--ink-primary)]/20 bg-[var(--ink-primary)] px-4 py-2 text-sm tracking-[0.12em] text-[#F5F0E6] transition-all hover:bg-[#2F2D2A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cinnabar)]"
        >
          {context === 'poem' ? (
            <Compass className="h-3.5 w-3.5 opacity-80" />
          ) : null}
          <span>{ctaLabel}</span>
          {context === 'timeline' ? (
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
          ) : null}
        </button>
      </div>
    </div>
  );

  // Desktop: centered translucent Xuan-paper letter card
  if (isDesktopViewport) {
    return (
      <AnimatePresence>
        <motion.div
          key="life-event-desktop-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1E1C]/28 p-6 backdrop-blur-[3px]"
        >
          <motion.div
            key="life-event-desktop-card"
            role="dialog"
            aria-modal="true"
            aria-label={event.title}
            data-testid="life-event-sheet"
            data-presentation="desktop-card"
            data-context={context}
            data-poem-id={poem.id}
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[580px] overflow-hidden rounded-[3px] border border-[#1F1E1C]/15 bg-[#F6F1E8]/94 text-[var(--ink-primary)] shadow-[0_18px_50px_rgba(31,30,28,0.14)] backdrop-blur-md"
          >
            {bodyContent}
          </motion.div>
        </motion.div>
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
        <Drawer.Overlay className="fixed inset-0 z-50 bg-[#1F1E1C]/35 backdrop-blur-[2px]" />
        <Drawer.Content
          role="dialog"
          aria-modal="true"
          data-testid="life-event-sheet"
          data-presentation="mobile-sheet"
          data-context={context}
          data-poem-id={poem.id}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[86dvh] flex-col rounded-t-[14px] border-t border-[#1F1E1C]/15 bg-[#F6F1E8]/96 pb-[env(safe-area-inset-bottom)] text-[var(--ink-primary)] outline-none backdrop-blur-md"
        >
          <Drawer.Title className="sr-only">{event.title}</Drawer.Title>
          <Drawer.Description className="sr-only">
            {event.dateLabel} {event.location} {event.summary}
          </Drawer.Description>
          <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-[#1F1E1C]/18" />
          {bodyContent}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
