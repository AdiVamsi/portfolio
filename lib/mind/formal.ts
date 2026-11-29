/*
 * Resume wording for each fact. Searched alongside the plainer sentences on the page, never shown.
 */
export const formal: Record<string, string> = {
  'role-heb-summary':
    'Built a Python and FastAPI assistant for curbside pickup and delivery support, combining live order data, policy retrieval, and human escalation.',
  'role-heb-0':
    'Built a Python and FastAPI assistant for curbside pickup and delivery support; in a pilot covering 120 order-status inquiries, median lookup time fell from 3 minutes to 2 minutes per inquiry',
  'role-heb-1':
    'Connected the assistant to order and fulfillment APIs through read-only function calls, using live records for pickup status and a separate retrieval pipeline for substitution and refund policies',
  'role-heb-2':
    'Built a 240-question evaluation set with support reviewers; adding policy-version filters and reranking improved top-three retrieval accuracy from 78% to 89% on held-out questions',
  'role-heb-3':
    'Added escalation rules for stale orders, unavailable items, and refund requests that required approval, and tested all 36 escalation cases before each release',
  'role-heb-4':
    'Reduced 95th-percentile response time from 4.2 to 3.1 seconds in a 25-user load test by caching policy lookups and running independent API calls concurrently',
  'role-heb-5':
    'Reviewed unresolved conversations with support leads and converted 28 recurring failure cases into regression tests for prompt, tool, and policy updates',
  'role-microsoft-summary':
    'Developed and maintained REST endpoints for a distributed backend service, with a focus on latency, traceability, and test automation.',
  'role-microsoft-0':
    'Developed and maintained REST endpoints for a distributed backend service, adding input validation and contract tests across 8 endpoints used by downstream services',
  'role-microsoft-1':
    'Cut 95th-percentile latency on a frequently used endpoint from 480 ms to 350 ms in load tests by batching database reads and removing a redundant service call',
  'role-microsoft-2':
    'Added correlation IDs and structured logs across 3 services so on-call engineers could trace a failed request from the API entry point to the downstream dependency',
  'role-microsoft-3':
    'Automated 45 API regression checks in Python and integrated them into CI, reducing manual release verification from 90 to 55 minutes per release',
  'role-microsoft-4':
    'Reproduced intermittent timeout failures under load, added bounded retries for transient errors, and added regression coverage for timeouts, duplicate requests, and partial responses',
  'customer-support-copilot-about':
    'A support copilot that answers account-specific questions using help articles, release notes, and customer entitlements, and links each answer to its sources. Answered account-specific questions from help articles, release notes, and customer entitlements',
  'customer-support-copilot-0':
    'Combined keyword and vector search with reranking and linked each answer to its sources',
  'customer-support-copilot-1':
    'Enforced tenant-level permissions before retrieval and routed conflicting evidence to a support agent',
  'customer-support-copilot-2':
    'Enforced tenant-level permissions before retrieval and routed conflicting evidence to a support agent',
  'customer-support-copilot-3':
    'Evaluated retrieval recall, citation accuracy, and response latency on a reference set of tickets',
  'incident-triage-assistant-about':
    'A read-only incident assistant that uses tool calling to correlate deployment events with error spikes, logs, and service metrics. Correlated deployment events with error spikes, logs, and service metrics through read-only tool calling',
  'incident-triage-assistant-0':
    'Generated a timeline with links to the evidence behind each likely cause',
  'incident-triage-assistant-1':
    'Replayed historical incidents and compared ranked hypotheses with postmortem findings',
  'incident-triage-assistant-2':
    'Tested whether it flagged missing telemetry and competing explanations',
  'product-analytics-assistant-about':
    'A text-to-SQL assistant for activation and retention analysis, grounded in a PostgreSQL schema and approved metric definitions.',
  'product-analytics-assistant-0':
    'Grounded queries in a PostgreSQL schema and approved metric definitions',
  'product-analytics-assistant-2':
    'Displayed the cohort, date range, and SQL behind each answer',
  'product-analytics-assistant-1':
    'Validated generated SQL before execution and restricted access to read-only analytics views',
  'product-analytics-assistant-3':
    'Compared results with analyst-written queries to catch incorrect joins and cohort filters',
  'indian-sme-engine-about':
    'An LLM-powered multi-tenant CRM for Indian SMBs that captures leads from web forms and WhatsApp, runs them through an AI agent engine for classification and scoring, and surfaces prioritized follow-ups through a real-time operator dashboard.',
  'indian-sme-engine-0':
    'Engineered JWT auth, tenant data isolation, WebSocket updates, lead APIs, AI scoring logic, and an admin action queue',
  'indian-sme-engine-1':
    'Built a vertical-specific LLM intent classifier returning strict JSON (tags, category, confidence, suggested next action) with per-business AgentConfig presets',
  'indian-sme-engine-2':
    'Built real-time dashboard updates so operators can see prioritized follow-ups without refreshing',
  'indian-sme-engine-3':
    'Modeled a NEW -> CONTACTED -> QUALIFIED -> WON/LOST lead workflow with rate-limited, honeypot-protected public capture endpoints and a per-lead activity timeline',
  'agent-hub-about':
    'A self-improving collection of 15 AI agents built on Karpathy’s AutoResearch pattern. Each agent optimizes one engineering metric overnight through program.md task contracts and git commit/reset loops.',
  'agent-hub-0':
    'Used program.md as a task contract so agents can improve against explicit goals',
  'agent-hub-1':
    'Supported git commit/reset loops so experiments can be accepted or rolled back cleanly',
  'agent-hub-2':
    'Made the workflow compatible with Claude, Codex, OpenAI, Gemini, and other LLM providers',
  'insurance-claim-rag-about':
    'A grounded retrieval service for insurance claim adjudication that answers policy questions with a verbatim cited clause and a structured JSON audit trail, refusing instead of guessing when the corpus does not support an answer.',
  'insurance-claim-rag-0':
    'Built a 5-stage LangGraph pipeline (classify -> retrieve -> ground -> verify -> format) where any stage can refuse, recording which gate tripped',
  'insurance-claim-rag-1':
    'Returned structured JSON (decision, cited clause with page/section, confidence band, audit trail) instead of free-form chat answers',
  'insurance-claim-rag-2':
    'Ingested PDFs with heading-aware chunking, MiniLM embeddings, and ChromaDB storage filtered by policy type',
  'insurance-claim-rag-3':
    'Wrote a reproducible eval harness (21 gold Q&A pairs) enforcing hit@3 and refusal-precision floors',
  'insurance-claim-rag-stack':
    'Exposed a FastAPI service (/ask, /classify, /health) with env-configurable similarity thresholds',
  'approach-0':
    'I prefer systems where model calls sit behind clear APIs, validation, retries, and observable workflows.',
  'approach-1':
    'I measure retrieval and answers against evaluation sets, then turn recurring failures into regression tests.',
  'approach-2':
    'I care about escalation and human review as much as output quality.',
};
