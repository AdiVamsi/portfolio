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
    category: 'Support RAG Copilot',
    featured: true,
    role: 'Retrieval, permissions, and evaluation',
    description:
      'A support copilot that answers account-specific questions using help articles, release notes, and customer entitlements, and links each answer to its sources.',
    impact:
      'Enforces tenant-level permissions before retrieval and routes conflicting evidence to a support agent.',
    features: [
      'Answered account-specific questions from help articles, release notes, and customer entitlements',
      'Combined keyword and vector search with reranking and linked each answer to its sources',
      'Enforced tenant-level permissions before retrieval and routed conflicting evidence to a support agent',
      'Evaluated retrieval recall, citation accuracy, and response latency on a reference set of tickets',
    ],
    stack: ['RAG', 'Keyword Search', 'Vector Search', 'Reranking', 'LLM Evaluation'],
    flow: ['Account question', 'Tenant permission check', 'Keyword + vector search', 'Rerank evidence', 'Answer with sources'],
    proofPoints: ['Hybrid search + reranking', 'Tenant-level permissions', 'Source-linked answers'],
  },
  {
    slug: 'incident-triage-assistant',
    name: 'Incident Triage Assistant for On-Call Engineers',
    category: 'Incident Response Agent',
    featured: true,
    role: 'Tool calling and incident evaluation',
    description:
      'A read-only incident assistant that uses tool calling to correlate deployment events with error spikes, logs, and service metrics.',
    impact:
      'Generates a timeline with links to the evidence behind each likely cause, so on-call engineers can check the reasoning.',
    features: [
      'Correlated deployment events with error spikes, logs, and service metrics through read-only tool calling',
      'Generated a timeline with links to the evidence behind each likely cause',
      'Replayed historical incidents and compared ranked hypotheses with postmortem findings',
      'Tested whether it flagged missing telemetry and competing explanations',
    ],
    stack: ['Tool Calling', 'Logs', 'Service Metrics', 'Incident Replay', 'LLM Evaluation'],
    flow: ['Deploys, logs, and metrics', 'Read-only tool calls', 'Correlate with error spikes', 'Rank likely causes', 'Timeline with evidence'],
    proofPoints: ['Read-only tool calling', 'Evidence-linked timeline', 'Historical incident replay'],
  },
  {
    slug: 'product-analytics-assistant',
    name: 'Product Analytics Assistant for Product Managers',
    category: 'Text-to-SQL Assistant',
    featured: true,
    role: 'Text-to-SQL grounding and validation',
    description:
      'A text-to-SQL assistant for activation and retention analysis, grounded in a PostgreSQL schema and approved metric definitions.',
    impact:
      'Displays the cohort, date range, and SQL behind each answer, so product managers can see how every number was produced.',
    features: [
      'Grounded queries in a PostgreSQL schema and approved metric definitions',
      'Displayed the cohort, date range, and SQL behind each answer',
      'Validated generated SQL before execution and restricted access to read-only analytics views',
      'Compared results with analyst-written queries to catch incorrect joins and cohort filters',
    ],
    stack: ['Text-to-SQL', 'PostgreSQL', 'SQL Validation', 'Read-Only Views', 'LLM Evaluation'],
    flow: ['Product question', 'Schema + metric definitions', 'Generate SQL', 'Validate before running', 'Answer with SQL shown'],
    proofPoints: ['Validated SQL', 'Approved metric definitions', 'Read-only analytics views'],
  },
  {
    slug: 'indian-sme-engine',
    name: 'Indian SME Engine',
    year: '2025',
    category: 'AI CRM Product',
    status: 'active',
    role: 'Backend engineering + LLM workflow design',
    description:
      'An LLM-powered multi-tenant CRM for Indian SMBs — coaching centers, gyms, salons, clinics, restaurants, and retail — that captures leads from web forms and WhatsApp, runs them through a vertical-specific AI agent engine for classification and scoring, and surfaces prioritized follow-ups through a real-time operator dashboard.',
    impact:
      'Designed around practical business workflows: lead intake, qualification, prioritization, follow-up automation, and operator handoff.',
    features: [
      'Engineered JWT auth, tenant data isolation, WebSocket updates, lead APIs, AI scoring logic, and an admin action queue',
      'Captured leads from web forms and WhatsApp into a shared operator workflow',
      'Built a vertical-specific LLM intent classifier returning strict JSON (tags, category, confidence, suggested next action) with per-business AgentConfig presets',
      'Built real-time dashboard updates so operators can see prioritized follow-ups without refreshing',
      'Modeled a NEW -> CONTACTED -> QUALIFIED -> WON/LOST lead workflow with rate-limited, honeypot-protected public capture endpoints and a per-lead activity timeline',
    ],
    stack: ['Node.js', 'Express', 'PostgreSQL', 'Prisma', 'WebSockets', 'JWT', 'LLM APIs'],
    github: 'https://github.com/AdiVamsi/indian-sme-engine',
    proofPoints: ['Multi-tenant CRM', 'AI lead scoring', 'Real-time operator dashboard', '100+ backend/API tests'],
  },
  {
    slug: 'agent-hub',
    name: 'Agent Hub',
    year: '2025',
    category: 'Agentic Workflow Platform',
    status: 'active',
    role: 'Meta-agent workflow design',
    description:
      'A self-improving collection of 15 AI agents built on Karpathy\'s AutoResearch pattern — each agent optimizes one real engineering metric (LLM routing cost, code performance, dependency security, AI output drift, CI build time, and more) overnight through program.md task contracts and git commit/reset loops, at roughly 12 experiments per hour.',
    impact:
      'Built to explore repeatable agentic orchestration patterns where agents can generate artifacts, score outputs, keep clean history, and iterate through overnight optimization loops.',
    features: [
      'Designed a meta-agent workflow for overnight optimization loops with clean git history',
      'Used program.md as a task contract so agents can improve against explicit goals',
      'Shipped a 15-agent catalog (llm-cost-pilot, code-autoresearch, dep-sentinel, ai-drift-monitor, ci-speedup, docker-slim, sql-optimizer, and more), each targeting one measurable metric',
      'Supported git commit/reset loops so experiments can be accepted or rolled back cleanly',
      'Made the workflow compatible with Claude, Codex, OpenAI, Gemini, and other LLM providers',
    ],
    stack: ['Python', 'Claude', 'Codex', 'AutoResearch', 'Agentic Orchestration'],
    github: 'https://github.com/AdiVamsi/agent-hub',
    proofPoints: ['Meta-agent loop', 'Clean git history', 'Provider-compatible design'],
  },
  {
    slug: 'insurance-claim-rag',
    name: 'Insurance Claims RAG',
    year: '2026',
    category: 'Grounded RAG System',
    status: 'complete',
    role: 'RAG system design + backend engineering',
    description:
      'A grounded retrieval service for insurance claim adjudication that answers policy questions with a verbatim cited clause and a structured JSON audit trail, refusing instead of guessing when the corpus does not support an answer.',
    impact:
      'Runs every query through a LangGraph pipeline with three independent refusal gates (classifier confidence, retrieval similarity, citation verification) and ships with a 21-question gold eval that fails the build on regressions in hit-rate or refusal precision.',
    features: [
      'Built a 5-stage LangGraph pipeline (classify -> retrieve -> ground -> verify -> format) where any stage can refuse, recording which gate tripped',
      'Returned structured JSON (decision, cited clause with page/section, confidence band, audit trail) instead of free-form chat answers',
      'Ingested PDFs with heading-aware chunking, MiniLM embeddings, and ChromaDB storage filtered by policy type',
      'Wrote a reproducible eval harness (21 gold Q&A pairs) enforcing hit@3 and refusal-precision floors',
      'Exposed a FastAPI service (/ask, /classify, /health) with env-configurable similarity thresholds',
    ],
    stack: ['Python', 'FastAPI', 'LangGraph', 'ChromaDB', 'sentence-transformers', 'Pydantic'],
    github: 'https://github.com/AdiVamsi/insurance-claim-rag',
    proofPoints: ['Cited, refusal-aware RAG', 'Structured JSON audit trail', '95% refusal precision on eval set'],
  },
];
