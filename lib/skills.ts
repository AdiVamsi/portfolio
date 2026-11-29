export type SkillGroup = {
  label: string;
  color: 'teal' | 'blue' | 'purple' | 'amber';
  skills: string[];
};

export const skillGroups: SkillGroup[] = [
  {
    label: 'LLM Application Development',
    color: 'teal',
    skills: ['Python', 'OpenAI', 'Claude', 'Gemini', 'Prompt Engineering', 'Structured Outputs', 'Function Calling', 'Guardrails', 'Ollama'],
  },
  {
    label: 'Retrieval & AI Agents',
    color: 'purple',
    skills: ['RAG', 'Embeddings', 'Semantic Search', 'ChromaDB', 'LangChain', 'LangGraph', 'Multi-Agent Orchestration', 'Agent Evaluation'],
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
