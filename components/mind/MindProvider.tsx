'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { displayWords, facts, groupOf, groupOrder } from '@/lib/evidence';
import type { SearchEngine } from '@/lib/mind/engine';
import manifest from '@/lib/mind/manifest.json';
import { MindDial, type Flow } from './dial';

/* waking: nothing loaded. keywords: usable. ready: full model. limited: model failed to load. */
export type MindStatus = 'waking' | 'keywords' | 'ready' | 'limited';

type MindValue = {
  status: MindStatus;
  engine: SearchEngine | null;
  dial: MindDial | null;
  /* The visitor prefers reduced motion */
  still: boolean;
  /* Load the search now instead of waiting for the browser to be idle */
  wake: () => void;
  /* Duration of the latest search on this device */
  lastMs: number | null;
  reportMs: (ms: number) => void;
};

const MindContext = createContext<MindValue | null>(null);

export function useMind(): MindValue {
  const value = useContext(MindContext);
  if (!value) throw new Error('useMind needs a MindProvider');
  return value;
}

const dialFacts = facts.map((fact) => ({
  words: displayWords(fact.text),
  group: groupOf(fact),
  project: fact.project,
}));

/* Pipelines currently near the screen */
function readFlows(elements: HTMLElement[]): Flow[] {
  const flows: Flow[] = [];
  for (const element of elements) {
    const box = element.getBoundingClientRect();
    if (box.bottom < -60 || box.top > window.innerHeight + 60) continue;
    const nodes = [...element.querySelectorAll('[data-flow-node]')].map((node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    });
    if (nodes.length > 1) flows.push({ project: element.dataset.flow ?? '', nodes });
  }
  return flows;
}

type SlowConnection = { saveData?: boolean; effectiveType?: string };

export default function MindProvider({ children }: { children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const loadRef = useRef<Promise<void> | null>(null);
  const [dial, setDial] = useState<MindDial | null>(null);
  const [engine, setEngine] = useState<SearchEngine | null>(null);
  const [status, setStatus] = useState<MindStatus>('waking');
  const [still, setStill] = useState(false);
  const [lastMs, setLastMs] = useState<number | null>(null);

  /* The dial */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let created: MindDial;
    try {
      created = new MindDial(canvas, dialFacts, { still: reduced, order: groupOrder });
    } catch {
      return;
    }

    const resize = () => created.resize(window.innerWidth, window.innerHeight);
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') created.setPointer({ x: event.pageX, y: event.pageY });
    };
    const leave = () => created.setPointer(null);
    const scroll = () => {
      const shown = Math.min(1, Math.max(0, (window.scrollY - 260) / 220));
      if (veilRef.current) veilRef.current.style.opacity = String(shown);
    };

    const flows = [...document.querySelectorAll<HTMLElement>('[data-flow]')];
    created.setFlows(() => readFlows(flows));

    const reading = new Map<Element, string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const group = (entry.target as HTMLElement).dataset.reading ?? '';
          if (entry.isIntersecting) reading.set(entry.target, group);
          else reading.delete(entry.target);
        }
        created.setReading(new Set(reading.values()));
      },
      { rootMargin: '-32% 0px -42% 0px' },
    );
    document.querySelectorAll('[data-reading]').forEach((element) => observer.observe(element));

    resize();
    scroll();
    created.start();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    const announce = window.setTimeout(() => {
      setStill(reduced);
      setDial(created);
    }, 0);

    return () => {
      window.clearTimeout(announce);
      observer.disconnect();
      created.stop();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  /* The search. Keywords first, then the model. */
  const wake = useCallback(() => {
    loadRef.current ??= (async () => {
      const { parseModel, SearchEngine: Engine } = await import('@/lib/mind/engine');
      setEngine(new Engine(facts, null));
      setStatus('keywords');
      try {
        const response = await fetch(`/mind/${manifest.file}`);
        if (!response.ok) throw new Error(String(response.status));
        const full = new Engine(facts, parseModel(await response.arrayBuffer()));
        setEngine(full);
        setStatus('ready');
      } catch {
        setStatus('limited');
        loadRef.current = null;
      }
    })();
  }, []);

  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: SlowConnection };
    if (connection?.saveData || /2g/.test(connection?.effectiveType ?? '')) return;
    if ('requestIdleCallback' in window) {
      const handle = window.requestIdleCallback(wake, { timeout: 2500 });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = setTimeout(wake, 900);
    return () => clearTimeout(handle);
  }, [wake]);

  /* One pulse round the dial when the model is ready */
  useEffect(() => {
    if (dial && engine?.hasModel) dial.ripple();
  }, [dial, engine]);

  const value = useMemo(
    () => ({ status, engine, dial, still, wake, lastMs, reportMs: setLastMs }),
    [status, engine, dial, still, wake, lastMs],
  );

  return (
    <MindContext.Provider value={value}>
      {children}
      <div ref={veilRef} className="mind-veil" aria-hidden="true" />
      <canvas ref={canvasRef} className="mind-canvas" aria-hidden="true" />
    </MindContext.Provider>
  );
}
