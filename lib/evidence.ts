/*
 * Every searchable fact on the site, built from the same data the pages and chat use.
 * Relative imports with extensions so Node can run this directly in scripts/eval-search.ts.
 */
import { contact } from './contact.ts';
import { degrees } from './education.ts';
import { roles } from './experience.ts';
import { portfolioProjects } from './portfolioProjects.ts';
import { formal } from './mind/formal.ts';
import { skillGroups, skillLines, workflowStyle } from './skills.ts';

export type FactKind =
  | 'role'
  | 'project'
  | 'skill'
  | 'certification'
  | 'education'
  | 'contact'
  | 'approach';

export type Fact = {
  id: string;
  kind: FactKind;
  /* Short name shown when pointing at the fact in the field */
  label: string;
  /* The sentence shown as an answer */
  text: string;
  /* Where the fact comes from, shown under the answer */
  source: string;
  /* Where to read it in context */
  href: string;
  /* Extra words people use for the same thing. Searched, never shown. */
  also?: string;
  /* Searched instead of the text, when the wording would match everything */
  match?: string;
  /* Mostly names of tools. Matches named items only, never by resemblance. */
  list?: boolean;
  /* Highlighted project this fact belongs to, if any */
  project?: string;
};

const labels: Record<string, string> = {
  'role-heb-summary': 'Pickup and delivery assistant',
  'role-heb-0': '3 min to 2 min lookups',
  'role-heb-1': 'Read-only order APIs',
  'role-heb-2': '240-question eval set',
  'role-heb-3': 'Escalation rules',
  'role-heb-4': 'p95 4.2 s to 3.1 s',
  'role-heb-5': 'Failures into tests',
  'role-microsoft-summary': 'Distributed backend',
  'role-microsoft-0': 'Contract tests',
  'role-microsoft-1': 'p95 480 ms to 350 ms',
  'role-microsoft-2': 'Correlation IDs',
  'role-microsoft-3': '45 regression checks',
  'role-microsoft-4': 'Bounded retries',
  'customer-support-copilot-about': 'Customer Support Copilot',
  'customer-support-copilot-0': 'Hybrid search',
  'customer-support-copilot-1': 'Permissions first',
  'customer-support-copilot-2': 'When sources disagree',
  'customer-support-copilot-3': 'Citation accuracy',
  'incident-triage-assistant-about': 'Incident Triage Assistant',
  'incident-triage-assistant-0': 'Evidence for each cause',
  'incident-triage-assistant-1': 'Incident replay',
  'incident-triage-assistant-2': 'Missing telemetry',
  'product-analytics-assistant-about': 'Product Analytics Assistant',
  'product-analytics-assistant-0': 'Approved metrics',
  'product-analytics-assistant-1': 'Query validation',
  'product-analytics-assistant-2': 'Shows its SQL',
  'product-analytics-assistant-3': 'Analyst comparison',
  'indian-sme-engine-about': 'Indian SME Engine',
  'indian-sme-engine-0': 'Separate data',
  'indian-sme-engine-1': 'Message sorting',
  'indian-sme-engine-2': 'Live dashboard',
  'indian-sme-engine-3': 'Lead stages',
  'agent-hub-about': 'Agent Hub',
  'agent-hub-0': 'program.md goals',
  'agent-hub-1': 'Rollbacks',
  'agent-hub-2': 'Works across providers',
  'insurance-claim-rag-about': 'Insurance Claims RAG',
  'insurance-claim-rag-0': 'LangGraph pipeline',
  'insurance-claim-rag-1': 'Cited JSON answers',
  'insurance-claim-rag-2': 'Splitting PDFs',
  'insurance-claim-rag-3': 'Test questions',
};

/* Company context that the bullets themselves do not spell out */
const roleContext: Record<string, string> = {
  heb: 'retail grocery supermarket',
  microsoft: 'big tech',
};

const firstWords = (text: string) => text.split(' ').slice(0, 3).join(' ');
const listOf = (items: string[]) => `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`;
const labelFor = (id: string, text: string) => labels[id] ?? firstWords(text);

