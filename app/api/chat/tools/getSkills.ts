import { tool } from 'ai';
import { z } from 'zod';
import { skillGroups, workflowStyle } from '@/lib/skills';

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
      workflowStyle,
      deepeningIn: ['LangGraph agents', 'Multi-agent systems', 'RAG evaluation', 'Production LLM ops'],
    };
  },
});
