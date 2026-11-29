import FluidCursor from '@/components/FluidCursor';
import FloatingNav from '@/components/home/FloatingNav';
import ProjectsShowcase from '@/components/home/ProjectsShowcase';
import TheBrief from '@/components/home/TheBrief';
import HeroMind from '@/components/mind/HeroMind';
import MindProvider from '@/components/mind/MindProvider';
import ProofBand from '@/components/mind/ProofBand';

export default function Home() {
  return (
    <main id="main-content" className="relative min-h-screen bg-[var(--background)]">
      <FluidCursor />
      <MindProvider>
        <HeroMind />
        <ProofBand />
        <ProjectsShowcase />
        <TheBrief />
      </MindProvider>
      <FloatingNav />
    </main>
  );
}
