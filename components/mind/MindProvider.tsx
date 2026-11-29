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
import { displayWords, facts } from '@/lib/evidence';
import type { SearchEngine } from '@/lib/mind/engine';
import manifest from '@/lib/mind/manifest.json';
import { MindField, type Flow } from './field';

/* waking: nothing loaded. keywords: usable. ready: full model. limited: model failed to load. */
export type MindStatus = 'waking' | 'keywords' | 'ready' | 'limited';

type MindValue = {
  status: MindStatus;
  engine: SearchEngine | null;
  field: MindField | null;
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

const fieldFacts = facts.map((fact) => ({
  words: displayWords(fact.text),
  label: fact.label,
  project: fact.project,
}));

const pageCentre = (element: Element) => {
  const box = element.getBoundingClientRect();
  return {
    x: box.left + window.scrollX + box.width / 2,
    y: box.top + window.scrollY + box.height / 2,
  };
};

/* Pipelines currently near the screen */
function readFlows(elements: HTMLElement[]): Flow[] {
  const flows: Flow[] = [];
  for (const element of elements) {
    const box = element.getBoundingClientRect();
    if (box.bottom < -160 || box.top > window.innerHeight + 120) continue;
    const nodes = [...element.querySelectorAll('[data-flow-node]')].map(pageCentre);
    const card = element.closest('article')?.getBoundingClientRect();
    if (nodes.length < 2 || !card) continue;
    const gutter = card.left > 120 && window.innerWidth >= 1024;
    flows.push({
      project: element.dataset.flow ?? '',
      nodes,
      gutter,
      start: gutter
        ? { x: card.left + window.scrollX - 20, y: card.top + window.scrollY - 150 }
        : { x: nodes[0].x, y: nodes[0].y - 46 },
    });
  }
  return flows;
}

type SlowConnection = { saveData?: boolean; effectiveType?: string };

export default function MindProvider({ children }: { children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadRef = useRef<Promise<void> | null>(null);
  const [field, setField] = useState<MindField | null>(null);
  const [engine, setEngine] = useState<SearchEngine | null>(null);
  const [status, setStatus] = useState<MindStatus>('waking');
  const [still, setStill] = useState(false);
  const [lastMs, setLastMs] = useState<number | null>(null);

  /* The field of words */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let created: MindField;
    try {
      created = new MindField(canvas, fieldFacts, { still: reduced });
    } catch {
      return;
    }

    const resize = () => created.resize(window.innerWidth, window.innerHeight);
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') created.setPointer({ x: event.pageX, y: event.pageY });
    };
    const leave = () => created.setPointer(null);

    let elements: HTMLElement[] = [];
    const collect = () => {
      elements = [...document.querySelectorAll<HTMLElement>('[data-flow]')];
    };

    resize();
    collect();
    created.setFlowSource(() => readFlows(elements));
    created.start();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    const announce = window.setTimeout(() => {
      setStill(reduced);
      setField(created);
    }, 0);

    return () => {
      window.clearTimeout(announce);
      created.stop();
      window.removeEventListener('resize', resize);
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

  /* Once the model is in, seat the facts by meaning */
  useEffect(() => {
    if (!field || !engine?.hasModel) return;
    field.setMeaning(engine.factVectors());
    field.ripple({ x: window.innerWidth / 2, y: 220 });
  }, [field, engine]);

  const value = useMemo(
    () => ({ status, engine, field, still, wake, lastMs, reportMs: setLastMs }),
    [status, engine, field, still, wake, lastMs],
  );

  return (
    <MindContext.Provider value={value}>
      {children}
      <canvas ref={canvasRef} className="mind-canvas" aria-hidden="true" />
    </MindContext.Provider>
  );
}
