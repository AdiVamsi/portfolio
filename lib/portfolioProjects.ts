export type PortfolioProject = {
  slug: string;
  name: string;
  year?: string;
  category: string;
  status?: 'live' | 'active' | 'complete';
  featured?: boolean;
  role: string;
  description: string;
  impact: string;
  features: string[];
  /* Which features the page lists. The flow already shows the rest. */
  shown?: number[];
  stack: string[];
  github?: string;
  proofPoints?: string[];
  /* Five short steps, rendered as a pipeline on highlighted projects */
  flow?: string[];
};

export const portfolioProjects: PortfolioProject[] = [
  {
    slug: 'customer-support-copilot',
    name: 'Customer Support Copilot for SaaS Teams',
    category: 'Support',
    featured: true,
    role: 'Retrieval, permissions, and evaluation',
    description:
      'Answers a customer’s account questions from help articles, release notes, and their plan, and links every answer to its sources.',
    impact: 'It checks permissions before it searches, and asks a person when sources disagree.',
    features: [
      'It searches by keyword and by meaning, then reranks the results before answering.',
      'It checks what a customer is allowed to see before it searches anything.',
      'If two sources disagree, the question goes to a support agent.',
      'I measured retrieval recall, citation accuracy, and response time on a reference set of tickets.',
    ],
    shown: [2, 3],
    stack: ['RAG', 'Keyword Search', 'Vector Search', 'Reranking', 'LLM Evaluation'],
    flow: ['Account question', 'Permission check', 'Keyword and vector search', 'Rerank', 'Answer with sources'],
    proofPoints: ['Links to sources', 'Checks permissions first', 'Asks a person when unsure'],
  },
  {
    slug: 'incident-triage-assistant',
    name: 'Incident Triage Assistant for On-Call Engineers',
    category: 'On-call',
    featured: true,
    role: 'Tool calling and incident evaluation',
    description:
      'Lines up deployments with error spikes, logs, and metrics, then builds a timeline of likely causes with the evidence for each.',
    impact: 'Each likely cause comes with the evidence, so an engineer can check it.',
    features: [
      'Each likely cause links to the evidence behind it.',
      'I replayed past incidents and compared its ranked guesses with what the postmortems found.',
      'I tested whether it speaks up when telemetry is missing or when more than one explanation fits.',
    ],
    shown: [1, 2],
    stack: ['Tool Calling', 'Logs', 'Service Metrics', 'Incident Replay', 'LLM Evaluation'],
    flow: ['Deploys, logs, metrics', 'Read-only tool calls', 'Match to error spikes', 'Rank likely causes', 'Timeline with evidence'],
    proofPoints: ['Read-only', 'Evidence for every cause', 'Replayed past incidents'],
  },
  {
    slug: 'product-analytics-assistant',
    name: 'Product Analytics Assistant for Product Managers',
    category: 'Analytics',
    featured: true,
    role: 'Text-to-SQL grounding and validation',
    description:
      'Lets product managers ask about activation and retention in plain English. It writes the SQL, checks it, and shows its work.',
    impact: 'The query is right there, so anyone can check the number.',
    features: [
      'It works from the PostgreSQL schema and metric definitions that were already approved.',
      'Every query is validated before it runs, and it can only read analytics views.',
      'Each answer shows the cohort, the date range, and the SQL behind it.',
      'I compared its results with queries written by analysts, to catch bad joins and cohort filters.',
    ],
    shown: [1, 3],
    stack: ['Text-to-SQL', 'PostgreSQL', 'SQL Validation', 'Read-Only Views', 'LLM Evaluation'],
    flow: ['Question', 'Schema and metric definitions', 'Write the SQL', 'Validate it', 'Answer, with the SQL'],
    proofPoints: ['Shows its SQL', 'Validated queries', 'Read-only'],
  },
  {
    slug: 'indian-sme-engine',
    name: 'Indian SME Engine',
    year: '2025',
    category: 'CRM',
    status: 'active',
    role: 'Backend and LLM workflow',
    description:
      'A CRM for small businesses in India. It scores leads from web forms and WhatsApp with an LLM, so owners know who to call next.',
    impact: 'Owners see who to call next.',
    features: [
      'Each business’s data stays separate, with JWT login.',
      'An LLM sorts every message into strict JSON: tags, category, confidence, and a suggested next step.',
      'The dashboard updates live, so owners see who to call without refreshing.',
      'Leads move from new to contacted, qualified, and won or lost. Public forms are rate-limited and have a honeypot for bots.',
    ],
    stack: ['Node.js', 'Express', 'PostgreSQL', 'Prisma', 'WebSockets', 'JWT', 'LLM APIs'],
    github: 'https://github.com/AdiVamsi/indian-sme-engine',
    proofPoints: ['Multi-tenant CRM', 'LLM lead scoring', 'Live dashboard'],
  },
  {
    slug: 'agent-hub',
    name: 'Agent Hub',
    year: '2025',
    category: 'Agents',
    status: 'active',
    role: 'Agent workflow design',
    description:
      'Fifteen small agents that run overnight, each trying to improve one number, like LLM cost or CI build time. Only changes that help are kept.',
    impact: 'Agents can try things, and anything that doesn’t help gets rolled back.',
    features: [
      'It follows Karpathy’s AutoResearch pattern: each agent gets its goal from a plain program.md file.',
      'Every experiment is a git commit, so a bad one can be rolled back cleanly.',
      'It works with Claude, Codex, OpenAI, Gemini, and other providers.',
    ],
    stack: ['Python', 'Claude', 'Codex', 'AutoResearch', 'agent orchestration'],
    github: 'https://github.com/AdiVamsi/agent-hub',
    proofPoints: ['15 agents', 'Clean git history', 'Works across providers'],
  },
  {
    slug: 'insurance-claim-rag',
    name: 'Insurance Claims RAG',
    year: '2026',
    category: 'Retrieval',
    status: 'complete',
    role: 'RAG system and backend',
    description:
      'Answers insurance policy questions with the exact clause it relied on, and refuses when the policy doesn’t support an answer.',
    impact: 'An adjuster can see which clause an answer came from, or that there isn’t one.',
    features: [
      'It’s a five-step LangGraph pipeline where any step can stop the answer and record why.',
      'It returns JSON with the decision, the cited clause, a confidence band, and an audit trail.',
      'PDFs are split by heading and stored in ChromaDB with MiniLM embeddings, filtered by policy type.',
      'It ships with 21 test questions that fail the build if quality drops.',
    ],
    stack: ['Python', 'FastAPI', 'LangGraph', 'ChromaDB', 'sentence-transformers', 'Pydantic'],
    github: 'https://github.com/AdiVamsi/insurance-claim-rag',
    proofPoints: ['Cites the clause', 'Refuses when unsupported', '21-question eval'],
  },
];
