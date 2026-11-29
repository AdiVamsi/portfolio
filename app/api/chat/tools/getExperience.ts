import { tool } from 'ai';
import { z } from 'zod';
import { roles, throughline } from '@/lib/experience';

export const getExperience = tool({
  description: 'Show work experience and career history of Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return { roles, throughline };
  },
});
