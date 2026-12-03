import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type RefObject,
} from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { getNextPoet } from '../../data';
import type { MoodPreset, PoemWork, PoetRecord, TimelineNode } from '../../types/exhibition';
import { getMoodOklchCss } from '../../utils/oklch';
import { SealStamp } from '../SealStamp';

const CHINESE_NUMERALS = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾'];

export interface MobileTimelineHandle {
  focusNodeByPoemId: (poemId: string, behavior?: ScrollBehavior) => void;
}

interface MobileVerticalTimelineProps {
  poet: PoetRecord;
  activeIndex: number;
  paperCanvasRef: RefObject<HTMLDivElement | null>;
  onActiveChange: (index: number, mood: MoodPreset) => void;
  onSelectEvent: (node: TimelineNode) => void;
  onPreloadPoem: (poem: PoemWork) => void;
}

/**
 * Pure native-vertical timeline for viewports < 768px or coarse pointers.
 * Desktop wheel/drag hijack scripts are NEVER attached here.
 */
export const MobileVerticalTimeline = forwardRef<
  MobileTimelineHandle,
  MobileVerticalTimelineProps
>(function MobileVerticalTimeline(
  {
    poet,
    activeIndex,
    paperCanvasRef,
    onActiveChange,
    onSelectEvent,
    onPreloadPoem,
  },
  ref,
) {
  const cardRefs = useRef<Array<HTMLElement | null>>([]);
  const activeIndexRef = useRef(activeIndex);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const focusNodeByPoemId = useCallback(
    (poemId: string, behavior: ScrollBehavior = 'smooth') => {
      const idx = poet.nodes.findIndex((n) => n.poem.id === poemId);
      if (idx < 0) return;
      const el = cardRefs.current[idx];
      if (el) {
        el.scrollIntoView({ behavior, block: 'center' });
      }
      const node = poet.nodes[idx];
      if (node) {
        onActiveChange(idx, node.mood);
      }
    },
    [onActiveChange, poet.nodes],
  );

  useImperativeHandle(
    ref,
    () => ({
      focusNodeByPoemId,
    }),
    [focusNodeByPoemId],
  );

  // Viewport-centered IntersectionObserver softly updates --bg-paper & active index
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const idxStr = (entry.target as HTMLElement).dataset.nodeIndex;
          const idx = idxStr ? Number.parseInt(idxStr, 10) : -1;
          if (idx >= 0 && idx < poet.nodes.length && idx !== activeIndexRef.current) {
            activeIndexRef.current = idx;
            const node = poet.nodes[idx];
            if (paperCanvasRef.current) {
              paperCanvasRef.current.style.setProperty(
                '--bg-paper',
                getMoodOklchCss(node.mood),
              );
            }
            onActiveChange(idx, node.mood);
          }
        }
      },
      {
        rootMargin: '-35% 0px -35% 0px',
        threshold: 0.05,
      },
    );

    cardRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [onActiveChange, paperCanvasRef, poet.nodes]);

  const nextPoet = getNextPoet(poet.id);

  return (
    <main
      data-testid="timeline-mobile-list"
      className="mx-auto w-full max-w-[680px] overflow-x-clip px-4 pb-20 pt-20 sm:px-6"
    >
      {/* Mobile prologue header */}
      <section className="mb-10 border-b border-[var(--hairline)] pb-8">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs tracking-[0.2em] text-[var(--cinnabar)]">
              {poet.dynasty} · {poet.epithet}
            </p>
            <h2 className="font-serif-poem text-3xl font-semibold tracking-[0.2em] text-[var(--ink-primary)]">
              {poet.name}
            </h2>
            <p className="text-xs tracking-[0.14em] text-[var(--ink-muted)]">
              {poet.courtesyName} · {poet.lifespan}
            </p>
          </div>
          <SealStamp seal={poet.seal} size="md" />
        </div>
        <p className="font-kai-note mt-5 text-[15px] leading-[1.9] text-[var(--ink-secondary)]">
          {poet.scrollPrologue}
        </p>
      </section>

      {/* Left vertical hairline rail + right dual-zone cards */}
      <div className="relative pl-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-[9px] top-2 w-px bg-[var(--ink-primary)]/18"
        />

        <div className="space-y-7">
          {poet.nodes.map((node, index) => {
            const isActive = index === activeIndex;
            return (
              <article
                key={node.id}
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                data-testid={`timeline-node-${node.poem.id}`}
                data-node-index={index}
                data-mood={node.mood}
                data-year={node.event.year}
                className="relative"
              >
                {/* Milestone dot on left vertical axis */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-7 top-5 flex h-5 w-5 items-center justify-center rounded-full border transition-colors duration-300 ${
                    isActive
                      ? 'border-[var(--cinnabar)] bg-[var(--bg-paper)]'
                      : 'border-[var(--ink-primary)]/28 bg-[var(--bg-paper)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? 'bg-[var(--cinnabar)]' : 'bg-[var(--ink-primary)]/45'
                    }`}
                  />
                </span>

                {/* Dual-zone minimalist Xuan card */}
                <div className="overflow-hidden rounded-[3px] border border-[var(--hairline)] bg-white/40 backdrop-blur-[2px]">
                  {/* Upper Zone: Biographical Event Summary */}
                  <button
                    type="button"
                    data-testid={`timeline-event-trigger-${node.poem.id}`}
                    onClick={() => onSelectEvent(node)}
                    className="flex w-full cursor-pointer flex-col gap-1.5 px-4 py-4 text-left transition-colors active:bg-black/[0.03] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--cinnabar)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tracking-[0.14em] text-[var(--ink-muted)]">
                      <span>
                        <span className="mr-1.5 font-medium text-[var(--cinnabar)]">
                          {CHINESE_NUMERALS[index]} · {node.event.dateLabel}
                        </span>
                        <span>
                          {node.event.ageLabel} · {node.event.location}
                        </span>
                      </span>
                      <span className="text-[11px] text-[var(--ink-muted)]">纪事 ↗</span>
                    </div>

                    <h3 className="font-serif-poem text-[16px] font-medium tracking-[0.04em] text-[var(--ink-primary)]">
                      {node.event.title}
                    </h3>

                    <p className="font-kai-note text-[14px] leading-[1.75] text-[var(--ink-secondary)]">
                      {node.event.summary}
                    </p>
                  </button>

                  <div className="mx-4 h-px bg-[var(--hairline)]" />

                  {/* Lower Zone: Representative Poem Entry */}
                  <Link
                    to={`/poet/${poet.id}/poem/${node.poem.id}`}
                    data-testid={`timeline-poem-trigger-${node.poem.id}`}
                    onTouchStart={() => onPreloadPoem(node.poem)}
                    onFocus={() => onPreloadPoem(node.poem)}
                    className="flex flex-col gap-1.5 bg-black/[0.015] px-4 py-4 transition-colors active:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--cinnabar)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif-poem text-[18px] font-medium tracking-[0.06em] text-[var(--ink-primary)]">
                        《{node.poem.title}》
                      </span>
                      <span className="shrink-0 text-[11px] tracking-[0.14em] text-[var(--cinnabar)]">
                        品诗 →
                      </span>
                    </div>

                    <p className="font-kai-note text-[14px] leading-[1.7] text-[var(--ink-secondary)]">
                      {node.poem.excerptLine}
                    </p>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* End-of-scroll next poet prompt */}
      <footer className="mt-14 border-t border-[var(--hairline)] pt-8 text-center">
        <p className="text-xs tracking-[0.2em] text-[var(--ink-muted)]">卷终余韵</p>
        <p className="font-kai-note mt-2 text-sm text-[var(--ink-secondary)]">
          继续展卷，走近下一位诗人的生平与诗境
        </p>
        <Link
          to={`/poet/${nextPoet.id}`}
          data-testid="next-poet-link"
          className="mt-5 inline-flex items-center gap-2 border-b border-[var(--ink-primary)]/35 pb-1 font-serif-poem text-base tracking-[0.16em] text-[var(--ink-primary)] transition-colors hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)]"
        >
          <span>续展 · {nextPoet.name}卷</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </footer>
    </main>
  );
});
