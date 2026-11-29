'use client';

import { ArrowUpRight } from 'lucide-react';
import manifest from '@/lib/mind/manifest.json';
import report from '@/lib/mind/eval-report.json';
import { useMind } from './MindProvider';

const TESTS = 'https://github.com/AdiVamsi/portfolio/tree/main/eval';

function Figure({ value, unit, children }: { value: string; unit: string; children: string }) {
  return (
    <div className="border-l-2 border-[var(--accent-border)] pl-4">
      <p className="text-[var(--text)]">
        <span className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{value}</span>{' '}
        <span className="text-sm font-medium text-[var(--text-muted)]">{unit}</span>
      </p>
      <p className="mt-1 text-[13px] leading-5 text-[var(--text-sec)]">{children}</p>
    </div>
  );
}

/* Numbers come from scripts/eval-search.ts, which runs before every build */
export default function ProofBand() {
  const { lastMs } = useMind();
  const { published, refused, unlisted } = report;

  return (
    <section aria-label="How the search is tested" className="relative z-10 px-4 pb-20">
      <div className="mx-auto max-w-6xl rounded-[2rem] border border-[var(--border)] bg-white/85 p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text)] sm:text-xl">
            The search above is retested on every build.
          </h2>
          <a
            href={TESTS}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-sec)] hover:text-[var(--text)]"
          >
            Read the test questions
            <ArrowUpRight size={14} className="text-[var(--accent)]" />
          </a>
        </div>

        <div className="mt-6 grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          <Figure value={String(published.passed)} unit={`of ${published.total}`}>
            published interview questions answered in its top three, none used in training
          </Figure>
          <Figure value={String(refused.passed)} unit={`of ${refused.total}`}>
            off-topic questions it declined instead of guessing
          </Figure>
          <Figure value={String(unlisted.passed)} unit={`of ${unlisted.total}`}>
            technologies I don’t list, named as missing
          </Figure>
          {lastMs === null ? (
            <Figure value={String(Math.round(manifest.bytes / 1024))} unit="KB">
              for the whole search model, running in your browser
            </Figure>
          ) : (
            <Figure value={lastMs < 1 ? '<1' : String(Math.round(lastMs))} unit="ms">
              for your last search, on your device with no server
            </Figure>
          )}
        </div>
      </div>
    </section>
  );
}
