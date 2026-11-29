import type { Metadata } from 'next';
import { Cormorant_Garamond, Geist_Mono, Manrope } from 'next/font/google';
import MotionProvider from '@/components/ui/MotionProvider';
import './globals.css';

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const cormorant = Cormorant_Garamond({
  variable: '--font-cormorant',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Adi Vamsi Sai — Generative AI Engineer',
  description:
    'Generative AI engineer with 6+ years of software engineering experience, building Python applications that combine RAG, live API data, and human review.',
  keywords: [
    'Adi Vamsi Sai',
    'AI Engineer',
    'Backend Engineer',
    'Applied AI Engineer',
    'GenAI Engineer',
    'LLM Engineer',
    'LLM Application Engineer',
    'Software Engineer',
    'GenAI Developer',
    'Python',
    'APIs',
    'LLM Applications',
    'RAG',
    'Text-to-SQL',
    'LLM Evaluation',
    'AI Portfolio',
    'Workflow Automation',
    'AI Agents',
    'LangGraph',
    'PostgreSQL',
    'REST APIs',
    'ChromaDB',
    'FastAPI',
    'Function Calling',
    'San Antonio',
  ],
  authors: [{ name: 'Adi Vamsi Sai' }],
  creator: 'Adi Vamsi Sai',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'Adi Vamsi Sai — Generative AI Engineer',
    description:
      'Generative AI engineer with 6+ years of software engineering experience, building Python applications that combine RAG, live API data, and human review.',
    siteName: 'Adi Vamsi Sai — Portfolio',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Adi Vamsi Sai — Generative AI Engineer',
    description:
      'Generative AI engineer with 6+ years of software engineering experience, building Python applications that combine RAG, live API data, and human review.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${manrope.variable} ${cormorant.variable} ${geistMono.variable} antialiased overflow-x-clip`}
        style={{ background: 'var(--background)', color: 'var(--foreground)' }}
      >
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
