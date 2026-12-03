import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { POETS } from '../../data';
import type { PoetRecord } from '../../types/exhibition';

interface TimelineNavProps {
  poet: PoetRecord;
  isDesktopHorizontal: boolean;
  hasScrolled: boolean;
}

export function TimelineNav({
  poet,
  isDesktopHorizontal,
  hasScrolled,
}: TimelineNavProps) {
  return (
    <header
      data-testid="timeline-nav"
      className="fixed inset-x-0 top-0 z-20 border-b border-[var(--hairline)] bg-[var(--bg-paper)]/82 backdrop-blur-md transition-colors duration-500"
    >
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:h-16 sm:px-8">
        {/* Left: Back to curation home + active poet identity */}
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <Link
            to="/"
            data-testid="nav-home"
            className="inline-flex shrink-0 items-center gap-1.5 text-xs tracking-[0.16em] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--cinnabar)] sm:text-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">返回策展目录</span>
            <span className="sm:hidden">目录</span>
          </Link>

          <span
            aria-hidden="true"
            className="h-3.5 w-px shrink-0 bg-[var(--hairline-strong)]"
          />

          <div className="flex min-w-0 items-baseline gap-2.5 truncate">
            <h1 className="font-serif-poem text-base font-semibold tracking-[0.18em] text-[var(--ink-primary)] sm:text-lg">
              {poet.name}
            </h1>
            <span className="hidden text-xs tracking-[0.12em] text-[var(--ink-muted)] md:inline">
              {poet.dynasty} · {poet.lifespan}
            </span>
          </div>
        </div>

        {/* Right: Desktop gesture hint + 3-poet quick switcher */}
        <div className="flex shrink-0 items-center gap-4 sm:gap-6">
          {isDesktopHorizontal ? (
            <span
              data-testid="scroll-hint"
              aria-hidden={hasScrolled}
              className={`hidden text-xs tracking-[0.14em] text-[var(--ink-muted)] transition-opacity duration-700 lg:inline ${
                hasScrolled ? 'pointer-events-none opacity-0' : 'opacity-85'
              }`}
            >
              滚轮 / 拖拽 / ← → 展卷
            </span>
          ) : null}

          <nav aria-label="切换诗人" className="flex items-center gap-1 sm:gap-2">
            {POETS.map((item) => {
              const isCurrent = item.id === poet.id;
              return (
                <Link
                  key={item.id}
                  to={`/poet/${item.id}`}
                  data-testid={`poet-switcher-${item.id}`}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`relative rounded-[2px] px-2.5 py-1 text-xs tracking-[0.16em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cinnabar)] sm:px-3 sm:text-sm ${
                    isCurrent
                      ? 'font-medium text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {item.name}
                  {isCurrent ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 -bottom-[1px] h-[1.5px] bg-[var(--cinnabar)]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
