import { useCallback, useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Rows2,
} from 'lucide-react';
import { LifeEventSheet } from '../components/LifeEventSheet';
import { AnnotationDrawer } from '../components/poem/AnnotationDrawer';
import { PoemTextRenderer } from '../components/poem/PoemTextRenderer';
import { SITE_CONFIG } from '../config/site';
import { getAdjacentNodes, getNodeByPoemId } from '../data';
import { preloadImageSrc } from '../hooks/useBackdropPreloader';
import { useViewportCapabilities } from '../hooks/useViewportCapabilities';
import { useWritingModePreference } from '../hooks/useWritingModePreference';
import type {
  AnnotationTab,
  MaskStrength,
  PoetRecord,
  SurfaceTone,
  TimelineNode,
  TimelineOutletContext,
} from '../types/exhibition';
import { resolveAssetUrl } from '../utils/assetUrl';

function buildVeilStyle(
  tone: SurfaceTone,
  strength: MaskStrength = 'medium',
): string {
  if (tone === 'dark') {
    const center = strength === 'strong' ? 0.66 : strength === 'subtle' ? 0.42 : 0.54;
    const edge = strength === 'strong' ? 0.84 : strength === 'subtle' ? 0.62 : 0.74;
    return `radial-gradient(ellipse at 50% 48%, rgba(14, 18, 23, ${center}) 0%, rgba(14, 18, 23, ${edge}) 100%)`;
  }
  const center = strength === 'strong' ? 0.76 : strength === 'subtle' ? 0.52 : 0.64;
  const edge = strength === 'strong' ? 0.56 : strength === 'subtle' ? 0.28 : 0.42;
  return `radial-gradient(ellipse at 50% 48%, rgba(246, 242, 234, ${center}) 0%, rgba(246, 242, 234, ${edge}) 100%)`;
}

interface PoemStageProps {
  poet: PoetRecord;
  node: TimelineNode;
  focusTimelineNode: (poemId: string, behavior?: ScrollBehavior) => void;
}

