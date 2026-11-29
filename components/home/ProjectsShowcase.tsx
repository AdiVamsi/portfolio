'use client';

import { motion } from 'framer-motion';
import { ArrowUpRight, BriefcaseBusiness, ChevronDown } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { factAnchor, projectAnchor, projectTitle } from '@/lib/evidence';
import { portfolioProjects, type PortfolioProject } from '@/lib/portfolioProjects';

const highlightedProjects = portfolioProjects.filter((project) => project.featured);
const otherProjects = portfolioProjects.filter((project) => !project.featured);

const articleId = (project: PortfolioProject) => projectAnchor(project.slug);

/* "Customer Support Copilot for SaaS Teams" -> title + audience */
function splitName(name: string) {
  const [title, ...rest] = name.split(' for ');
  return { title, audience: rest.length ? `for ${rest.join(' for ')}` : '' };
}

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
      {children}
    </p>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <li className="rounded-full border border-[var(--border)] bg-white/75 px-3 py-1 text-xs font-medium text-[var(--text-sec)]">
      {children}
    </li>
  );
}

/* Which highlighted project is crossing the reading line of the viewport */
function useActiveProject() {
  const [activeSlug, setActiveSlug] = useState(highlightedProjects[0].slug);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((item) => item.isIntersecting);
        if (entry) setActiveSlug((entry.target as HTMLElement).dataset.slug ?? '');
      },
      { rootMargin: '-40% 0px -59% 0px' },
    );

    highlightedProjects.forEach((project) => {
      const element = document.getElementById(articleId(project));
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  return activeSlug;
}

function ProjectIndex({ activeSlug }: { activeSlug: string }) {
  const activeIndex = highlightedProjects.findIndex((project) => project.slug === activeSlug);

  return (
    <nav aria-label="Highlighted projects" className="sticky top-28 hidden self-start lg:block">
      <Label>Highlighted work</Label>

      <div className="relative mt-5">
        <span className="absolute inset-y-0 left-0 w-0.5 rounded-full bg-[var(--border)]" />
        <motion.span
          className="absolute inset-y-0 left-0 w-0.5 origin-top rounded-full bg-[var(--accent)]"
          initial={false}
          animate={{ scaleY: (activeIndex + 1) / highlightedProjects.length }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        />

        <ol>
          {highlightedProjects.map((project, index) => {
            const isActive = project.slug === activeSlug;
            return (
              <li key={project.slug}>
                <a
                  href={`#${articleId(project)}`}
                  aria-current={isActive ? 'true' : undefined}
                  className="group flex gap-3 rounded-r-2xl py-4 pl-5 pr-2 outline-offset-2"
                >
                  <span
                    className={`pt-0.5 font-mono text-xs transition-colors ${
                      isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>
                    <span
                      className={`block text-[15px] font-semibold leading-snug transition-colors group-hover:text-[var(--text)] ${
                        isActive ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {splitName(project.name).title}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[var(--text-muted)]">
                      {project.category}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>

      <a
        href="#more-projects"
        className="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white/80 px-4 py-2 text-xs font-medium text-[var(--text-sec)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)]"
      >
        {otherProjects.length} more projects
        <ChevronDown size={14} className="text-[var(--accent)]" />
      </a>
    </nav>
  );
}

function FlowStrip({ slug, steps }: { slug: string; steps: string[] }) {
  return (
    <ol data-flow={slug} className="mt-4 grid gap-0 sm:grid-cols-5">
      {steps.map((step, index) => (
        <motion.li
          key={step}
          initial={{ opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ delay: index * 0.1, duration: 0.35, ease: 'easeOut' }}
          className="relative flex items-start gap-3 pb-5 last:pb-0 sm:block sm:pb-0 sm:pr-3"
        >
          {index < steps.length - 1 ? (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-[13px] top-7 w-px bg-[var(--accent-border)] sm:bottom-auto sm:left-7 sm:right-0 sm:top-[13px] sm:h-px sm:w-auto"
            />
          ) : null}
          <span data-flow-node className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--accent-border)] bg-[linear-gradient(var(--accent-dim),var(--accent-dim)),linear-gradient(#fff,#fff)] font-mono text-[11px] font-semibold text-[var(--text)]">
            {index + 1}
          </span>
          <span className="block pt-1 text-[13px] font-medium leading-5 text-[var(--text-sec)] sm:mt-2.5 sm:pt-0">
            {step}
          </span>
        </motion.li>
      ))}
    </ol>
  );
}

function HighlightedProject({ project, index }: { project: PortfolioProject; index: number }) {
  const { title, audience } = splitName(project.name);
  const headingId = `${articleId(project)}-title`;

  return (
    <article
      id={articleId(project)}
      data-slug={project.slug}
      data-reading={projectTitle(project.name)}
      aria-labelledby={headingId}
      className="relative overflow-hidden rounded-[2rem] border border-[var(--border)] bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(250,250,250,0.96))] p-5 shadow-[var(--shadow-card)] sm:p-8"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-2 select-none text-[5.5rem] font-bold leading-none tracking-tighter text-[var(--accent)] opacity-[0.09] sm:right-7 sm:text-[8rem]"
      >
        {String(index + 1).padStart(2, '0')}
      </span>

      <header className="relative pr-14 sm:pr-32">
        <p className="inline-flex rounded-full border border-[var(--accent-border)] bg-[var(--accent-dim)] px-3 py-1 text-xs font-medium text-[var(--text-sec)]">
          {project.category}
        </p>
        <h3
          id={headingId}
          className="mt-4 text-2xl font-semibold leading-tight tracking-tight text-[var(--text)] sm:text-[2.1rem]"
        >
          {title}
          {audience ? <span className="block text-[var(--text-muted)]">{audience}</span> : null}
        </h3>
      </header>

      <p className="relative mt-5 max-w-2xl text-[15px] leading-7 text-[var(--text-sec)] sm:text-base sm:leading-8">
        {project.description}
      </p>

      {project.flow ? (
        <div className="mt-7 rounded-[1.4rem] border border-[var(--accent-border)] bg-[linear-gradient(180deg,rgba(0,200,150,0.05),rgba(255,255,255,0.7))] p-5">
          <Label>How it works</Label>
          <FlowStrip slug={project.slug} steps={project.flow} />
        </div>
      ) : null}

      <div className="mt-7">
        <Label>Highlights</Label>
        <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {project.features.map((feature, position) => (
            <li
              key={feature}
              id={factAnchor(`${project.slug}-${position}`)}
              className="rounded-r-lg border-l-2 border-[var(--accent-border)] pl-4 text-sm leading-6 text-[var(--text-sec)]"
            >
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <footer className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-[var(--border)] pt-5">
        <Label>Stack</Label>
        <ul className="flex flex-wrap gap-2">
          {project.stack.map((item) => (
            <Chip key={item}>{item}</Chip>
          ))}
        </ul>
      </footer>
    </article>
  );
}

function ProjectCard({ project }: { project: PortfolioProject }) {
  return (
    <article
      id={articleId(project)}
      data-reading={projectTitle(project.name)}
      className="flex flex-col rounded-[1.7rem] border border-[var(--border)] bg-white/80 p-5 transition-[border-color,box-shadow] duration-200 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow-card)] sm:p-6"
    >
      <p className="text-xs font-medium text-[var(--text-muted)]">
        {[project.category, project.year].filter(Boolean).join(' · ')}
      </p>
      <h3 className="mt-2 text-xl font-semibold tracking-tight text-[var(--text)]">{project.name}</h3>
      <p className="mt-3 text-sm leading-6 text-[var(--text-sec)]">{project.description}</p>

      <ul className="mb-5 mt-5 flex flex-wrap gap-2">
        {project.stack.slice(0, 5).map((item) => (
          <Chip key={item}>{item}</Chip>
        ))}
      </ul>

      <details className="group mt-auto border-t border-[var(--border)] pt-4">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-1 text-sm font-medium text-[var(--text)] [&::-webkit-details-marker]:hidden">
          Highlights
          <ChevronDown
            size={16}
            className="text-[var(--accent)] transition-transform duration-200 group-open:rotate-180"
          />
        </summary>
        <ul className="mt-3 space-y-3">
          {project.features.map((feature, position) => (
            <li
              key={feature}
              id={factAnchor(`${project.slug}-${position}`)}
              className="rounded-r-lg border-l-2 border-[var(--accent-border)] pl-3 text-[13px] leading-5 text-[var(--text-sec)]"
            >
              {feature}
            </li>
          ))}
        </ul>
      </details>

      {project.github ? (
        <a
          href={project.github}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 self-start rounded-full border border-[var(--border-accent)] bg-white/85 px-4 py-2 text-sm font-medium text-[var(--text)] transition-opacity hover:opacity-80"
        >
          View repository
          <ArrowUpRight size={15} className="text-[var(--accent)]" />
        </a>
      ) : null}
    </article>
  );
}

export default function ProjectsShowcase() {
  const activeSlug = useActiveProject();

  return (
    <section
      id="projects"
      className="relative overflow-clip border-t border-[var(--border)] bg-[radial-gradient(circle_at_12%_16%,rgba(0,200,150,0.1),transparent_20%),radial-gradient(circle_at_86%_10%,rgba(0,200,150,0.08),transparent_18%),linear-gradient(180deg,rgba(255,255,255,0.06)_0%,rgba(255,255,255,0.68)_14%,rgba(250,250,250,0.9)_42%,rgba(255,255,255,0.98)_100%)] px-4 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white/75 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-[var(--text-muted)]">
            <BriefcaseBusiness size={14} className="text-[var(--accent)]" />
            Featured projects
          </div>
          <h2 className="mt-6 text-4xl font-semibold tracking-tight text-[var(--text)] sm:text-5xl">
            Featured AI and backend systems.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-balance text-sm leading-7 text-[var(--text-muted)] sm:text-[15px]">
            AI assistants that show their evidence, respect access limits, and get checked against
            reference cases.
          </p>
        </div>

        <div className="mt-14 grid gap-10 lg:grid-cols-[14.5rem_minmax(0,1fr)]">
          <ProjectIndex activeSlug={activeSlug} />
          <div className="space-y-8">
            {highlightedProjects.map((project, index) => (
              <HighlightedProject key={project.slug} project={project} index={index} />
            ))}
          </div>
        </div>

        <div id="more-projects" className="mt-20">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
            More projects
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {otherProjects.map((project) => (
              <ProjectCard key={project.slug} project={project} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
