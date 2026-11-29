'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  Layers,
  Mail,
  PartyPopper,
  Send,
  User,
  UserSearch,
  WifiOff,
} from 'lucide-react';
import { contact } from '@/lib/contact';
import { displayWords, facts } from '@/lib/evidence';
import type { SearchResult } from '@/lib/mind/engine';
import { questionsFor } from '@/lib/mind/questions';
import { useMind, type MindStatus } from './MindProvider';

const NAV_ITEMS = [
  { label: 'Me', icon: User, question: 'Tell me about yourself', color: '#0fd9a0' },
  {
    label: 'Projects',
    icon: Briefcase,
    question: 'What are your flagship AI and portfolio projects?',
    color: '#34d399',
  },
  { label: 'Skills', icon: Layers, question: 'What are your technical skills?', color: '#a78bfa' },
  {
    label: 'Experience',
    icon: PartyPopper,
    question: 'Walk me through your work experience',
    color: '#fbbf24',
  },
  { label: 'Contact', icon: UserSearch, question: 'How can I contact you?', color: '#f472b6' },
];

/* Shown once to visitors who have not typed yet: a match, a paraphrase, and an honest no */
const DEMO = ['what if sources disagree?', 'can you make it faster?', 'can you play the violin?'];
const DEMO_KEY = 'mind-demo-seen';

type Answer = { result: SearchResult; question: string; settled: boolean };

/* A fact being read from the dial: where its card hangs and which way it points */
type Peek = { fact: number; x: number; y: number; nx: number; ny: number };

const factPosition = new Map(facts.map((fact, index) => [fact.id, index]));
const totalWords = facts.reduce((sum, fact) => sum + displayWords(fact.text).length, 0);

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } },
};
const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

function useOffline(): boolean {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener('online', notify);
      window.addEventListener('offline', notify);
      return () => {
        window.removeEventListener('online', notify);
        window.removeEventListener('offline', notify);
      };
    },
    () => !navigator.onLine,
    () => false,
  );
}

const duration = (ms: number) => (ms < 1 ? 'under 1 ms' : `${Math.round(ms)} ms`);

const techName = (name: string) =>
  /[A-Z]/.test(name) ? name : name.charAt(0).toUpperCase() + name.slice(1);

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/* How far an element is still travelling to its place */
function travel(element: Element): number {
  const { transform } = getComputedStyle(element);
  return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
}

/* Scroll to the exact line an answer came from and mark it */
function showInContext(href: string): boolean {
  const target = document.getElementById(href.slice(1));
  if (!target) return false;
  const folded = target.closest('details');
  if (folded) folded.open = true;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.remove('evidence-flash');
  requestAnimationFrame(() => target.classList.add('evidence-flash'));
  return true;
}

/* One sentence for screen readers, once the visitor pauses */
function spoken({ kind, hits, missing }: SearchResult): string {
  if (kind === 'private') return 'That one is better asked directly.';
  if (kind === 'none') {
    return missing.length
      ? `${list(missing.map(techName))} is not mentioned on this site.`
      : 'No evidence for that on this site.';
  }
  return `${hits.length} facts found. ${hits[0]?.fact.text ?? ''}`;
}

function statusLine(status: MindStatus, offline: boolean): string {
  if (offline && (status === 'ready' || status === 'keywords')) {
    return 'You’re offline, and it still works. Ask me something.';
  }
  if (status === 'ready') return 'Every line is a word from this site. Ask, and they come together.';
  if (status === 'limited') return 'Every line is a word from this site. Keyword search only for now.';
  return 'Every line is a word from this site. Waking up the search…';
}