export const projectAnchor = (slug: string) => `project-${slug}`;
export const factAnchor = (id: string) => `fact-${id}`;
export const flowAnchor = (slug: string) => `flow-${slug}`;
export const roleAnchor = (slug: string) => `role-${slug}`;

const roleFacts: Fact[] = roles.flatMap((role) => {
  const source = `${role.company} · ${role.title}`;
  const href = `#${roleAnchor(role.slug)}`;
  const context = roleContext[role.slug] ?? '';
  const summaryId = `role-${role.slug}-summary`;

  return [
    {
      id: summaryId,
      kind: 'role' as const,
      label: labelFor(summaryId, role.summary),
      text: role.summary,
      source,
      href,
      also: `${role.company} ${role.title} ${context} company companies employer job career work history background role ${role.location}`,
    },
    ...role.highlights.map((text, index) => {
      const id = `role-${role.slug}-${index}`;
      return {
        id,
        kind: 'role' as const,
        label: labelFor(id, text),
        text,
        source,
        href,
        also: context,
      };
    }),
    ...role.toolkit.map(({ label, text }, index) => ({
      id: `role-${role.slug}-toolkit-${index}`,
      kind: 'role' as const,
      label,
      text,
      source,
      href,
      list: true,
    })),
  ];
});

const projectFacts: Fact[] = portfolioProjects.flatMap((project) => {
  const about = `${project.slug}-about`;
  const anchor = `#${projectAnchor(project.slug)}`;
  const highlighted = project.featured ? project.slug : undefined;
  const isListed = (index: number) => project.shown?.includes(index) ?? true;

  return [
    {
      id: about,
      kind: 'project' as const,
      label: labelFor(about, project.name),
      text: project.description,
      source: project.name,
      href: anchor,
      also: `${project.name} ${project.category}`,
      project: highlighted,
    },
    ...project.features.map((text, index) => {
      const id = `${project.slug}-${index}`;
      return {
        id,
        kind: 'project' as const,
        label: labelFor(id, text),
        text,
        source: project.name,
        href: `#${isListed(index) ? factAnchor(id) : flowAnchor(project.slug)}`,
        project: highlighted,
      };
    }),
    /* The highlighted projects' flow already says how they are built */
    ...(project.featured
      ? []
      : [
          {
            id: `${project.slug}-stack`,
            kind: 'project' as const,
            label: `${project.name} stack`,
            text: `I built ${project.name} with ${listOf(project.stack)}.`,
            source: project.name,
            href: anchor,
            list: true,
          },
        ]),
  ];
});

const skillFacts: Fact[] = skillLines.map(({ id, label, text }) => ({
  id: `skill-${id}`,
  kind: 'skill',
  label,
  text,
  source: 'Skills',
  href: '#brief',
  also: 'skill skills technology technologies tech stack',
  list: true,
}));

const certificationFacts: Fact[] = (
  skillGroups.find((group) => group.label === 'Certifications')?.skills ?? []
).map((name, index) => ({
  id: `certification-${index}`,
  kind: 'certification',
  label: name.split(',').pop()?.trim() ?? name,
  text: `I’m an ${name}.`,
  source: 'Certifications',
  href: '#brief',
  also: 'certification certificate credential',
}));

const educationFacts: Fact[] = degrees.map((degree, index) => ({
  id: `education-${index}`,
  kind: 'education',
  label: `${degree.degree.split(',')[0]}, ${degree.school.split(' ')[0]}`,
  text: `I did my ${degree.degree.replace(', ', ' in ')} at ${degree.school}, ${degree.period}.`,
  source: 'Education',
  href: '#brief',
  also: `education degree university college school study graduate ${
    degree.degree.startsWith('M') ? 'masters' : 'bachelors undergraduate'
  }`,
}));

