'use client';

import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Briefcase, GraduationCap, Signal, Cpu, MapPin, FileCheck } from 'lucide-react';
import { roleAnchor } from '@/lib/evidence';
import { roles } from '@/lib/experience';
import { portfolioProjects } from '@/lib/portfolioProjects';
import { skillGroups, type SkillGroup } from '@/lib/skills';

const experience = [
  {
    slug: 'heb',
    title: 'GenAI Developer',
    company: 'H-E-B',
    period: 'Jan 2023 – Nov 2026',
    current: true,
    focus: 'Python and FastAPI assistant for curbside and delivery support; top-three retrieval accuracy up from 78% to 89%',
  },
  {
    slug: 'microsoft',
    title: 'Software Engineer',
    company: 'Microsoft',
    period: 'Dec 2020 – Dec 2022',
    current: false,
    focus: 'REST endpoints for a distributed backend service; p95 latency on a key endpoint cut from 480 ms to 350 ms',
  },
];

const education = [
  {
    degree: 'M.S., Information Technology',
    school: 'Webster University',
    detail: 'San Antonio, TX · Grade: 3.6/4.0',
    year: 'Jan 2023 – May 2024',
  },
  {
    degree: 'B.Tech, Computer Science Engineering',
    school: 'GITAM Deemed University',
    detail: 'Hyderabad, India',
    year: 'Jun 2016 – Jun 2020',
  },
];

const skillColors: Record<SkillGroup['color'], string> = {
  teal: '#00c896',
  purple: '#a78bfa',
  amber: '#fbbf24',
  blue: '#60a5fa',
};

const toolkitFor = (slug: string) => roles.find((role) => role.slug === slug)?.toolkit ?? [];

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' as const } },
};