function PoemStage({ poet, node, focusTimelineNode }: PoemStageProps) {
  const navigate = useNavigate();
  const { isDesktopViewport } = useViewportCapabilities();
  const { writingMode, toggleWritingMode } =
    useWritingModePreference(isDesktopViewport);

  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [annotationOpen, setAnnotationOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AnnotationTab>('allusions');
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | null>(null);
  const [eventSheetOpen, setEventSheetOpen] = useState(false);

  const { poem, event } = node;
  const { backdrop } = poem;
  const isDark = backdrop.surfaceTone === 'dark';

  const { prev, next } = getAdjacentNodes(poet.id, poem.id);

  // Update contextual tab title
  useEffect(() => {
    document.title = `《${poem.title}》· ${poet.name} · ${SITE_CONFIG.title}`;
  }, [poem.title, poet.name]);

  // Quietly warm up neighboring poems' backdrops
  useEffect(() => {
    if (prev) preloadImageSrc(prev.poem.backdrop.src);
    if (next) preloadImageSrc(next.poem.backdrop.src);
  }, [next, prev]);

  // Layered Escape: LifeEventSheet handles Escape in capture phase first;
  // when sheet is closed, Escape dismisses AnnotationDrawer.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (eventSheetOpen) return;
      if (annotationOpen) {
        e.preventDefault();
        setAnnotationOpen(false);
        setActiveAnnotationId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [annotationOpen, eventSheetOpen]);

  const handleToggleAnnotation = useCallback(() => {
    setAnnotationOpen((prevOpen) => {
      const nextOpen = !prevOpen;
      if (!nextOpen) {
        setActiveAnnotationId(null);
      }
      return nextOpen;
    });
  }, []);

  const handleCloseAnnotation = useCallback(() => {
    setAnnotationOpen(false);
    setActiveAnnotationId(null);
  }, []);

  const handleSelectAnnotationFromPoem = useCallback((annotationId: string) => {
    setActiveTab('allusions');
    setActiveAnnotationId((prevId) => (prevId === annotationId ? null : annotationId));
  }, []);

  const handleSelectAnnotationFromDrawer = useCallback((annotationId: string) => {
    setActiveAnnotationId((prevId) => (prevId === annotationId ? null : annotationId));
  }, []);

  const handleReturnToTimelineNode = useCallback(
    (targetNode: TimelineNode) => {
      setEventSheetOpen(false);
      navigate(`/poet/${poet.id}`);
      focusTimelineNode(targetNode.poem.id, 'smooth');
    },
    [focusTimelineNode, navigate, poet.id],
  );

  const controlPillBase = isDark
    ? 'border-[#F5F0E6]/18 bg-[#12161B]/45 text-[#F5F0E6]/85 hover:border-[#F5F0E6]/38 hover:bg-[#12161B]/72 hover:text-[#F5F0E6]'
    : 'border-[#1F1E1C]/16 bg-[#F7F2E8]/62 text-[#1F1E1C]/82 hover:border-[#1F1E1C]/35 hover:bg-[#F7F2E8]/88 hover:text-[#1F1E1C]';

  return (
    <motion.section
      aria-label={`《${poem.title}》沉浸鉴赏`}
      data-testid="poem-page"
      data-poet-id={poet.id}
      data-poem-id={poem.id}
      data-surface-tone={backdrop.surfaceTone}
      data-writing-mode={writingMode}
      data-annotation-open={annotationOpen ? 'true' : 'false'}
      data-active-annotation={activeAnnotationId ?? ''}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-30 flex flex-col overflow-hidden"
    >
      {/* Layer 1: Instant dominantColor + blurred LQIP */}
      <div
        data-testid="poem-backdrop-lqip"
        aria-hidden="true"
        style={{
          backgroundColor: backdrop.dominantColor,
          backgroundImage: backdrop.lqip ? `url("${backdrop.lqip}")` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: backdrop.focalPoint ?? '50% 50%',
          filter: 'blur(20px)',
          transform: 'scale(1.1)',
        }}
        className="pointer-events-none absolute inset-0 z-0"
      />

      {/* Layer 2: 1600x900 WebP backdrop with 28s slow GPU breathing */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        <img
          data-testid="poem-backdrop-image"
          data-loaded={imageLoaded && !imageError ? 'true' : 'false'}
          src={resolveAssetUrl(backdrop.src)}
          alt={backdrop.alt}
          decoding="async"
          onLoad={() => {
            setImageError(false);
            setImageLoaded(true);
          }}
          onError={() => {
            setImageError(true);
            setImageLoaded(false);
          }}
          style={{
            objectPosition: backdrop.focalPoint ?? '50% 50%',
          }}
          className={`backdrop-breathing h-full w-full object-cover transition-opacity duration-700 ${
            imageLoaded && !imageError ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* Layer 3: Adaptive non-uniform atmospheric contrast veil */}
      <div
        data-testid="poem-backdrop-veil"
        aria-hidden="true"
        style={{
          background: buildVeilStyle(backdrop.surfaceTone, backdrop.maskStrength),
        }}
        className="pointer-events-none absolute inset-0 z-[2]"
      />

      {/* Top quiet floating bar */}
      <header className="pointer-events-none relative z-20 flex items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-6">
        <Link
          to={`/poet/${poet.id}`}
          data-testid="poem-back-timeline"
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs tracking-[0.16em] opacity-75 backdrop-blur-md transition-all duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] sm:text-[13px] ${controlPillBase}`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>返回卷轴</span>
        </Link>

        <div className="pointer-events-auto flex items-center gap-2.5">
          {/* Desktop-only writing mode toggle */}
          {isDesktopViewport ? (
            <button
              type="button"
              data-testid="writing-mode-toggle"
              onClick={toggleWritingMode}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs tracking-[0.16em] opacity-75 backdrop-blur-md transition-all duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] sm:text-[13px] ${controlPillBase}`}
            >
              {writingMode === 'vertical' ? (
                <>
                  <Rows2 className="h-3.5 w-3.5" />
                  <span>横排</span>
                </>
              ) : (
                <>
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>竖排</span>
                </>
              )}
            </button>
          ) : null}

          <button
            type="button"
            data-testid="annotation-toggle"
            aria-expanded={annotationOpen}
            onClick={handleToggleAnnotation}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs tracking-[0.16em] backdrop-blur-md transition-all duration-300 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] sm:text-[13px] ${
              annotationOpen
                ? 'border-[var(--cinnabar)] bg-[var(--cinnabar)] text-[#F7F2E8] opacity-100'
                : `opacity-75 hover:opacity-100 ${controlPillBase}`
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{annotationOpen ? '收起笺注' : '笺注'}</span>
          </button>
        </div>
      </header>

      {/* Main Poetry Stage with subtle left avoidance when desktop drawer opens */}
      <main
        className={`relative z-10 flex min-h-0 flex-1 items-center justify-center transition-[padding-right] duration-300 ease-out ${
          annotationOpen && isDesktopViewport ? 'md:pr-[390px] lg:pr-[420px]' : ''
        }`}
      >
        <PoemTextRenderer
          poem={poem}
          fallbackSeal={poet.seal}
          writingMode={writingMode}
          surfaceTone={backdrop.surfaceTone}
          annotationOpen={annotationOpen}
          activeAnnotationId={activeAnnotationId}
          onSelectAnnotation={handleSelectAnnotationFromPoem}
        />
      </main>

      {/* Bottom quiet floating bar: corner chronology pill + adjacent poem links */}
      <footer
        className={`pointer-events-none relative z-20 flex items-center justify-between gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-[padding-right] duration-300 ease-out sm:px-8 sm:pb-6 ${
          annotationOpen && isDesktopViewport ? 'md:pr-[418px] lg:pr-[448px]' : ''
        }`}
      >
        {/* Corner Chronology Pill (opens LifeEventSheet in-place without leaving poem) */}
        <button
          type="button"
          data-testid="poem-chronology-pill"
          onClick={() => setEventSheetOpen(true)}
          className={`pointer-events-auto inline-flex max-w-[60vw] cursor-pointer items-center gap-2 truncate rounded-full border px-3.5 py-1.5 text-xs tracking-[0.12em] opacity-75 backdrop-blur-md transition-all duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] ${controlPillBase}`}
        >
          <Clock className="h-3.5 w-3.5 shrink-0 opacity-80" />
          <span className="truncate">{event.shortTag}</span>
        </button>

        {/* Prev / Next Poem links across the poet's 10 works */}
        <nav
          aria-label="上下篇切换"
          className="pointer-events-auto flex items-center gap-2"
        >
          {prev ? (
            <Link
              to={`/poet/${poet.id}/poem/${prev.poem.id}`}
              data-testid="poem-prev-link"
              aria-label={`上一首：《${prev.poem.title}》`}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs tracking-[0.12em] opacity-70 backdrop-blur-md transition-all duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] ${controlPillBase}`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">上一首</span>
            </Link>
          ) : null}

          {next ? (
            <Link
              to={`/poet/${poet.id}/poem/${next.poem.id}`}
              data-testid="poem-next-link"
              aria-label={`下一首：《${next.poem.title}》`}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs tracking-[0.12em] opacity-70 backdrop-blur-md transition-all duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--cinnabar)] ${controlPillBase}`}
            >
              <span className="hidden sm:inline">下一首</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </nav>
      </footer>

      {/* Collapsible Annotation Drawer */}
      <AnnotationDrawer
        open={annotationOpen}
        poem={poem}
        surfaceTone={backdrop.surfaceTone}
        isDesktopViewport={isDesktopViewport}
        activeTab={activeTab}
        activeAnnotationId={activeAnnotationId}
        onTabChange={setActiveTab}
        onSelectAnnotation={handleSelectAnnotationFromDrawer}
        onClose={handleCloseAnnotation}
      />

      {/* In-Place Biographical LifeEventSheet (closes cleanly back into poem) */}
      <LifeEventSheet
        open={eventSheetOpen}
        node={node}
        context="poem"
        isDesktopViewport={isDesktopViewport}
        onClose={() => setEventSheetOpen(false)}
        onAction={handleReturnToTimelineNode}
      />
    </motion.section>
  );
}

export function PoemImmersivePage() {
  const { poetId, poemId } = useParams<{ poetId: string; poemId: string }>();
  const { focusTimelineNode } = useOutletContext<TimelineOutletContext>();

  const match = getNodeByPoemId(poetId, poemId);

  if (!match) {
    return <Navigate to={poetId ? `/poet/${poetId}` : '/'} replace />;
  }

  // Keyed by poetId/poemId so switching prev/next poem cleanly resets loaded/drawer state
  return (
    <PoemStage
      key={`${match.poet.id}/${match.node.poem.id}`}
      poet={match.poet}
      node={match.node}
      focusTimelineNode={focusTimelineNode}
    />
  );
}
