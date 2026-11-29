import { tool } from 'ai';
import { z } from 'zod';
import { skillGroups } from '@/lib/skills';

export const getSkills = tool({
  description: 'Show the technical skills and expertise of Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return {
      strengths: [
        'LLM application development',
        'Retrieval and AI agents',
        'Evaluation and regression testing',
        'Python backend engineering',
      ],
      groups: skillGroups,
      workflowStyle: [
        'I prefer systems where model calls sit behind clear APIs, validation, retries, and observable workflows.',
        'I measure retrieval and answers against evaluation sets, then turn recurring failures into regression tests.',
        'I care about escalation and human review as much as output quality.',
      ],
      deepeningIn: ['LangGraph agents', 'Multi-agent systems', 'RAG evaluation', 'Production LLM ops'],
    };
  },
});