export default function TheBrief() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section
      id="brief"
      ref={ref}
      className="relative overflow-hidden border-t px-4 py-20 sm:py-24"
      style={{
        borderColor: 'var(--border)',
        background: `
          radial-gradient(circle at 86% 18%, rgba(0,200,150,0.06), transparent 22%),
          radial-gradient(circle at 8% 82%, rgba(167,139,250,0.05), transparent 20%),
          linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(250,250,250,0.92) 50%, rgba(255,255,255,0.96) 100%)
        `,
      }}
    >
      <motion.div
        variants={stagger}
        initial="hidden"
        animate={inView ? 'show' : 'hidden'}
        className="mx-auto max-w-6xl"
      >
        {/* Section Header */}
        <motion.div variants={fadeUp} className="mx-auto max-w-3xl text-center">
          <div
            className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium uppercase tracking-[0.2em]"
            style={{ borderColor: 'var(--border)', color: 'var(--text-faint)', background: 'rgba(255,255,255,0.72)' }}
          >
            <Signal size={14} style={{ color: 'var(--accent)' }} />
            The Brief
          </div>

          <h2
            className="mt-6 text-4xl font-semibold tracking-tight sm:text-5xl"
            style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}
          >
            30 seconds. Zero scrolling.
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 sm:text-[15px]" style={{ color: 'var(--text-muted)' }}>
            Career, stack, and education at a glance. If you want the full story, the chat knows everything.
          </p>
        </motion.div>

        {/* Bento Grid */}
        <motion.div variants={stagger} className="mt-12 grid gap-4 lg:grid-cols-3">
          {/* Experience, full width */}
          <motion.div
            variants={fadeUp}
            className="rounded-[2rem] border p-5 sm:p-8 lg:col-span-3"
            style={{
              borderColor: 'var(--border)',
              background: 'linear-gradient(180deg, rgba(255,255,255,0.92), rgba(248,248,248,0.96))',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-[0.85rem]"
                  style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}
                >
                  <Briefcase size={18} style={{ color: 'var(--accent)' }} />
                </div>
                <p className="text-xs font-medium uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
                  Experience
                </p>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-medium text-[var(--text-sec)]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} className="text-[var(--accent)]" />
                  San Antonio, TX, open to relocate anywhere
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileCheck size={13} className="text-[var(--accent)]" />
                  Immediately available, GenAI and backend roles
                </span>
              </div>
            </div>

            <div className="mt-3 divide-y divide-[var(--border)]">
              {experience.map((role) => (
                <div
                  key={role.company}
                  id={roleAnchor(role.slug)}
                  data-reading={role.company}
                  className="grid gap-x-10 gap-y-5 py-7 last:pb-1 lg:grid-cols-[17rem_minmax(0,1fr)]"
                >
                  <div>
                    <p className="flex items-center gap-2.5 text-base font-semibold text-[var(--text)]">
                      {role.title}
                      {role.current && (
                        <span
                          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
                          style={{ color: 'var(--accent)', background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}
                        >
                          <span className="dot-accent" style={{ width: '5px', height: '5px' }} />
                          Latest
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-sm text-[var(--text-sec)]">
                      {role.company}, {role.period}
                    </p>
                    <p className="mt-2.5 text-[13px] leading-6 text-[var(--text-sec)]">{role.focus}</p>
                  </div>

                  <div className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
                    {toolkitFor(role.slug).map(({ label, items }) => (
                      <div key={label} className="border-l-2 border-[var(--accent-border)] pl-4">
                        <p className="text-[13px] font-semibold text-[var(--text)]">{label}</p>
                        <p className="mt-1.5 text-[13px] leading-6 text-[var(--text-sec)]">
                          {items.join(', ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Technical stack */}
          <motion.div
            data-reading="Skills"
            variants={fadeUp}
            className="rounded-[2rem] border p-5 sm:p-8 lg:col-span-2"
            style={{
              borderColor: 'var(--border)',
              background: 'linear-gradient(180deg, rgba(255,255,255,0.92), rgba(248,248,248,0.96))',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-[0.85rem]"
                style={{ background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.2)' }}
              >
                <Cpu size={18} style={{ color: '#a78bfa' }} />
              </div>
              <p className="text-xs font-medium uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
                Technical DNA
              </p>
            </div>

            <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {skillGroups.map((group) => (
                <div key={group.label}>
                  <p
                    className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.18em]"
                    style={{ color: skillColors[group.color] }}
                  >
                    {group.label}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.skills.map((skill) => (
                      <span
                        key={skill}
                        className="brief-skill-pill rounded-full px-3 py-1 text-[11px] font-medium transition-all"
                        style={{
                          color: 'var(--text-sec)',
                          background: 'rgba(255,255,255,0.72)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}

              <div
                className="self-start rounded-[1.2rem] border p-3.5"
                style={{
                  borderColor: 'var(--accent-border)',
                  background: 'var(--accent-dim)',
                }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
                  Role Focus
                </p>
                <p className="mt-1.5 text-xs leading-5" style={{ color: 'var(--text-sec)' }}>
                  LLM applications &middot; RAG and agents &middot; evaluation &middot; Python backends
                </p>
              </div>
            </div>
          </motion.div>

          {/* Education */}
          <motion.div
            data-reading="Education"
            variants={fadeUp}
            className="rounded-[2rem] border p-5 sm:p-6"
            style={{
              borderColor: 'var(--border)',
              background: 'linear-gradient(180deg, rgba(255,255,255,0.92), rgba(248,248,248,0.96))',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-[0.85rem]"
                style={{ background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.2)' }}
              >
                <GraduationCap size={18} style={{ color: '#fbbf24' }} />
              </div>
              <p className="text-xs font-medium uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
                Education
              </p>
            </div>

            <div className="mt-6 space-y-4">
              {education.map((edu) => (
                <div
                  key={edu.school}
                  className="rounded-[1.4rem] border p-4"
                  style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.62)' }}
                >
                  <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    {edu.degree}
                  </p>
                  <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                    {edu.school}
                  </p>
                  {edu.detail && (
                    <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--accent)' }}>
                      {edu.detail}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--text-faint)' }}>
                    {edu.year}
                  </p>
                </div>
              ))}
            </div>

            {/* Metrics */}
            <div
              className="mt-5 rounded-[1.4rem] border p-4"
              style={{
                borderColor: 'var(--border)',
                background: `
                  radial-gradient(circle at 88% 20%, rgba(0,200,150,0.08), transparent 40%),
                  rgba(255,255,255,0.62)
                `,
              }}
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.18em]" style={{ color: 'var(--text-faint)' }}>
                By the numbers
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
                    6+
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Years experience</p>
                </div>
                <div>
                  <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
                    {portfolioProjects.length}
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Projects</p>
                </div>
                <div>
                  <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
                    3.6
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>GPA (MS)</p>
                </div>
                <div>
                  <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--accent)', fontFamily: 'var(--font-display)' }}>
                    GenAI
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Primary focus</p>
                </div>
              </div>
            </div>

            {/* Resume CTA */}
            <a
              href="/Adi_Vamsi_Sai_Resume_GenAI_Engineer.pdf"
              target="_blank"
              rel="noopener noreferrer"
              download
              className="mt-5 flex items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-medium transition-all hover:opacity-85"
              style={{
                borderColor: 'var(--accent-border)',
                color: 'var(--text)',
                background: 'linear-gradient(180deg, rgba(0,200,150,0.12), rgba(0,200,150,0.06))',
              }}
            >
              Download Resume
              <span style={{ color: 'var(--accent)' }}>↗</span>
            </a>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}
