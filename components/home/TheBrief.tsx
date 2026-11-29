import { roleAnchor } from '@/lib/evidence';
import { degrees } from '@/lib/education';
import { roles } from '@/lib/experience';
import { coreSkills, skillGroups } from '@/lib/skills';

const certifications = skillGroups.find((group) => group.label === 'Certifications')?.skills ?? [];

const card =
  'rounded-[2rem] border border-[var(--border)] bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(250,250,250,0.96))] shadow-[var(--shadow-card)]';

export default function TheBrief() {
  return (
    <section
      id="brief"
      className="relative overflow-hidden border-t border-[var(--border)] bg-[radial-gradient(circle_at_86%_12%,rgba(0,200,150,0.06),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(250,250,250,0.94))] px-4 py-24 sm:py-28"
    >
      <div className="mx-auto max-w-5xl">
        <h2 className="text-4xl font-semibold tracking-tight text-[var(--text)] sm:text-5xl">
          Where I’ve worked
        </h2>

        <div className={`mt-10 divide-y divide-[var(--border)] px-6 sm:px-10 ${card}`}>
          {roles.map((role) => (
            <div
              key={role.slug}
              id={roleAnchor(role.slug)}
              data-reading={role.company}
              className="grid gap-x-12 gap-y-4 py-9 md:grid-cols-[13rem_minmax(0,1fr)]"
            >
              <div>
                <h3 className="text-xl font-semibold tracking-tight text-[var(--text)]">
                  {role.company}
                </h3>
                <p className="mt-1 text-sm text-[var(--text-sec)]">{role.title}</p>
                <p className="mt-2 text-sm text-[var(--text-muted)]">{role.period}</p>
                <p className="text-sm text-[var(--text-muted)]">{role.location}</p>
              </div>
              <div className="max-w-xl">
                <p className="text-pretty text-base leading-7 text-[var(--text)] sm:text-[17px] sm:leading-8">
                  {role.summary}
                </p>
                <p className="mt-3 text-pretty text-[15px] leading-7 text-[var(--text-sec)]">
                  {role.result}
                </p>
                <p className="mt-5 text-[13px] leading-6 text-[var(--text-muted)]">
                  {role.tools.join(', ')}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-[1.25fr_1fr]">
          <div data-reading="Skills" className={`p-6 sm:p-9 ${card}`}>
            <h3 className="text-lg font-semibold tracking-tight text-[var(--text)]">
              What I work with
            </h3>
            <dl className="mt-5 space-y-3.5">
              {coreSkills.map(({ label, items }) => (
                <div key={label} className="grid gap-x-6 sm:grid-cols-[9rem_minmax(0,1fr)]">
                  <dt className="text-sm leading-6 text-[var(--text-muted)]">{label}</dt>
                  <dd className="text-sm leading-6 text-[var(--text-sec)]">{items.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div data-reading="Education" className={`p-6 sm:p-9 ${card}`}>
            <h3 className="text-lg font-semibold tracking-tight text-[var(--text)]">Education</h3>
            <ul className="mt-5 space-y-4">
              {degrees.map((degree) => (
                <li key={degree.school}>
                  <p className="text-sm font-medium leading-6 text-[var(--text)]">{degree.degree}</p>
                  <p className="text-sm leading-6 text-[var(--text-muted)]">
                    {degree.school}, {degree.period}
                  </p>
                </li>
              ))}
              {certifications.map((name) => (
                <li key={name} className="text-sm leading-6 text-[var(--text-sec)]">
                  {name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