const contactFacts: Fact[] = [
  {
    id: 'contact-reach',
    kind: 'contact',
    label: 'Email and LinkedIn',
    text: `Email me at ${contact.email} or message me on LinkedIn. My phone number is on my resume.`,
    source: 'Contact',
    href: `mailto:${contact.email}`,
    also: 'contact reach hire call talk message cv',
  },
  {
    id: 'contact-location',
    kind: 'contact',
    label: contact.location,
    text: contact.availability,
    source: 'Contact',
    href: '#contact',
    also: 'location based live city where relocation relocate move availability available immediately start join notice',
  },
  {
    id: 'contact-code',
    kind: 'contact',
    label: 'GitHub',
    text: `My code is on GitHub at ${contact.github.replace('https://', '')}.`,
    source: 'Contact',
    href: contact.github,
    also: 'repository repositories open source',
  },
  {
    id: 'contact-roles',
    kind: 'contact',
    label: 'Open to roles',
    text: contact.openTo,
    match: 'open roles role looking position job title opportunity hiring',
    source: 'Contact',
    href: '#contact',
  },
];

const summaryFacts: Fact[] = [
  {
    id: 'summary',
    kind: 'approach',
    label: 'Six years',
    text: contact.summary,
    source: 'Summary',
    href: '#brief',
    also: 'seniority background',
  },
];

const siteFacts: Fact[] = [
  {
    id: 'site-search',
    kind: 'project',
    label: 'This page’s search',
    text: 'The search on this page runs in your browser, with no server: keyword matching, an embedding model under 600 KB, and a step that decides when not to answer. It’s retested on every update.',
    source: 'This site',
    href: 'https://github.com/AdiVamsi/portfolio',
    also: 'website portfolio offline wifi client side',
  },
];

const approachLabels = ['Clear APIs', 'Failures into tests', 'Saying I don’t know'];

const approachFacts: Fact[] = workflowStyle.map((text, index) => ({
  id: `approach-${index}`,
  kind: 'approach',
  label: approachLabels[index] ?? firstWords(text),
  text,
  source: 'How I work',
  href: '#about',
}));

const aboutFacts: Fact[] = [
  { id: 'about-why', label: 'Why AI', text: contact.about.why, also: 'motivation' },
  { id: 'about-team', label: 'Questions early', text: contact.about.team, also: 'culture' },
  { id: 'about-outside', label: 'Outside work', text: contact.about.outside, also: 'hobby hobbies' },
].map((fact) => ({
  ...fact,
  kind: 'approach' as const,
  source: 'About me',
  href: `#${factAnchor(fact.id)}`,
}));

const spoken: Fact[] = [
  ...summaryFacts,
  ...roleFacts,
  ...projectFacts,
  ...skillFacts,
  ...certificationFacts,
  ...educationFacts,
  ...contactFacts,
  ...approachFacts,
  ...aboutFacts,
  ...siteFacts,
];

/* The page speaks plainly; the resume wording stays searchable behind it */
export const facts: Fact[] = spoken.map((fact) =>
  formal[fact.id] ? { ...fact, also: `${fact.also ?? ''} ${formal[fact.id]}`.trim() } : fact,
);

/* The part of the site a fact belongs to, in the order they run round the dial */
export function groupOf(fact: Fact): string {
  if (fact.kind === 'role') return fact.source.split(' · ')[0];
  if (fact.kind === 'project') return projectTitle(fact.source);
  if (fact.kind === 'skill') return 'Skills';
  if (fact.kind === 'education' || fact.kind === 'certification') return 'Education';
  if (fact.kind === 'contact') return 'Contact';
  return 'How I work';
}

export const projectTitle = (name: string) => name.split(' for ')[0];

export const groupOrder = [
  ...roles.map((role) => role.company),
  ...portfolioProjects.map((project) => projectTitle(project.name)),
  'Skills',
  'Education',
  'How I work',
  'This site',
  'Contact',
];

/* Shown when a question is too general to match anything specific */
export const overviewIds = portfolioProjects
  .filter((project) => project.featured)
  .map((project) => `${project.slug}-about`);

export const profileIds = ['summary', ...roles.map((role) => `role-${role.slug}-summary`)];

export const displayWords = (text: string) => text.split(/\s+/).filter(Boolean);
