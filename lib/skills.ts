export type SkillGroup = {
  label: string;
  color: 'teal' | 'blue' | 'purple' | 'amber';
  skills: string[];
};

export const skillGroups: SkillGroup[] = [
  {
    label: 'LLM Application Development',
    color: 'teal',
    skills: ['Python', 'OpenAI', 'Claude', 'Gemini', 'Prompt Engineering', 'Structured Outputs', 'Function Calling', 'Guardrails', 'Local Inference with Ollama'],
  },
  {
    label: 'Retrieval & AI Agents',
    color: 'purple',
    skills: ['RAG', 'Embeddings', 'Semantic Search', 'Vector Databases (ChromaDB)', 'LangChain', 'LangGraph', 'Multi-Agent Orchestration', 'Agent Evaluation'],
  },
  {
    label: 'Machine Learning & NLP',
    color: 'amber',
    skills: ['PyTorch', 'pandas', 'NumPy', 'Data Preparation', 'Feature Engineering', 'Transformers', 'Text Classification', 'Information Extraction', 'Summarization'],
  },
  {
    label: 'Backend & Deployment',
    color: 'blue',
    skills: ['FastAPI', 'REST APIs', 'SQL', 'PostgreSQL', 'AWS', 'Docker', 'Kubernetes', 'Git', 'CI/CD', 'API Testing', 'Production Monitoring'],
  },
  {
    label: 'Certifications',
    color: 'teal',
    skills: ['Oracle Certified Professional, Java SE 17 Developer', 'AWS Certified Cloud Practitioner'],
  },
];

/* The same skills as sentences, for search */
export const skillLines = [
  {
    id: 'languages',
    label: 'Languages',
    text: 'I mostly write Python, and I’ve also worked in Java, C#, and SQL.',
  },
  {
    id: 'llm',
    label: 'LLM apps',
    text: 'For LLM apps I use Python with OpenAI, Claude, and Gemini, and Ollama when a model needs to run locally.',
  },
  {
    id: 'retrieval',
    label: 'Retrieval',
    text: 'For retrieval I use RAG, embeddings, semantic search, and vector databases like ChromaDB.',
  },
  {
    id: 'agents',
    label: 'Agents',
    text: 'For agents I use LangChain and LangGraph, with multi-agent orchestration and agent evaluation.',
  },
  {
    id: 'ml',
    label: 'Machine learning',
    text: 'For machine learning I use PyTorch, Transformers, pandas, and NumPy.',
  },
  {
    id: 'nlp',
    label: 'NLP',
    text: 'My NLP skills are text classification, information extraction, and summarization, plus data preparation and feature engineering.',
  },
  {
    id: 'backend',
    label: 'Backend',
    text: 'On the backend I use FastAPI, REST APIs, SQL, and PostgreSQL.',
  },
  {
    id: 'shipping',
    label: 'Shipping',
    text: 'To ship things I use AWS, Docker, Kubernetes, Git, and CI/CD, with API testing and production monitoring.',
  },
];

/* What the page shows. Everything else is in skillGroups, chat, search, and the resume. */
export const coreSkills = [
  { label: 'Languages', items: ['Python', 'Java', 'C#', 'SQL'] },
  { label: 'LLMs', items: ['OpenAI', 'Claude', 'Gemini', 'LangChain', 'LangGraph', 'function calling'] },
  { label: 'Retrieval', items: ['RAG', 'embeddings', 'ChromaDB', 'reranking', 'evaluation'] },
  { label: 'Machine learning', items: ['PyTorch', 'Transformers', 'pandas', 'NumPy'] },
  { label: 'Backend and cloud', items: ['FastAPI', 'PostgreSQL', 'Redis', 'AWS', 'Azure', 'Docker', 'Kubernetes'] },
];

export const workflowStyle = [
  'I like model calls to sit behind clear APIs, with validation, retries, and logs I can read.',
  'I test retrieval and answers against a fixed set of questions, and when something keeps failing I turn it into a regression test.',
  'If a system can’t say “I don’t know,” it isn’t ready. I care about handing off to a person as much as getting the answer right.',
];
