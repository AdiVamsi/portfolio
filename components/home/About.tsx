import { contact } from '@/lib/contact';
import { factAnchor } from '@/lib/evidence';

const paragraph = 'mt-6 text-pretty text-base leading-8 text-[var(--text-sec)] sm:text-lg';

export default function About() {
  const { why, work, team, outside } = contact.about;

  return (
    <section id="about" aria-label="About" className="relative z-10 px-4 pb-24 pt-6 sm:pb-28">
      <div className="mx-auto max-w-2xl">
        <p
          id={factAnchor('about-why')}
          className="text-balance rounded-lg text-[1.35rem] font-medium leading-9 tracking-tight text-[var(--text)] sm:text-2xl sm:leading-10"
        >
          {why}
        </p>
        <p className={paragraph}>{work}</p>
        <p className={paragraph}>
          <span id={factAnchor('about-team')} className="rounded-lg">
            {team}
          </span>{' '}
          <span id={factAnchor('about-outside')} className="rounded-lg">
            {outside}
          </span>
        </p>
      </div>
    </section>
  );
}
