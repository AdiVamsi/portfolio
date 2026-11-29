import { tool } from 'ai';
import { z } from 'zod';

export const getPresentation = tool({
  description: 'Show a polished introduction and positioning summary for Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return {
      name: 'Adi Vamsi Sai Maddirala',
      headline:
        'Generative AI Engineer | RAG, AI Agents & LLM Evaluation | Python, FastAPI, AWS',
      latestRole: 'GenAI Developer',
      company: 'H-E-B',
      location: 'San Antonio, TX',
      summary:
        'I’m a generative AI engineer with 6+ years of software engineering experience across retail technology and distributed backend services. I build Python applications that combine retrieval-augmented generation, live API data, and human review to resolve customer support questions.',
      tagline: 'Retrieval, live data, and human review working together.',
      openTo:
        'AI Engineer, Applied AI Engineer, GenAI Engineer, LLM Application Engineer, Backend Engineer, and Software Engineer roles. Open to relocate anywhere.',
      metrics: ['6+ years experience', 'RAG & AI Agents', 'LLM Evaluation', 'Python + FastAPI', 'AWS + Java Certified'],
      differentiators: [
        'I connect LLMs to live order, policy, and product data through read-only tools and retrieval.',
        'I measure retrieval and answers on evaluation sets and turn recurring failures into regression tests.',
        'I design escalation and human review into the system instead of leaving the model to guess.',
      ],
      focusAreas: ['LLM applications', 'Retrieval-augmented generation', 'AI agents and evaluation', 'Python backend services', 'REST APIs'],
    };
  },
});
