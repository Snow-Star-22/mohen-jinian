import { useEffect } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { PaperCanvas } from '../components/PaperCanvas';
import { SealStamp } from '../components/SealStamp';
import { SITE_CONFIG } from '../config/site';
import { POETS } from '../data';

export function HomePage() {
  useEffect(() => {
    document.title = `${SITE_CONFIG.title} · 诗人一生与诗词策展`;
  }, []);

  return (
    <PaperCanvas mood="warm-xuan">
      <main
        data-testid="home-page"
        className="mx-auto flex min-h-dvh w-full max-w-[1280px] flex-col justify-between px-6 py-12 sm:px-10 md:py-16 lg:px-16"
      >
        {/* Curatorial Exhibition Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-start justify-between gap-4 border-b border-[var(--hairline)] pb-7 md:flex-row md:items-end"
        >
          <div className="space-y-2.5">
            <p className="text-[11px] tracking-[0.28em] text-[var(--cinnabar)]">
              数字诗卷策展 · 叁位诗人 · 叁拾首代表作
            </p>
            <h1
              data-testid="site-title"
              className="font-serif-poem text-3xl font-semibold tracking-[0.26em] text-[var(--ink-primary)] sm:text-4xl"
            >
              {SITE_CONFIG.title}
            </h1>
          </div>

          <p className="font-kai-note max-w-md text-sm leading-[1.85] tracking-[0.06em] text-[var(--ink-secondary)] md:text-right">
            {SITE_CONFIG.subtitle}
          </p>
        </motion.header>

        {/* Three Vertical Curatorial Poet Cards */}
        <section
          aria-label="策展诗人目录"
          className="my-10 grid grid-cols-1 gap-6 md:my-14 md:grid-cols-3 md:gap-8 lg:gap-11"
        >
          {POETS.map((poet, index) => (
            <motion.div
              key={poet.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.75,
                delay: 0.12 + index * 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Link
                to={`/poet/${poet.id}`}
                data-testid={`poet-card-${poet.id}`}
                className="group relative flex h-full min-h-[300px] flex-col justify-between overflow-hidden rounded-[2px] border border-[var(--hairline)] bg-[#F9F6EE]/55 px-7 py-8 transition-all duration-500 hover:-translate-y-1.5 hover:border-[var(--ink-primary)]/30 hover:bg-[#FAF7F0]/88 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--cinnabar)] md:min-h-[450px] lg:min-h-[490px] lg:px-9 lg:py-10"
              >
                {/* Delicate top ink hairline accent on hover */}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 bg-[var(--cinnabar)]/75 transition-transform duration-500 group-hover:scale-x-100 group-focus-visible:scale-x-100"
                />

                {/* Top section: vertical poet name + seal + dynasty/lifespan */}
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2.5 pt-1">
                    <span className="inline-block text-[11px] tracking-[0.22em] text-[var(--cinnabar)]">
                      {poet.dynasty} · {poet.epithet}
                    </span>
                    <p className="text-xs tracking-[0.16em] text-[var(--ink-muted)]">
                      {poet.lifespan}
                    </p>
                    <p className="font-kai-note text-xs tracking-[0.08em] text-[var(--ink-muted)]">
                      {poet.courtesyName}
                    </p>
                  </div>

                  <div className="flex flex-col items-center gap-3.5">
                    <h2 className="writing-vertical-rl font-serif-poem text-3xl font-semibold tracking-[0.3em] text-[var(--ink-primary)] transition-colors duration-300 group-hover:text-[#11100E] sm:text-[34px]">
                      {poet.name}
                    </h2>
                    <SealStamp seal={poet.seal} size="sm" />
                  </div>
                </div>

                {/* Middle & Bottom: concise epitaph + hover/focus signature quote */}
                <div className="mt-8 space-y-5 md:mt-10">
                  <div className="h-px w-8 bg-[var(--hairline-strong)] transition-all duration-500 group-hover:w-14 group-hover:bg-[var(--cinnabar)]/55" />

                  <p className="font-kai-note text-[15px] leading-[1.9] text-[var(--ink-secondary)]">
                    {poet.shortBio}
                  </p>

                  {/* Signature Quote: calmly visible on mobile, gently revealed on hover/focus on desktop */}
                  <div
                    data-testid={`poet-card-quote-${poet.id}`}
                    className="border-t border-[var(--hairline)] pt-4 transition-all duration-500 md:translate-y-1.5 md:opacity-45 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-visible:translate-y-0 md:group-focus-visible:opacity-100"
                  >
                    <p className="font-serif-poem text-[13px] leading-[1.8] tracking-[0.1em] text-[var(--ink-primary)]">
                      「{poet.signatureQuote}」
                    </p>
                    <span className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] tracking-[0.2em] text-[var(--ink-muted)] transition-colors group-hover:text-[var(--cinnabar)]">
                      <span>展卷观平生 · 十首</span>
                      <span
                        aria-hidden="true"
                        className="transition-transform duration-300 group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </section>

        {/* Quiet exhibition colophon footer */}
        <footer className="flex flex-col items-start justify-between gap-2 border-t border-[var(--hairline)] pt-5 text-[11px] tracking-[0.16em] text-[var(--ink-muted)] sm:flex-row sm:items-center">
          <span>以年为经 · 以诗为纬 · 纸墨之间见平生</span>
          <span>择一卷而入，桌面横卷徐展 · 掌端竖轴垂落</span>
        </footer>
      </main>
    </PaperCanvas>
  );
}
