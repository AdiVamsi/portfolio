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
      summary:
        'A two-page snapshot of my generative AI, retrieval, and backend engineering work, plus projects, education, and certifications.',
      highlights: [
        'GenAI Developer at H-E-B: Python and FastAPI assistant for curbside pickup and delivery support',
        'Software Engineer at Microsoft: REST endpoints, latency, tracing, and test automation for a distributed backend service',
        'Projects: Customer Support Copilot, Incident Triage Assistant, and Product Analytics Assistant',
        'Oracle Certified Professional, Java SE 17 Developer and AWS Certified Cloud Practitioner',
      ],
    };
  },
});
