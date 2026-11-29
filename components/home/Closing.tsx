import { ArrowUpRight, FileText, Mail } from 'lucide-react';
import { contact } from '@/lib/contact';
import report from '@/lib/mind/eval-report.json';

const TESTS = 'https://github.com/AdiVamsi/portfolio/tree/main/eval';

const pill =
  'inline-flex items-center gap-2 rounded-full border border-[var(--border-accent)] bg-white px-5 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]';

/* The score comes from scripts/eval-search.ts, which runs before every build */
export default function Closing() {
  const { published, refused } = report;

  return (
    <section id="contact" data-reading="Contact" className="relative px-4 pb-32 pt-24 text-center">
      <div className="mx-auto max-w-2xl">
        <h2 className="text-4xl font-semibold tracking-tight text-[var(--text)] sm:text-5xl">
          Want to talk?
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-balance text-base leading-7 text-[var(--text-sec)] sm:text-lg sm:leading-8">
          {contact.availability}
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href={`mailto:${contact.email}`}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-dim)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]"
          >
            <Mail size={16} className="text-[var(--accent)]" />
            Email me
          </a>
          <a href={contact.resumeUrl} download className={pill}>
            <FileText size={16} className="text-[var(--accent)]" />
            Resume
          </a>
          <a href={contact.linkedin} target="_blank" rel="noopener noreferrer" className={pill}>
            LinkedIn
            <ArrowUpRight size={15} className="text-[var(--accent)]" />
          </a>
          <a href={contact.github} target="_blank" rel="noopener noreferrer" className={pill}>
            GitHub
            <ArrowUpRight size={15} className="text-[var(--accent)]" />
          </a>
        </div>

        <p className="mx-auto mt-16 max-w-md text-balance text-xs leading-6 text-[var(--text-muted)]">
          The search on this page gets {published.passed} of {published.total} published interview
          questions right and turns down {refused.passed} of {refused.total} off-topic ones.{' '}
          <a
            href={TESTS}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--text-sec)] underline decoration-[var(--accent-border)] decoration-2 underline-offset-4 hover:text-[var(--text)]"
          >
            See the tests
          </a>
        </p>
      </div>
    </section>
  );
}
