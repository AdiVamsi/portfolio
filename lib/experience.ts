export type Toolkit = { label: string; items: string[] };

export type Role = {
  slug: string;
  title: string;
  company: string;
  period: string;
  current: boolean;
  location: string;
  summary: string;
  highlights: string[];
  impact: string;
  toolkit: Toolkit[];
};

export const roles: Role[] = [
  {
    slug: 'heb',
    title: 'GenAI Developer',
    company: 'H-E-B',
    period: 'Jan 2023 – Nov 2026',
    current: false,
    location: 'San Antonio, TX',
    summary:
      'Built a Python and FastAPI assistant for curbside pickup and delivery support, combining live order data, policy retrieval, and human escalation.',
    highlights: [
      'Built a Python and FastAPI assistant for curbside pickup and delivery support; in a pilot covering 120 order-status inquiries, median lookup time fell from 3 minutes to 2 minutes per inquiry',
      'Connected the assistant to order and fulfillment APIs through read-only function calls, using live records for pickup status and a separate retrieval pipeline for substitution and refund policies',
      'Built a 240-question evaluation set with support reviewers; adding policy-version filters and reranking improved top-three retrieval accuracy from 78% to 89% on held-out questions',
      'Added escalation rules for stale orders, unavailable items, and refund requests that required approval, and tested all 36 escalation cases before each release',
      'Reduced 95th-percentile response time from 4.2 to 3.1 seconds in a 25-user load test by caching policy lookups and running independent API calls concurrently',
      'Reviewed unresolved conversations with support leads and converted 28 recurring failure cases into regression tests for prompt, tool, and policy updates',
    ],
    impact:
      'The assistant paired live API data with retrieval and clear escalation rules, and every change was measured against an evaluation set and regression tests.',
    toolkit: [
      {
        label: 'LLM and retrieval',
        items: [
          'Python',
          'RAG',
          'Embeddings',
          'Vector Search',
          'ChromaDB',
          'Metadata Filtering',
          'Reranking',
          'LangChain',
          'LangGraph',
          'OpenAI API',
          'Claude',
          'Gemini',
          'Prompt Engineering',
          'Function Calling',
          'Structured Outputs',
        ],
      },
      {
        label: 'Safety and evaluation',
        items: [
          'LLM Evaluation',
          'Guardrails',
          'Escalation Rules',
          'Human-in-the-Loop Review',
          'Prompt and Tool Regression Testing',
          'Load Testing',
        ],
      },
      {
        label: 'Backend and platform',
        items: [
          'FastAPI',
          'REST API Integration',
          'Async Python',
          'Response Caching',
          'Redis',
          'PostgreSQL',
          'SQL',
          'Kafka',
          'Airflow',
          'AWS (Bedrock, Lambda, ECS, S3)',
          'Docker',
          'Kubernetes',
          'GitHub Actions',
          'CI/CD',
          'OpenTelemetry',
          'Production Monitoring',
        ],
      },
    ],
  },
  {
    slug: 'microsoft',
    title: 'Software Engineer',
    company: 'Microsoft',
    period: 'Dec 2020 – Dec 2022',
    current: false,
    location: 'Hyderabad, India',
    summary:
      'Developed and maintained REST endpoints for a distributed backend service, with a focus on latency, traceability, and test automation.',
    highlights: [
      'Developed and maintained REST endpoints for a distributed backend service, adding input validation and contract tests across 8 endpoints used by downstream services',
      'Cut 95th-percentile latency on a frequently used endpoint from 480 ms to 350 ms in load tests by batching database reads and removing a redundant service call',
      'Added correlation IDs and structured logs across 3 services so on-call engineers could trace a failed request from the API entry point to the downstream dependency',
      'Automated 45 API regression checks in Python and integrated them into CI, reducing manual release verification from 90 to 55 minutes per release',
      'Reproduced intermittent timeout failures under load, added bounded retries for transient errors, and added regression coverage for timeouts, duplicate requests, and partial responses',
    ],
    impact:
      'Built a strong foundation in distributed backend services: API contracts, performance, observability, and failure handling.',
    toolkit: [
      {
        label: 'APIs and services',
        items: [
          'Python',
          'Java',
          'C#',
          'Spring Boot',
          'REST APIs',
          'Microservices',
          'Distributed Systems',
          'API Contract Testing',
          'Input Validation',
          'API Testing',
          'API Regression Automation',
        ],
      },
      {
        label: 'Reliability and diagnostics',
        items: [
          'Latency Profiling',
          'Database Read Batching',
          'Retry and Timeout Handling',
          'Duplicate-Request Handling',
          'Correlation IDs and Request Tracing',
          'Structured Logging',
          'On-Call Diagnostics',
          'Production Monitoring',
          'Load Testing',
        ],
      },
      {
        label: 'Data and platform',
        items: [
          'SQL',
          'PostgreSQL',
          'Azure (App Service, AKS, Functions)',
          'Cosmos DB',
          'Azure SQL',
          'SQL Server',
          'Docker',
          'Kubernetes',
          'CI',
          'Git',
        ],
      },
    ],
  },
];

export const throughline =
  'Across both roles, the common thread is dependable systems: clear API contracts, measured latency, regression coverage, and AI features that know when to hand off to a person.';
