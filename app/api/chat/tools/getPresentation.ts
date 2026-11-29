import { tool } from 'ai';
import { z } from 'zod';
import { contact } from '@/lib/contact';

export const getPresentation = tool({
  description: 'Show a polished introduction and positioning summary for Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return {
      name: 'Adi Vamsi Sai Maddirala',
      headline: contact.headline,
      latestRole: 'GenAI Developer',
      company: 'H-E-B',
      location: 'San Antonio, TX',
      summary: contact.summary,
      tagline: 'If a system can’t say “I don’t know,” it isn’t ready.',
      openTo: contact.openTo,
      metrics: ['Six years in software', 'AI assistants', 'Python', 'AWS and Java certified'],
      differentiators: [
        'I connect models to real data through read-only tools and retrieval.',
        'When something keeps failing, I turn it into a test.',
        'I plan for handing off to a person from the start.',
      ],
      focusAreas: ['Support assistants', 'Retrieval', 'Evaluation', 'Python backends'],
    };
  },
});
