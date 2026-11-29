import { tool } from 'ai';
import { z } from 'zod';

export const getResume = tool({
  description: 'Show resume access and a short hiring-oriented summary for Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return {
      title: 'Adi Vamsi Sai Resume',
      fileName: 'Adi_Vamsi_Sai_Resume_GenAI_Engineer.pdf',
      url: '/Adi_Vamsi_Sai_Resume_GenAI_Engineer.pdf',
      summary: 'One page: where I’ve worked, what I built there, and what I used.',
      highlights: [
        'H-E-B: a support assistant for curbside pickup and delivery',
        'Microsoft: REST endpoints on a distributed backend service',
        'Three projects: support, on-call, and product analytics',
      ],
    };
  },
});
