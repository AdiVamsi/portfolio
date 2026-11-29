import { tool } from 'ai';
import { z } from 'zod';
import { degrees, educationNote } from '@/lib/education';

export const getEducation = tool({
  description: 'Show education background of Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return { degrees, note: educationNote };
  },
});