export default function HeroMind() {
  const router = useRouter();
  const { status, engine, dial, still, wake, lastMs, reportMs } = useMind();
  const offline = useOffline();

  const heroRef = useRef<HTMLElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const largeRef = useRef<HTMLDivElement>(null);
  const smallRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const formTop = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef(0);
  const peekTimer = useRef(0);
  const demoTimer = useRef(0);
  const touched = useRef(false);

  const [value, setValue] = useState('');
  const [demo, setDemo] = useState<string | null>(null);
  const [demoOver, setDemoOver] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [focused, setFocused] = useState(false);
  const [pointing, setPointing] = useState(false);
  /* The cluster being read, and where its card goes inside the hero */
  const [peek, setPeek] = useState<Peek | null>(null);

  /* ---------- asking ---------- */

  const ask = useCallback(
    (question: string, typing: boolean) => {
      if (!engine || !question.trim()) {
        setAnswer(null);
        return;
      }
      const result = engine.search(question, { typing });
      /* Mid-word, keep what is on screen rather than flashing a guess or a refusal */
      if (typing && result.kind !== 'found') return;
      reportMs(result.ms);
      setAnswer(result.kind === 'empty' ? null : { result, question, settled: !typing });
    },
    [engine, reportMs],
  );

  const endDemo = useCallback(() => {
    if (touched.current) return;
    touched.current = true;
    window.clearTimeout(demoTimer.current);
    setDemo(null);
    setDemoOver(true);
    setAnswer(null);
    try {
      sessionStorage.setItem(DEMO_KEY, '1');
    } catch {
      /* Private windows may refuse storage */
    }
  }, []);

  const change = (text: string) => {
    endDemo();
    wake();
    setValue(text);
    ask(text, !/\s$/.test(text));
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => ask(text, false), 420);
  };

  const goToChat = (question: string) => {
    router.push(`/chat?q=${encodeURIComponent(question)}`);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const question = value.trim();
    if (!question) return;
    if (offline) ask(question, false);
    else goToChat(question);
  };

  /* Once the full model replaces keyword search, ask again */
  useEffect(() => {
    if (!value || !engine?.hasModel) return;
    const handle = window.setTimeout(() => ask(value, false), 0);
    return () => window.clearTimeout(handle);
    // Only when the engine changes; typing already asks on its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  /* ---------- one unprompted demonstration ---------- */

  useEffect(() => {
    if (status !== 'ready' || still || !dial) return;
    let seen = touched.current;
    try {
      seen = seen || sessionStorage.getItem(DEMO_KEY) === '1';
    } catch {
      /* Treat as not seen */
    }
    if (seen) {
      const handle = window.setTimeout(() => setDemoOver(true), 0);
      return () => window.clearTimeout(handle);
    }

    const stopOnScroll = () => {
      if (window.scrollY > 60) endDemo();
    };
    window.addEventListener('scroll', stopOnScroll, { passive: true });

    const wait = (ms: number, next: () => void) => {
      demoTimer.current = window.setTimeout(() => {
        if (!touched.current) next();
      }, ms);
    };
    const play = (index: number) => {
      if (index >= DEMO.length) {
        endDemo();
        return;
      }
      const question = DEMO[index];
      const type = (length: number) => {
        const text = question.slice(0, length);
        setDemo(text);
        if (length < question.length) {
          ask(text, true);
          wait(38 + Math.random() * 46, () => type(length + 1));
          return;
        }
        ask(question, false);
        wait(index === DEMO.length - 1 ? 3600 : 4300, () => {
          setDemo('');
          setAnswer(null);
          wait(900, () => play(index + 1));
        });
      };
      type(1);
    };
    /* Let the dial be seen first, then fold it into the question box */
    wait(3600, () => {
      setDemo('');
      wait(800, () => play(0));
    });

    return () => {
      window.removeEventListener('scroll', stopOnScroll);
      window.clearTimeout(demoTimer.current);
    };
  }, [status, still, dial, ask, endDemo]);

  /* ---------- the dial ---------- */

  /* Asking hides the menu. Focus alone must not, or keyboard users could never reach it. */
  const asking = demo !== null || value !== '' || answer !== null;
  const active = focused || asking;

  /* Tell the dial where its circle and the question box are, live */
  useEffect(() => {
    if (!dial) return;
    let circle = { x: 0, y: 0, r: 0 };
    dial.setStage(() => {
      const form = formRef.current;
      if (!form) return null;
      const anchor = [largeRef.current, smallRef.current].find((item) => item?.offsetWidth);
      if (anchor) {
        const { left, top, width } = anchor.getBoundingClientRect();
        circle = {
          x: left + width / 2,
          y: top + width / 2 + window.scrollY,
          r: width / 2,
        };
      }
      const { left, top, width, height } = form.getBoundingClientRect();
      return {
        circle: { ...circle, y: circle.y - window.scrollY },
        frame: { left, top, width, height },
      };
    });
  }, [dial]);

  useEffect(() => {
    dial?.setAsking(active);
    if (active) dial?.hover(-1);
  }, [dial, active]);

  /* A card belongs to where the dial was when it opened */
  useEffect(() => {
    if (!peek) return;
    const close = () => {
      dial?.hover(-1);
      setPeek(null);
    };
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [dial, peek]);

  /* Glide between the resting and asking layouts instead of jumping */
  useLayoutEffect(() => {
    const column = columnRef.current;
    const form = formRef.current;
    if (!column || !form) return;
    const moving = travel(column);
    const top = form.getBoundingClientRect().top + window.scrollY - moving;
    const before = formTop.current;
    formTop.current = top;
    if (before === null || still) return;
    const shift = before + moving - top;
    if (Math.abs(shift) < 1) return;
    column.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], {
      duration: 620,
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    });
  }, [active, still]);

  useEffect(() => {
    const remember = () => {
      if (formRef.current && columnRef.current) {
        formTop.current =
          formRef.current.getBoundingClientRect().top + window.scrollY - travel(columnRef.current);
      }
    };
    window.addEventListener('resize', remember);
    return () => window.removeEventListener('resize', remember);
  }, []);

  useEffect(() => {
    if (!dial) return;
    const result = answer?.result;
    dial.setRelevance(result?.kind === 'found' ? result.scores : null);
    dial.setRefused(result?.kind === 'none' || result?.kind === 'private');
  }, [dial, answer]);

  useEffect(() => {
    if (offline) dial?.ripple();
  }, [dial, offline]);

  /* Hand the words of every answer and the open card to the dial, so they can fly into place */
  useLayoutEffect(() => {
    const hero = heroRef.current;
    const column = columnRef.current;
    const panel = panelRef.current;
    if (!dial || !hero || !column || !panel) return;

    const collect = () => {
      const card = hero.querySelector<HTMLElement>('[data-card]');
      if (card) {
        /* Keep the card on screen */
        card.style.translate = '0px 0px';
        const edge = card.getBoundingClientRect();
        const nudge = (low: number, high: number, limit: number) =>
          low < 12 ? 12 - low : high > limit - 12 ? limit - 12 - high : 0;
        const across = nudge(edge.left, edge.right, window.innerWidth);
        const down = nudge(edge.top, edge.bottom, window.innerHeight);
        card.style.translate = `${across}px ${down}px`;
      }
      dial.setClear(card ? [card.getBoundingClientRect()] : []);

      const moving = travel(column);
      dial.assemble(
        [...hero.querySelectorAll<HTMLElement>('[data-answer]')].map((sentence) => {
          const style = getComputedStyle(sentence);
          const settle = sentence.closest('[data-card]') ? 0 : moving;
          return {
            fact: Number(sentence.dataset.answer),
            words: [...sentence.querySelectorAll('[data-word]')].map((word) => {
              const { left, top, width, height } = word.getBoundingClientRect();
              return {
                x: left + window.scrollX + width / 2,
                y: top + window.scrollY - settle + height / 2,
              };
            }),
            font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
            ink: style.color,
            onTakeoff: () => {
              sentence.dataset.state = 'flying';
            },
            onLanded: () => {
              sentence.dataset.state = 'landed';
            },
          };
        }),
      );
    };

    collect();
    let width = panel.clientWidth;
    const observer = new ResizeObserver(() => {
      if (panel.clientWidth === width) return;
      width = panel.clientWidth;
      collect();
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [dial, answer, peek, active]);

  const overControl = (target: EventTarget) =>
    target instanceof Element && Boolean(target.closest('a, button, input, form, [data-answer]'));

  const closePeek = useCallback(() => {
    window.clearTimeout(peekTimer.current);
    setPeek(null);
  }, []);

  const point = (event: ReactPointerEvent) => {
    if (!dial || event.pointerType !== 'mouse') return;
    const found = overControl(event.target)
      ? -1
      : dial.factAt({ x: event.clientX, y: event.clientY }, 16);
    dial.hover(found);
    setPointing(found >= 0);

    window.clearTimeout(peekTimer.current);
    if (found === (peek?.fact ?? -1)) return;
    peekTimer.current = window.setTimeout(
      () => {
        const place = found < 0 ? null : dial.placeOf(found);
        if (place) endDemo();
        setPeek(place ? { fact: found, ...place } : null);
      },
      found < 0 ? 180 : 110,
    );
  };

  /* Clicking a fact on the dial asks the question it answers */
  const pick = (event: ReactPointerEvent) => {
    if (!dial || overControl(event.target)) return;
    const found = dial.factAt({ x: event.clientX, y: event.clientY }, 22);
    if (found < 0) return;
    const fact = facts[found];
    const question = questionsFor[fact.id]?.[0] ?? fact.label;
    endDemo();
    closePeek();
    setValue(question);
    ask(question, false);
  };

  /* ---------- page ---------- */

  const shown = demo ?? '';
  const placeholder = demo
    ? `${shown}▏`
    : demoOver
      ? 'Your turn. Ask me anything…'
      : 'Ask me anything…';

  return (
    <section
      ref={heroRef}
      data-active={active}
      data-asking={asking}
      className="mind-hero"
      style={{ cursor: pointing ? 'pointer' : undefined }}
      onPointerMove={point}
      onPointerLeave={() => {
        dial?.hover(-1);
        setPointing(false);
        closePeek();
      }}
      onPointerUp={pick}
    >
      <div ref={largeRef} aria-hidden="true" className="mind-dial-large" />

      <div ref={columnRef} className="mind-column">
        <motion.div variants={container} initial="hidden" animate="show">
          <div className="mind-intro">
            <div ref={smallRef} aria-hidden="true" className="mind-dial-small" />
            <motion.div variants={item} className="mb-4 flex justify-center">
              <div className="mind-portrait relative overflow-hidden rounded-full border-2 border-[var(--accent-border)] bg-[var(--surface)] shadow-[0_10px_32px_rgba(0,200,150,0.14),var(--shadow-card)]">
                <Image
                  src="/images/adi-profile.png"
                  alt="Portrait of Adi"
                  fill
                  priority
                  sizes="(min-width: 640px) 6rem, 5rem"
                  className="scale-[1.32] object-cover"
                  style={{ objectPosition: 'center 40%' }}
                />
              </div>
            </motion.div>

            <motion.h1
              variants={item}
              className="mind-name mb-2 text-3xl font-bold tracking-tight text-[var(--text)] lg:text-5xl"
            >
              Hey, I&apos;m Adi
            </motion.h1>

            <motion.p
              variants={item}
              className="mind-title mx-auto max-w-[15.5rem] text-balance text-[13px] font-medium leading-6 text-[var(--text-muted)] lg:max-w-2xl lg:text-base lg:leading-7"
            >
              Generative AI Engineer | RAG, AI Agents &amp; LLM Evaluation | Python, FastAPI, AWS
            </motion.p>
          </div>

          <motion.form
            ref={formRef}
            variants={item}
            onSubmit={submit}
            role="search"
            className="mind-form mx-auto mt-8 flex w-full items-center gap-2 rounded-2xl border border-[var(--border-accent)] bg-white px-4 py-3 transition-[border-color] duration-500"
          >
            <input
              type="text"
              value={value}
              onChange={(event) => change(event.target.value)}
              onFocus={() => {
                endDemo();
                wake();
                closePeek();
                setFocused(true);
              }}
              onBlur={() => setFocused(false)}
              placeholder={placeholder}
              aria-label="Ask about my work"
              autoComplete="off"
              spellCheck={false}
              className={`min-w-0 flex-1 bg-transparent text-[15px] text-[var(--text)] caret-[var(--accent)] outline-none sm:text-base ${
                demo ? 'placeholder:text-[var(--text)]' : 'placeholder:text-[var(--text-muted)]'
              }`}
              suppressHydrationWarning
            />
            <button
              type="submit"
              disabled={!value.trim()}
              aria-label="Ask in chat"
              className="rounded-xl p-1.5 text-[var(--accent)] transition-all hover:opacity-80 disabled:opacity-30"
            >
              <Send size={16} />
            </button>
          </motion.form>

          <motion.p
            variants={item}
            className="mind-status mt-7 flex min-h-5 items-center justify-center gap-2 text-xs leading-5 text-[var(--text-muted)]"
          >
            {offline ? (
              <WifiOff size={13} className="shrink-0 text-[var(--accent)]" />
            ) : (
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  status === 'ready' ? 'bg-[var(--accent)]' : 'bg-[var(--text-ghost)]'
                }`}
              />
            )}
            {statusLine(status, offline)}
          </motion.p>

          <motion.div
            variants={item}
            className="mind-rest mind-nav mt-4 flex flex-wrap justify-center gap-2"
          >
            {NAV_ITEMS.map(({ label, icon: Icon, question, color }) => (
              <button
                key={label}
                type="button"
                onClick={() => goToChat(question)}
                className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-white px-3.5 py-1.5 text-sm font-medium text-[var(--text-sec)] shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5"
              >
                <Icon size={14} style={{ color }} />
                {label}
              </button>
            ))}
          </motion.div>
        </motion.div>

        {answer ? (
          <div className="mt-7">
            <Answers
              panelRef={panelRef}
              result={answer.result}
              question={answer.question}
              offline={offline}
              lastMs={lastMs}
              onChat={() => goToChat(answer.question)}
            />
          </div>
        ) : (
          <div ref={panelRef} className="mind-rest mind-lower mt-5">
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  goToChat('Walk me through your best AI projects and what each one proves')
                }
                className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-dim)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-opacity hover:opacity-80"
              >
                Explore in chat
              </button>
              <a
                href="#projects"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-sec)] transition-opacity hover:opacity-80"
              >
                See featured projects
                <ArrowDownRight size={15} className="text-[var(--accent)]" />
              </a>
            </div>
            <p className="mind-stats mx-auto mt-4 max-w-[22rem] text-xs leading-5 text-[var(--text-muted)]">
              {facts.length} facts, {totalWords.toLocaleString('en-US')} words, one per line.{' '}
              <span className="hidden [@media(hover:hover)]:inline">
                Point at the dial to read it.
              </span>
              <span className="[@media(hover:hover)]:hidden">Tap the dial to ask it.</span>
            </p>
          </div>
        )}
      </div>

      {peek && !active ? <PeekCard peek={peek} /> : null}

      <p role="status" className="sr-only">
        {answer?.settled && demo === null ? spoken(answer.result) : ''}
      </p>
    </section>
  );
}

/* One fact, read off the dial */
function PeekCard({ peek }: { peek: Peek }) {
  const fact = facts[peek.fact];
  const lean = (direction: number) => (direction > 0.3 ? '0%' : direction < -0.3 ? '-100%' : '-50%');
  return (
    <div
      key={fact.id}
      data-card
      aria-hidden="true"
      className="pointer-events-none fixed z-30 w-[17rem] rounded-2xl border border-[var(--accent-border)] bg-white p-4 text-left shadow-[var(--shadow-hover)]"
      style={{
        left: peek.x + peek.nx * 48,
        top: peek.y + peek.ny * 48,
        transform: `translate(${lean(peek.nx)}, ${lean(peek.ny)})`,
      }}
    >
      <p className="text-xs font-semibold text-[var(--text)]">{fact.label}</p>
      <p
        data-answer={peek.fact}
        className="mind-answer mt-1.5 text-[13px] font-medium leading-5 text-[var(--text-sec)]"
      >
        <Words text={fact.text} />
      </p>
      <p className="mt-2 text-[11px] text-[var(--text-muted)]">{fact.source}</p>
    </div>
  );
}

function Words({ text, heat }: { text: string; heat?: number[] }) {
  return displayWords(text).map((word, index) => (
    <span key={`${word}-${index}`}>
      <span
        data-word
        className={`mind-word ${(heat?.[index] ?? 0) >= 0.5 ? 'mind-word--lit' : ''}`}
        style={heat ? ({ '--heat': heat[index].toFixed(2) } as CSSProperties) : undefined}
      >
        {word}
      </span>{' '}
    </span>
  ));
}

function Answers({
  panelRef,
  result,
  question,
  offline,
  lastMs,
  onChat,
}: {
  panelRef: React.RefObject<HTMLDivElement | null>;
  result: SearchResult;
  question: string;
  offline: boolean;
  lastMs: number | null;
  onChat: () => void;
}) {
  const { kind, hits, missing, unsupported } = result;
  const refused = kind === 'none' || kind === 'private';
  const absent = list(missing.map(techName));
  const mail = `mailto:${contact.email}?subject=${encodeURIComponent(
    'A question from your portfolio',
  )}&body=${encodeURIComponent(question)}`;

  return (
    <div ref={panelRef} className="mx-auto max-w-[38rem] text-left">
      {absent && !refused ? (
        <p className="mb-4 rounded-2xl border border-[var(--border)] bg-white/85 px-4 py-2.5 text-sm text-[var(--text-sec)]">
          <strong className="font-semibold text-[var(--text)]">{absent}</strong> isn’t mentioned
          anywhere on this site. The closest things I can back up:
        </p>
      ) : null}

      {refused ? (
        <div className="text-center">
          <p className="text-lg font-semibold tracking-tight text-[var(--text)]">
            {kind === 'private'
              ? 'That one is better asked directly.'
              : absent
                ? `${absent} isn’t mentioned anywhere on this site.`
                : 'I don’t have evidence for that, so I won’t guess.'}
          </p>
          {kind === 'none' && !absent && unsupported.length ? (
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              Nothing on this site backs up “{unsupported.slice(0, 3).join('”, “')}”.
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <a
              href={mail}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-dim)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-opacity hover:opacity-80"
            >
              <Mail size={15} className="text-[var(--accent)]" />
              Ask the real Adi
            </a>
          </div>
        </div>
      ) : (
        <ol className="space-y-4">
          {hits.map((hit, rank) => (
            <li key={hit.fact.id}>
              <p
                data-answer={factPosition.get(hit.fact.id)}
                className={`mind-answer ${
                  rank === 0
                    ? 'text-[17px] font-semibold leading-7 text-[var(--text)] sm:text-lg'
                    : 'text-sm font-medium leading-6 text-[var(--text-sec)]'
                }`}
              >
                <Words text={hit.fact.text} heat={hit.heat} />
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-[var(--text-muted)]">
                <SourceLink href={hit.fact.href} label={hit.fact.source} />
                {hit.score > 0 ? (
                  <span className="font-mono text-[11px]">match {hit.score.toFixed(2)}</span>
                ) : null}
              </p>
            </li>
          ))}
        </ol>
      )}

      <p className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
        <span>
          {refused
            ? `Checked all ${facts.length} facts`
            : `${hits.length} of ${facts.length} facts`}
          {lastMs === null ? '' : `, ${duration(lastMs)} on your device`}.{' '}
          {offline ? 'No connection needed.' : 'Turn off your Wi-Fi and ask again.'}
        </span>
        {offline || kind === 'private' ? null : (
          <button
            type="button"
            onClick={onChat}
            className="inline-flex items-center gap-1 font-medium text-[var(--text-sec)] hover:text-[var(--text)]"
          >
            Full answer in chat
            <ArrowUpRight size={13} className="text-[var(--accent)]" />
          </button>
        )}
      </p>
    </div>
  );
}

function SourceLink({ href, label }: { href: string; label: string }) {
  const className =
    'inline-flex items-center gap-1 font-medium text-[var(--text-sec)] underline decoration-[var(--accent-border)] decoration-2 underline-offset-4 hover:text-[var(--text)]';

  if (!href.startsWith('#')) {
    return (
      <Link href={href} className={className}>
        {label}
        <ArrowUpRight size={12} className="text-[var(--accent)]" />
      </Link>
    );
  }

  return (
    <a
      href={href}
      className={className}
      onClick={(event) => {
        if (showInContext(href)) event.preventDefault();
      }}
    >
      {label}
      <ArrowDownRight size={12} className="text-[var(--accent)]" />
    </a>
  );
}
