import { useEffect, useLayoutEffect, useRef } from 'react';
import type {
  PoemAnnotation,
  PoemWork,
  SealMark,
  SurfaceTone,
  WritingMode,
} from '../../types/exhibition';
import { SealStamp } from '../SealStamp';

interface PoemTextRendererProps {
  poem: PoemWork;
  fallbackSeal: SealMark;
  writingMode: WritingMode;
  surfaceTone: SurfaceTone;
  annotationOpen: boolean;
  activeAnnotationId: string | null;
  onSelectAnnotation: (annotationId: string) => void;
}

interface TextSegment {
  text: string;
  annotation?: PoemAnnotation;
}

function findOccurrenceIndex(
  haystack: string,
  needle: string,
  occurrence = 0,
): number {
  if (!needle) return -1;
  let from = 0;
  for (let i = 0; i <= occurrence; i += 1) {
    const idx = haystack.indexOf(needle, from);
    if (idx === -1) return -1;
    if (i === occurrence) return idx;
    from = idx + needle.length;
  }
  return -1;
}

/**
 * Splits a single line of poetry into plain strings and interactive annotation
 * spans in memory (zero innerHTML / zero text loss or duplication).
 */
function splitLineWithAnnotations(
  line: string,
  lineAnnotations: PoemAnnotation[],
): TextSegment[] {
  if (!lineAnnotations.length) {
    return [{ text: line }];
  }

  const located = lineAnnotations
    .map((ann) => {
      const start = findOccurrenceIndex(line, ann.term, ann.occurrence ?? 0);
      if (start < 0) return null;
      return { start, end: start + ann.term.length, ann };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of located) {
    if (span.start < cursor) {
      // Safely skip overlapping spans without dropping characters
      continue;
    }
    if (span.start > cursor) {
      segments.push({ text: line.slice(cursor, span.start) });
    }
    segments.push({
      text: line.slice(span.start, span.end),
      annotation: span.ann,
    });
    cursor = span.end;
  }

  if (cursor < line.length) {
    segments.push({ text: line.slice(cursor) });
  }

  return segments;
}

export function PoemTextRenderer({
  poem,
  fallbackSeal,
  writingMode,
  surfaceTone,
  annotationOpen,
  activeAnnotationId,
  onSelectAnnotation,
}: PoemTextRendererProps) {
  const verticalScrollerRef = useRef<HTMLDivElement | null>(null);
  const termRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const isVertical = writingMode === 'vertical';
  const isDark = surfaceTone === 'dark';
  const seal = poem.colophonSeal ?? fallbackSeal;

  // For long vertical-rl poems (e.g., 梦游天姥吟留别 / 将进酒), anchor horizontal scroll
  // at the rightmost opening column so the poem title & opening verse appear first.
  useLayoutEffect(() => {
    if (!isVertical) return;
    const scroller = verticalScrollerRef.current;
    if (!scroller) return;
    scroller.scrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  }, [isVertical, poem.id]);

  // Reciprocally scroll the highlighted poem term into view when chosen from AnnotationDrawer
  useEffect(() => {
    if (!annotationOpen || !activeAnnotationId) return;
    const target = termRefs.current[activeAnnotationId];
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeAnnotationId, annotationOpen]);

  const primaryText = isDark ? 'text-[#F5F0E6]' : 'text-[#1F1E1C]';
  const secondaryText = isDark ? 'text-[#E5DDD0]/82' : 'text-[#57534E]';
  const mutedText = isDark ? 'text-[#D6CCBC]/70' : 'text-[#736D63]';

  const totalLines = poem.stanzas.reduce((sum, s) => sum + s.length, 0);
  const isLongPoem = totalLines >= 14;

  const renderLine = (line: string, sIdx: number, lIdx: number) => {
    if (!annotationOpen) {
      return line;
    }

    const lineAnnotations = poem.annotations.filter(
      (a) => a.stanzaIndex === sIdx && a.lineIndex === lIdx,
    );
    const segments = splitLineWithAnnotations(line, lineAnnotations);

    return segments.map((seg, segIdx) => {
      if (!seg.annotation) {
        return <span key={segIdx}>{seg.text}</span>;
      }
      const ann = seg.annotation;
      const isHighlighted = activeAnnotationId === ann.id;

      return (
        <button
          key={ann.id}
          ref={(el) => {
            termRefs.current[ann.id] = el;
          }}
          type="button"
          data-testid={`poem-term-${ann.id}`}
          data-annotation-id={ann.id}
          data-surface-tone={surfaceTone}
          data-highlighted={isHighlighted ? 'true' : 'false'}
          aria-pressed={isHighlighted}
          onClick={() => onSelectAnnotation(ann.id)}
          className={`poem-term-btn ${
            isVertical ? 'poem-term-vertical' : 'poem-term-horizontal'
          }`}
        >
          {seg.text}
        </button>
      );
    });
  };

  if (isVertical) {
    return (
      <div
        ref={verticalScrollerRef}
        className="quiet-scrollbar flex h-full w-full items-center overflow-x-auto overflow-y-hidden px-12 py-8"
      >
        <article
          data-testid="poem-body"
          className={`mx-auto flex h-[min(70dvh,560px)] w-max shrink-0 flex-row-reverse items-start gap-9 py-2 lg:gap-11 ${primaryText}`}
        >
          {/* Poem Title (rightmost column) */}
          <header className="poem-vertical flex shrink-0 items-start gap-3">
            <h1
              data-testid="poem-title"
              className="font-serif-poem text-[28px] font-semibold tracking-[0.22em] lg:text-[32px]"
            >
              {poem.title}
            </h1>
            {poem.subtitle ? (
              <p className={`font-kai-note pt-1 text-sm tracking-[0.16em] ${mutedText}`}>
                {poem.subtitle}
              </p>
            ) : null}
          </header>

          {/* Optional Preface (小序) */}
          {poem.preface ? (
            <p
              data-testid="poem-preface"
              className={`poem-vertical font-kai-note h-full shrink-0 border-r border-current/20 pr-4 text-[14px] leading-[1.95] tracking-[0.12em] ${secondaryText}`}
            >
              {poem.preface}
            </p>
          ) : null}

          {/* Poem Stanzas (right-to-left via flex-row-reverse) */}
          <div
            className={`flex h-full shrink-0 flex-row-reverse items-start ${
              isLongPoem ? 'gap-8' : 'gap-10'
            }`}
          >
            {poem.stanzas.map((stanza, sIdx) => (
              <div
                key={sIdx}
                data-testid={`poem-stanza-${sIdx}`}
                className={`flex h-full shrink-0 flex-row-reverse items-start ${
                  isLongPoem ? 'gap-3.5' : 'gap-5'
                }`}
              >
                {stanza.map((line, lIdx) => (
                  <p
                    key={lIdx}
                    data-testid={`poem-line-${sIdx}-${lIdx}`}
                    className={`poem-vertical font-serif-poem shrink-0 leading-[1.9] tracking-[0.16em] ${
                      isLongPoem ? 'text-[19px] lg:text-[21px]' : 'text-[22px] lg:text-[25px]'
                    }`}
                  >
                    {renderLine(line, sIdx, lIdx)}
                  </p>
                ))}
              </div>
            ))}
          </div>

          {/* Minimalist Colophon & Seal Stamp (leftmost column, bottom-aligned) */}
          <footer
            data-testid="poem-colophon"
            className={`flex h-full shrink-0 flex-col items-center justify-end gap-3.5 pl-2 ${mutedText}`}
          >
            <span className="poem-vertical font-kai-note text-[13px] tracking-[0.18em]">
              {poem.composedAt}
            </span>
            <SealStamp seal={seal} size="sm" />
          </footer>
        </article>
      </div>
    );
  }

  // Horizontal layout (Desktop horizontal toggle & Mobile default)
  return (
    <div className="quiet-scrollbar flex h-full w-full justify-center overflow-y-auto overflow-x-clip px-5 py-16 sm:px-10 sm:py-20">
      <article
        data-testid="poem-body"
        className={`my-auto flex w-full max-w-[660px] flex-col items-center text-center ${primaryText}`}
      >
        {/* Title */}
        <header className="space-y-2">
          <h1
            data-testid="poem-title"
            className="font-serif-poem text-2xl font-semibold tracking-[0.18em] sm:text-3xl"
          >
            {poem.title}
          </h1>
          {poem.subtitle ? (
            <p className={`font-kai-note text-xs tracking-[0.14em] sm:text-sm ${mutedText}`}>
              {poem.subtitle}
            </p>
          ) : null}
        </header>

        {/* Optional Preface */}
        {poem.preface ? (
          <p
            data-testid="poem-preface"
            className={`font-kai-note mt-6 max-w-[520px] border-y border-current/15 py-3 text-left text-[14px] leading-[1.9] tracking-[0.04em] sm:text-[15px] ${secondaryText}`}
          >
            {poem.preface}
          </p>
        ) : null}

        {/* Stanzas */}
        <div className="mt-8 w-full space-y-7 sm:mt-10 sm:space-y-8">
          {poem.stanzas.map((stanza, sIdx) => (
            <div
              key={sIdx}
              data-testid={`poem-stanza-${sIdx}`}
              className="space-y-3 sm:space-y-3.5"
            >
              {stanza.map((line, lIdx) => (
                <p
                  key={lIdx}
                  data-testid={`poem-line-${sIdx}-${lIdx}`}
                  className={`font-serif-poem leading-[1.95] tracking-[0.1em] ${
                    isLongPoem
                      ? 'text-[17px] sm:text-[19px]'
                      : 'text-[19px] sm:text-[22px]'
                  }`}
                >
                  {renderLine(line, sIdx, lIdx)}
                </p>
              ))}
            </div>
          ))}
        </div>

        {/* Colophon & Seal */}
        <footer
          data-testid="poem-colophon"
          className={`mt-10 flex items-center justify-center gap-3.5 border-t border-current/15 pt-5 ${mutedText}`}
        >
          <span className="font-kai-note text-xs tracking-[0.16em] sm:text-[13px]">
            {poem.composedAt}
          </span>
          <SealStamp seal={seal} size="sm" />
        </footer>
      </article>
    </div>
  );
}
