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
import { useDesktopHorizontalScroll } from '../../hooks/useDesktopHorizontalScroll';
import type { MoodPreset, PoemWork, PoetRecord, TimelineNode } from '../../types/exhibition';
import { getMoodOklchCss, interpolateMoodCss } from '../../utils/oklch';
import { SealStamp } from '../SealStamp';

const CHINESE_NUMERALS = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾'];

export interface DesktopTimelineHandle {
  focusNodeByIndex: (index: number, behavior?: ScrollBehavior) => void;
  focusNodeByPoemId: (poemId: string, behavior?: ScrollBehavior) => void;
}

interface DesktopHorizontalTimelineProps {
  poet: PoetRecord;
  activeIndex: number;
  isOverlayLocked: boolean;
  paperCanvasRef: RefObject<HTMLDivElement | null>;
  onActiveChange: (index: number, mood: MoodPreset) => void;
  onUserScrollActivity: () => void;
  onSelectEvent: (node: TimelineNode) => void;
  onPreloadPoem: (poem: PoemWork) => void;
}

export const DesktopHorizontalTimeline = forwardRef<
  DesktopTimelineHandle,
  DesktopHorizontalTimelineProps
>(function DesktopHorizontalTimeline(
  {
    poet,
    activeIndex,
    isOverlayLocked,
    paperCanvasRef,
    onActiveChange,
    onUserScrollActivity,
    onSelectEvent,
    onPreloadPoem,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stationRefs = useRef<Array<HTMLElement | null>>([]);
  const activeIndexRef = useRef(activeIndex);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const getStationTargetLeft = useCallback((index: number): number | null => {
    const container = containerRef.current;
    const station = stationRefs.current[index];
    if (!container || !station) return null;
    const stationCenter = station.offsetLeft + station.offsetWidth / 2;
    return Math.max(0, stationCenter - container.clientWidth / 2);
  }, []);

  const stepNodeRef = useRef<(delta: -1 | 1) => void>(() => {});

  const { scrollToLeft } = useDesktopHorizontalScroll({
    containerRef,
    enabled: !isOverlayLocked,
    onUserScrollActivity,
    onStepNode: (delta) => stepNodeRef.current(delta),
  });

  const focusNodeByIndex = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      const clamped = Math.max(0, Math.min(poet.nodes.length - 1, index));
      const target = getStationTargetLeft(clamped);
      if (target !== null) {
        scrollToLeft(target, behavior);
      }
      const node = poet.nodes[clamped];
      if (node) {
        onActiveChange(clamped, node.mood);
      }
    },
    [getStationTargetLeft, onActiveChange, poet.nodes, scrollToLeft],
  );

  const focusNodeByPoemId = useCallback(
    (poemId: string, behavior: ScrollBehavior = 'smooth') => {
      const idx = poet.nodes.findIndex((n) => n.poem.id === poemId);
      if (idx >= 0) {
        focusNodeByIndex(idx, behavior);
      }
    },
    [focusNodeByIndex, poet.nodes],
  );

  useEffect(() => {
    stepNodeRef.current = (delta: -1 | 1) => {
      const next = Math.max(
        0,
        Math.min(poet.nodes.length - 1, activeIndexRef.current + delta),
      );
      focusNodeByIndex(next, 'smooth');
    };
  }, [focusNodeByIndex, poet.nodes.length]);

  useImperativeHandle(
    ref,
    () => ({
      focusNodeByIndex,
      focusNodeByPoemId,
    }),
    [focusNodeByIndex, focusNodeByPoemId],
  );

  // Continuous OKLCH mood interpolation written directly to --bg-paper on scroll
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateMoodFromScroll = () => {
      const centers = poet.nodes.map((_, i) => {
        const el = stationRefs.current[i];
        return el ? el.offsetLeft + el.offsetWidth / 2 : 0;
      });
      if (!centers.length || centers[centers.length - 1] === 0) return;

      const viewCenter = container.scrollLeft + container.clientWidth / 2;

      // Nearest station index
      let nearestIdx = 0;
      let nearestDist = Infinity;
      for (let i = 0; i < centers.length; i += 1) {
        const dist = Math.abs(centers[i] - viewCenter);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = i;
        }
      }

      // Compute continuous OKLCH background tint between bracketing stations
      let bgCss: string;
      if (viewCenter <= centers[0]) {
        bgCss = getMoodOklchCss(poet.nodes[0].mood);
      } else if (viewCenter >= centers[centers.length - 1]) {
        bgCss = getMoodOklchCss(poet.nodes[poet.nodes.length - 1].mood);
      } else {
        let leftIdx = 0;
        for (let i = 0; i < centers.length - 1; i += 1) {
          if (viewCenter >= centers[i] && viewCenter <= centers[i + 1]) {
            leftIdx = i;
            break;
          }
        }
        const span = Math.max(1, centers[leftIdx + 1] - centers[leftIdx]);
        const t = (viewCenter - centers[leftIdx]) / span;
        bgCss = interpolateMoodCss(
          poet.nodes[leftIdx].mood,
          poet.nodes[leftIdx + 1].mood,
          t,
        );
      }

      const canvasEl = paperCanvasRef.current;
      if (canvasEl) {
        canvasEl.style.setProperty('--bg-paper', bgCss);
      }

      const nearestNode = poet.nodes[nearestIdx];
      if (nearestNode && nearestIdx !== activeIndexRef.current) {
        activeIndexRef.current = nearestIdx;
        onActiveChange(nearestIdx, nearestNode.mood);
      }
    };

    updateMoodFromScroll();
    container.addEventListener('scroll', updateMoodFromScroll, { passive: true });
    window.addEventListener('resize', updateMoodFromScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', updateMoodFromScroll);
      window.removeEventListener('resize', updateMoodFromScroll);
    };
  }, [onActiveChange, paperCanvasRef, poet.nodes]);

  const nextPoet = getNextPoet(poet.id);

  return (
    <div className="relative h-dvh w-full overflow-hidden pt-16 pb-16">
      {/* Main horizontal handscroll viewport */}
      <div
        ref={containerRef}
        data-testid="timeline-scroll-container"
        className={`no-scrollbar flex h-full w-full items-stretch overflow-y-hidden ${
          isOverlayLocked
            ? 'overflow-x-hidden'
            : 'cursor-grab overflow-x-auto active:cursor-grabbing'
        }`}
      >
        <div className="relative flex h-full min-w-max items-center px-[8vw]">
          {/* Prologue opening panel */}
          <section
            aria-label={`${poet.name} 卷首题跋`}
            className="mr-12 flex w-[360px] shrink-0 flex-col justify-center pr-8 lg:mr-20 lg:w-[400px]"
          >
            <div className="flex items-start gap-6">
              <div className="flex flex-col items-center gap-4">
                <span className="writing-vertical-rl font-serif-poem text-4xl font-semibold tracking-[0.28em] text-[var(--ink-primary)]">
                  {poet.name}
                </span>
                <SealStamp seal={poet.seal} size="md" />
              </div>

              <div className="space-y-4 pt-1">
                <div className="space-y-1">
                  <p className="text-xs tracking-[0.2em] text-[var(--cinnabar)]">
                    {poet.dynasty} · {poet.epithet}
                  </p>
                  <p className="text-xs tracking-[0.14em] text-[var(--ink-muted)]">
                    {poet.courtesyName}
                  </p>
                  <p className="text-xs tracking-[0.16em] text-[var(--ink-muted)]">
                    {poet.lifespan}
                  </p>
                </div>

                <div className="h-px w-10 bg-[var(--hairline-strong)]" />

                <p className="font-kai-note text-[15px] leading-[1.95] text-[var(--ink-secondary)]">
                  {poet.scrollPrologue}
                </p>

                <p className="pt-2 text-[11px] tracking-[0.18em] text-[var(--ink-muted)]">
                  十首编年 · 卷轴自左向右徐展 →
                </p>
              </div>
            </div>
          </section>

          {/* Horizontal timeline spine spanning all 10 stations */}
          <div className="relative flex h-[540px] max-h-[76dvh] items-center">
            {/* Continuous 1px horizontal centerline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-[var(--ink-primary)]/25 to-transparent"
            />

            {poet.nodes.map((node, index) => {
              const isActive = index === activeIndex;
              return (
                <article
                  key={node.id}
                  ref={(el) => {
                    stationRefs.current[index] = el;
                  }}
                  data-testid={`timeline-node-${node.poem.id}`}
                  data-node-index={index}
                  data-mood={node.mood}
                  data-year={node.event.year}
                  className="relative grid h-full w-[340px] shrink-0 grid-rows-[1fr_auto_1fr] items-center px-6 lg:w-[390px] lg:px-8"
                >
                  {/* UPPER HALF: Representative Poem */}
                  <div className="flex h-full flex-col justify-end pb-7">
                    <Link
                      to={`/poet/${poet.id}/poem/${node.poem.id}`}
                      data-testid={`timeline-poem-trigger-${node.poem.id}`}
                      onPointerEnter={() => onPreloadPoem(node.poem)}
                      onFocus={() => onPreloadPoem(node.poem)}
                      className="group relative flex flex-col gap-2.5 rounded-[2px] border border-transparent px-4 py-4 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--hairline)] hover:bg-white/35 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)]"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.18em] text-[var(--ink-muted)]">
                        <span>{node.poem.form}</span>
                        <span className="opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                          入画品读 →
                        </span>
                      </div>

                      <h2 className="font-serif-poem text-xl font-medium leading-[1.4] tracking-[0.08em] text-[var(--ink-primary)] transition-colors group-hover:text-[var(--cinnabar)] lg:text-[22px]">
                        《{node.poem.title}》
                      </h2>

                      <p className="font-kai-note line-clamp-2 text-[14px] leading-[1.75] text-[var(--ink-secondary)]">
                        {node.poem.excerptLine}
                      </p>

                      {/* Delicate vertical hairline dropping toward center axis */}
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-7 left-7 h-7 w-px bg-[var(--ink-primary)]/18 transition-colors duration-300 group-hover:bg-[var(--cinnabar)]/60"
                      />
                    </Link>
                  </div>

                  {/* CENTER AXIS NODE */}
                  <div className="relative z-10 flex items-center gap-3 pl-5">
                    <span
                      aria-hidden="true"
                      className={`flex h-4 w-4 items-center justify-center rounded-full border transition-all duration-400 ${
                        isActive
                          ? 'scale-110 border-[var(--cinnabar)] bg-[var(--bg-paper)]'
                          : 'border-[var(--ink-primary)]/30 bg-[var(--bg-paper)]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-colors duration-400 ${
                          isActive ? 'bg-[var(--cinnabar)]' : 'bg-[var(--ink-primary)]/45'
                        }`}
                      />
                    </span>

                    <span
                      className={`text-[11px] tracking-[0.18em] transition-colors duration-300 ${
                        isActive
                          ? 'font-medium text-[var(--cinnabar)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {CHINESE_NUMERALS[index] ?? String(index + 1)} · {node.event.dateLabel}
                    </span>
                  </div>

                  {/* LOWER HALF: Life Event Summary (opens centered Xuan sheet) */}
                  <div className="flex h-full flex-col justify-start pt-7">
                    <button
                      type="button"
                      data-testid={`timeline-event-trigger-${node.poem.id}`}
                      onClick={() => onSelectEvent(node)}
                      className="group relative flex w-full cursor-pointer flex-col gap-2 rounded-[2px] border border-transparent px-4 py-4 text-left transition-all duration-300 hover:translate-y-0.5 hover:border-[var(--hairline)] hover:bg-white/30 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)]"
                    >
                      {/* Delicate vertical hairline rising to center axis */}
                      <span
                        aria-hidden="true"
                        className="absolute -top-7 left-7 h-7 w-px bg-[var(--ink-primary)]/18 transition-colors duration-300 group-hover:bg-[var(--cinnabar)]/55"
                      />

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tracking-[0.12em] text-[var(--ink-muted)]">
                        <span>{node.event.ageLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{node.event.location}</span>
                      </div>

                      <h3 className="font-serif-poem text-[16px] font-medium tracking-[0.05em] text-[var(--ink-primary)]">
                        {node.event.title}
                      </h3>

                      <p className="font-kai-note line-clamp-2 text-[14px] leading-[1.75] text-[var(--ink-secondary)]">
                        {node.event.summary}
                      </p>

                      <span className="pt-0.5 text-[11px] tracking-[0.18em] text-[var(--ink-muted)] transition-colors group-hover:text-[var(--cinnabar)]">
                        展读纪事 ↗
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Epilogue panel inviting reader to the next poet */}
          <section
            aria-label="卷尾衔接"
            className="ml-12 flex w-[300px] shrink-0 flex-col items-start justify-center border-l border-[var(--hairline)] pl-12 pr-8"
          >
            <p className="text-xs tracking-[0.2em] text-[var(--ink-muted)]">卷终余韵</p>
            <p className="font-kai-note mt-3 text-[15px] leading-[1.9] text-[var(--ink-secondary)]">
              {poet.name}十首编年已毕。不妨继续展卷，步入下一位诗人的山河与心境。
            </p>
            <Link
              to={`/poet/${nextPoet.id}`}
              data-testid="next-poet-link"
              className="group mt-6 inline-flex items-center gap-2.5 border-b border-[var(--ink-primary)]/30 pb-1.5 font-serif-poem text-base tracking-[0.16em] text-[var(--ink-primary)] transition-colors hover:border-[var(--cinnabar)] hover:text-[var(--cinnabar)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--cinnabar)]"
            >
              <span>续展 · {nextPoet.name}卷</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </section>
        </div>
      </div>

      {/* Fixed bottom minimalist 10-dot chronology scrubber */}
      <nav
        aria-label="编年刻度导航"
        data-testid="timeline-scrubber"
        data-no-drag="true"
        className="fixed inset-x-0 bottom-0 z-20 flex h-14 items-center justify-center border-t border-[var(--hairline)] bg-[var(--bg-paper)]/82 px-6 backdrop-blur-md transition-colors duration-500"
      >
        <div className="flex items-center gap-1 sm:gap-2">
          {poet.nodes.map((node, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={node.id}
                type="button"
                data-testid={`scrubber-dot-${index}`}
                data-active={isActive ? 'true' : 'false'}
                aria-label={`跳至第 ${index + 1} 节点：${node.event.dateLabel} 《${node.poem.title}》`}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => {
                  onUserScrollActivity();
                  focusNodeByIndex(index, 'smooth');
                }}
                className="group flex cursor-pointer flex-col items-center gap-1.5 rounded-[2px] px-2.5 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] lg:px-3.5"
              >
                <span
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-5 bg-[var(--cinnabar)]'
                      : 'w-1.5 bg-[var(--ink-primary)]/28 group-hover:bg-[var(--ink-primary)]/60'
                  }`}
                />
                <span
                  className={`text-[10px] tracking-[0.1em] transition-colors ${
                    isActive
                      ? 'font-medium text-[var(--cinnabar)]'
                      : 'text-[var(--ink-muted)] group-hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {node.event.year}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
});
