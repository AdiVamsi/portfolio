import { tool } from 'ai';
import { z } from 'zod';
import { skillGroups, workflowStyle } from '@/lib/skills';

export const getSkills = tool({
  description: 'Show the technical skills and expertise of Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return {
      strengths: ['AI assistants', 'Retrieval', 'Evaluation', 'Python backends'],
      groups: skillGroups,
      workflowStyle,
      deepeningIn: ['LangGraph agents', 'Multi-agent systems', 'RAG evaluation', 'Production LLM ops'],
    };
  },
});
