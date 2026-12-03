import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Outlet, useNavigate, useParams } from 'react-router';
import { LifeEventSheet } from '../components/LifeEventSheet';
import { PaperCanvas } from '../components/PaperCanvas';
import {
  DesktopHorizontalTimeline,
  type DesktopTimelineHandle,
} from '../components/timeline/DesktopHorizontalTimeline';
import {
  MobileVerticalTimeline,
  type MobileTimelineHandle,
} from '../components/timeline/MobileVerticalTimeline';
import { TimelineNav } from '../components/timeline/TimelineNav';
import { SITE_CONFIG } from '../config/site';
import { getPoetById } from '../data';
import { useBackdropPreloader } from '../hooks/useBackdropPreloader';
import { useViewportCapabilities } from '../hooks/useViewportCapabilities';
import type {
  MoodPreset,
  PoetRecord,
  TimelineNode,
  TimelineOutletContext,
} from '../types/exhibition';
import { getMoodOklchCss } from '../utils/oklch';

interface TimelineWorkspaceProps {
  poet: PoetRecord;
  poemId: string | undefined;
}

function TimelineWorkspace({ poet, poemId }: TimelineWorkspaceProps) {
  const navigate = useNavigate();
  const { isDesktopViewport, isDesktopHorizontal, scrollMode } =
    useViewportCapabilities();

  const initialNodeIndex = useMemo(() => {
    if (!poemId) return 0;
    const found = poet.nodes.findIndex((n) => n.poem.id === poemId);
    return found >= 0 ? found : 0;
  }, [poet.nodes, poemId]);

  const [activeIndex, setActiveIndex] = useState<number>(initialNodeIndex);
  const [activeMood, setActiveMood] = useState<MoodPreset>(
    poet.nodes[initialNodeIndex]?.mood ?? poet.defaultMood,
  );
  const [selectedEventNode, setSelectedEventNode] = useState<TimelineNode | null>(
    null,
  );
  const [hasScrolled, setHasScrolled] = useState(false);

  const paperCanvasRef = useRef<HTMLDivElement | null>(null);
  const desktopTimelineRef = useRef<DesktopTimelineHandle | null>(null);
  const mobileTimelineRef = useRef<MobileTimelineHandle | null>(null);

  const isOverlayLocked = Boolean(selectedEventNode) || Boolean(poemId);

  const { preloadPoem } = useBackdropPreloader(poet.nodes, activeIndex);

  const handleActiveChange = useCallback((idx: number, mood: MoodPreset) => {
    setActiveIndex(idx);
    setActiveMood(mood);
  }, []);

  const focusTimelineNode = useCallback(
    (targetPoemId: string, behavior: ScrollBehavior = 'smooth') => {
      const idx = poet.nodes.findIndex((n) => n.poem.id === targetPoemId);
      if (idx < 0) return;

      const node = poet.nodes[idx];
      setActiveIndex(idx);
      setActiveMood(node.mood);

      if (paperCanvasRef.current) {
        paperCanvasRef.current.style.setProperty(
          '--bg-paper',
          getMoodOklchCss(node.mood),
        );
      }

      window.requestAnimationFrame(() => {
        if (isDesktopHorizontal) {
          desktopTimelineRef.current?.focusNodeByPoemId(targetPoemId, behavior);
        } else {
          mobileTimelineRef.current?.focusNodeByPoemId(targetPoemId, behavior);
        }
      });
    },
    [isDesktopHorizontal, poet.nodes],
  );

  // Sync background timeline position ONLY on initial deep-link mount with a poemId,
  // so navigating from the timeline into a poem and back preserves exact scrollLeft (0px drift).
  const initialDeepLinkPoemRef = useRef<string | undefined>(poemId);
  useEffect(() => {
    const deepPoemId = initialDeepLinkPoemRef.current;
    if (!deepPoemId) return;
    initialDeepLinkPoemRef.current = undefined;

    const idx = poet.nodes.findIndex((n) => n.poem.id === deepPoemId);
    if (idx < 0) return;

    const frame = window.requestAnimationFrame(() => {
      if (isDesktopHorizontal) {
        desktopTimelineRef.current?.focusNodeByPoemId(deepPoemId, 'instant');
      } else {
        mobileTimelineRef.current?.focusNodeByPoemId(deepPoemId, 'instant');
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isDesktopHorizontal, poet.nodes]);

  // Document title for timeline view (poem route overrides when mounted)
  useEffect(() => {
    if (!poemId) {
      document.title = `${poet.name} · ${SITE_CONFIG.title}`;
    }
  }, [poemId, poet.name]);

  // Lock body scroll on mobile when overlay sheet or poem view is active
  useEffect(() => {
    if (!isOverlayLocked || isDesktopHorizontal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isDesktopHorizontal, isOverlayLocked]);

  const handleEventAction = useCallback(
    (node: TimelineNode) => {
      setSelectedEventNode(null);
      navigate(`/poet/${poet.id}/poem/${node.poem.id}`);
    },
    [navigate, poet.id],
  );

  const outletContext = useMemo<TimelineOutletContext>(
    () => ({
      poet,
      focusTimelineNode,
    }),
    [focusTimelineNode, poet],
  );

  return (
    <PaperCanvas
      ref={paperCanvasRef}
      mood={activeMood}
      instantMood={isDesktopHorizontal}
    >
      <div
        data-testid="timeline-page"
        data-poet-id={poet.id}
        data-scroll-mode={scrollMode}
        data-active-index={activeIndex}
        data-overlay-locked={isOverlayLocked ? 'true' : 'false'}
        className="relative min-h-dvh w-full"
      >
        <TimelineNav
          poet={poet}
          isDesktopHorizontal={isDesktopHorizontal}
          hasScrolled={hasScrolled}
        />

        {isDesktopHorizontal ? (
          <DesktopHorizontalTimeline
            ref={desktopTimelineRef}
            poet={poet}
            activeIndex={activeIndex}
            isOverlayLocked={isOverlayLocked}
            paperCanvasRef={paperCanvasRef}
            onActiveChange={handleActiveChange}
            onUserScrollActivity={() => setHasScrolled(true)}
            onSelectEvent={(node) => setSelectedEventNode(node)}
            onPreloadPoem={preloadPoem}
          />
        ) : (
          <MobileVerticalTimeline
            ref={mobileTimelineRef}
            poet={poet}
            activeIndex={activeIndex}
            paperCanvasRef={paperCanvasRef}
            onActiveChange={handleActiveChange}
            onSelectEvent={(node) => setSelectedEventNode(node)}
            onPreloadPoem={preloadPoem}
          />
        )}

        <LifeEventSheet
          open={Boolean(selectedEventNode)}
          node={selectedEventNode}
          context="timeline"
          isDesktopViewport={isDesktopViewport}
          onClose={() => setSelectedEventNode(null)}
          onAction={handleEventAction}
        />

        {/* Nested full-viewport immersive poem overlay route */}
        <Outlet context={outletContext} />
      </div>
    </PaperCanvas>
  );
}

export function PoetTimelinePage() {
  const { poetId, poemId } = useParams<{ poetId: string; poemId?: string }>();
  const poet = getPoetById(poetId);

  if (!poet) {
    return <Navigate to="/" replace />;
  }

  // Keyed by poet.id so switching poets resets timeline state cleanly without setState-in-effect
  return <TimelineWorkspace key={poet.id} poet={poet} poemId={poemId} />;
}
