import FluidCursor from '@/components/FluidCursor';
import About from '@/components/home/About';
import Closing from '@/components/home/Closing';
import FloatingNav from '@/components/home/FloatingNav';
import ProjectsShowcase from '@/components/home/ProjectsShowcase';
import TheBrief from '@/components/home/TheBrief';
import HeroMind from '@/components/mind/HeroMind';
import MindProvider from '@/components/mind/MindProvider';

export default function Home() {
  return (
    <main id="main-content" className="relative min-h-screen bg-[var(--background)]">
      <FluidCursor />
      <MindProvider>
        <HeroMind />
        <About />
        <ProjectsShowcase />
        <TheBrief />
        <Closing />
      </MindProvider>
      <FloatingNav />
    </main>
  );
}
