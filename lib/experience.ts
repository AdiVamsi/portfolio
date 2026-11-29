/* A short sentence about some of the tools used in a role */
export type ToolLine = { label: string; text: string };

export type Role = {
  slug: string;
  title: string;
  company: string;
  period: string;
  current: boolean;
  location: string;
  /* In the first person, the way it reads on the page */
  summary: string;
  result: string;
  highlights: string[];
  /* The few worth naming on the page. The rest are in toolkit, for search and chat. */
  tools: string[];
  toolkit: ToolLine[];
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
      'I built a support assistant for curbside pickup and delivery. It checks live orders, looks up the right policy, and hands off to a person when it should.',
    result:
      'In testing, top-three retrieval accuracy went from 78% to 89%, and slow replies got about a second faster.',
    highlights: [
      'In a pilot of 120 order-status questions, the median lookup went from 3 minutes to 2.',
      'The assistant reads orders through read-only function calls, so it can look things up but not change them. Refund and substitution policies come from a separate retrieval pipeline.',
      'I built a 240-question test set with support reviewers. Filtering by policy version and reranking took top-three retrieval accuracy from 78% to 89% on questions I had held out.',
      'Stale orders, unavailable items, and refunds that need approval go to a person. I tested all 36 of those cases before each release.',
      'I got 95th-percentile response time from 4.2 down to 3.1 seconds in a 25-user load test, by caching policy lookups and running independent API calls at the same time.',
      'I went through unresolved conversations with support leads and turned 28 recurring failures into regression tests for prompts, tools, and policies.',
    ],
    tools: [
      'Python',
      'FastAPI',
      'LangGraph',
      'ChromaDB',
      'PostgreSQL',
      'Redis',
      'Kafka',
      'AWS',
      'Kubernetes',
    ],
    toolkit: [
      {
        label: 'Models',
        text: 'At H-E-B I worked in Python with the OpenAI API, Claude, and Gemini, using prompt engineering, function calling, and structured outputs.',
      },
      {
        label: 'Retrieval',
        text: 'Retrieval at H-E-B was RAG with embeddings, vector search in ChromaDB, metadata filtering, and reranking.',
      },
      {
        label: 'LangChain and LangGraph',
        text: 'I used LangChain and LangGraph at H-E-B.',
      },
      {
        label: 'Keeping it safe',
        text: 'To keep the assistant safe at H-E-B I used guardrails, escalation rules, and human-in-the-loop review.',
      },
      {
        label: 'Testing it',
        text: 'At H-E-B I relied on LLM evaluation, load testing, and regression tests for prompts and tools.',
      },
      {
        label: 'Backend',
        text: 'For the backend at H-E-B I used FastAPI, async Python, REST APIs, SQL, PostgreSQL, Redis, and response caching.',
      },
      {
        label: 'Kafka and Airflow',
        text: 'I used Kafka and Airflow at H-E-B.',
      },
      {
        label: 'AWS and containers',
        text: 'At H-E-B I used AWS (Bedrock, Lambda, ECS, S3), Docker, and Kubernetes.',
      },
      {
        label: 'Releases and monitoring',
        text: 'For releases and production monitoring at H-E-B I used GitHub Actions, CI/CD, and OpenTelemetry.',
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
      'I built and looked after REST endpoints for a distributed backend service, made them faster, and made failures easier to trace.',
    result:
      'In load tests, a busy endpoint went from 480 to 350 ms. Manual release checks went from 90 minutes to 55.',
    highlights: [
      'I built and maintained REST endpoints, and added input validation and contract tests across 8 endpoints that other services depended on.',
      'I cut 95th-percentile latency on a busy endpoint from 480 to 350 ms in load tests, by batching database reads and dropping a redundant service call.',
      'I added correlation IDs and structured logs across 3 services, so whoever was on call could follow a failed request from the API to the service behind it.',
      'I automated 45 API regression checks in Python and put them in CI. Manual release checks went from 90 minutes to 55.',
      'I reproduced intermittent timeouts under load, then added bounded retries and tests for timeouts, duplicate requests, and partial responses.',
    ],
    tools: [
      'Python',
      'Java',
      'C#',
      'Spring Boot',
      'Azure',
      'Cosmos DB',
      'SQL Server',
      'Docker',
      'Kubernetes',
    ],
    toolkit: [
      {
        label: 'Languages',
        text: 'At Microsoft I worked in Python, Java, and C#, and used Spring Boot.',
      },
      {
        label: 'Services',
        text: 'At Microsoft I worked on REST APIs, microservices, and distributed systems.',
      },
      {
        label: 'API testing',
        text: 'At Microsoft I did API testing, contract tests, input validation, and API regression automation.',
      },
      {
        label: 'Reliability',
        text: 'Reliability work at Microsoft was latency profiling, load testing, batching database reads, and handling retries, timeouts, and duplicate requests.',
      },
      {
        label: 'Diagnostics',
        text: 'For on-call diagnostics at Microsoft I used correlation IDs, request tracing, structured logging, and production monitoring.',
      },
      {
        label: 'Databases',
        text: 'For data at Microsoft I used SQL, SQL Server, Azure SQL, PostgreSQL, and Cosmos DB.',
      },
      {
        label: 'Azure and containers',
        text: 'At Microsoft I used Azure (App Service, AKS, Functions), Docker, Kubernetes, CI, and Git.',
      },
    ],
  },
];
