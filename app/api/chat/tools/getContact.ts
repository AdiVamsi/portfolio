import { tool } from 'ai';
import { z } from 'zod';
import { contact } from '@/lib/contact';

export const getContact = tool({
  description: 'Show contact information for Adi Vamsi Sai',
  inputSchema: z.object({}),
  execute: async () => {
    return {
      email: contact.email,
      phone: '+1 361-300-5950',
      linkedin: contact.linkedin,
      github: contact.github,
      location: contact.location,
      availability: `${contact.openTo} ${contact.availability}`,
      preferredContact: 'Email or LinkedIn',
      resumeUrl: contact.resumeUrl,
      note:
        'Happy to share more detail on architecture choices, project walkthroughs, and recent AI workflow work.',
    };
  },
});
