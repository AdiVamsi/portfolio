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

type Peek = { fact: number; left: number; top: number; above: boolean };

const PEEK_WIDTH = 264;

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

function pageBox(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left: left + window.scrollX, top: top + window.scrollY, width, height };
}

/* The space the content itself takes up, not the full-width block around it */
function textBox(element: Element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const { left, top, width, height } = range.getBoundingClientRect();
  if (!width || !height) return pageBox(element);
  return { left: left + window.scrollX, top: top + window.scrollY, width, height };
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
  if (status === 'ready') return 'Every dot is a word from this site. Ask, and they come together.';
  if (status === 'limited') return 'Every dot is a word from this site. Keyword search only for now.';
  return 'Every dot is a word from this site. Waking up the search…';
}

export default function HeroMind() {
  const router = useRouter();
  const { status, engine, field, still, wake, lastMs, reportMs } = useMind();
  const offline = useOffline();

  const heroRef = useRef<HTMLElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef(0);
  const peekTimer = useRef(0);
  const demoTimer = useRef(0);
  const touched = useRef(false);

  const [value, setValue] = useState('');
  const [demo, setDemo] = useState<string | null>(null);
  const [demoOver, setDemoOver] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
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
    if (status !== 'ready' || still || !field) return;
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
    wait(2200, () => play(0));

    return () => {
      window.removeEventListener('scroll', stopOnScroll);
      window.clearTimeout(demoTimer.current);
    };
  }, [status, still, field, ask, endDemo]);

  /* ---------- the field ---------- */

  /* Tell the field what it has to flow around */
  const measure = useCallback(() => {
    const hero = heroRef.current;
    const column = columnRef.current;
    if (!field || !hero || !column) return;
    field.setStage(
      pageBox(hero),
      pageBox(column),
      [...hero.querySelectorAll('[data-obstacle]')].map(textBox),
    );
  }, [field]);

  useEffect(() => {
    if (field && glowRef.current && lineRef.current) {
      field.attachBackdrop(glowRef.current, lineRef.current);
    }
  }, [field]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    /* Once the entrance animation has settled */
    const settled = window.setTimeout(measure, 1500);
    return () => {
      observer.disconnect();
      window.clearTimeout(settled);
    };
  }, [measure]);

  useEffect(() => {
    if (!field) return;
    const result = answer?.result;
    field.setRelevance(result?.kind === 'found' ? result.scores : null);
    field.setRefused(result?.kind === 'none' || result?.kind === 'private');
  }, [field, answer]);

  useEffect(() => {
    if (!field || !offline) return;
    field.ripple({ x: window.innerWidth / 2, y: window.scrollY + window.innerHeight * 0.4 });
  }, [field, offline]);

  /* Hand the words of every answer and the open card to the field, so they can fly into place */
  useLayoutEffect(() => {
    const hero = heroRef.current;
    const panel = panelRef.current;
    if (!field || !hero || !panel) return;
    const box = pageBox;

    const collect = () => {
      const card = hero.querySelector('[data-card]');
      measure();
      field.setClear(card ? [box(card)] : []);
      field.assemble(
        [...hero.querySelectorAll<HTMLElement>('[data-answer]')].map((sentence) => {
          const style = getComputedStyle(sentence);
          const line = box(sentence);
          const middle = line.top + line.height / 2;
          const isCard = sentence.closest('[data-card]') !== null;
          return {
            fact: Number(sentence.dataset.answer),
            words: [...sentence.querySelectorAll('[data-word]')].map((word) => {
              const place = box(word);
              return { x: place.left + place.width / 2, y: place.top + place.height / 2 };
            }),
            font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
            ink: style.color,
            /* Cards sit next to their cluster, so they need no thread */
            left: { x: isCard ? line.left : line.left - 14, y: middle },
            right: { x: isCard ? line.left : line.left + line.width + 14, y: middle },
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
  }, [field, answer, peek, measure]);

  const overControl = (target: EventTarget) =>
    target instanceof Element && Boolean(target.closest('a, button, input, form, [data-answer]'));

  const closePeek = useCallback(() => {
    window.clearTimeout(peekTimer.current);
    setPeek(null);
  }, []);

  const point = (event: ReactPointerEvent) => {
    const hero = heroRef.current;
    if (!field || !hero || event.pointerType !== 'mouse') return;
    const reading = answer?.result.hits.map((hit) => factPosition.get(hit.fact.id)) ?? [];
    const near = overControl(event.target)
      ? -1
      : field.factAt({ x: event.pageX, y: event.pageY });
    const found = reading.includes(near) ? -1 : near;
    field.hover(found);
    setPointing(found >= 0);

    if (found === (peek?.fact ?? -1)) {
      window.clearTimeout(peekTimer.current);
      return;
    }
    window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(
      () => {
        if (found < 0) {
          setPeek(null);
          return;
        }
        endDemo();
        const centre = field.centreOf(found);
        const top = centre.y - hero.offsetTop;
        const above = top > hero.clientHeight * 0.6;
        setPeek({
          fact: found,
          left: Math.max(
            12,
            Math.min(hero.clientWidth - PEEK_WIDTH - 12, centre.x - PEEK_WIDTH / 2),
          ),
          top: above ? top - 24 : top + 24,
          above,
        });
      },
      found < 0 ? 180 : 130,
    );
  };

  /* Clicking a cluster asks the question it answers */
  const pick = (event: ReactPointerEvent) => {
    if (!field || overControl(event.target)) return;
    const found = field.factAt({ x: event.pageX, y: event.pageY }, 34);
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
      className="relative z-10 flex min-h-screen justify-center px-4 pb-16 pt-[max(4rem,8.5svh)]"
      style={{ cursor: pointing ? 'pointer' : undefined }}
      onPointerMove={point}
      onPointerLeave={() => {
        field?.hover(-1);
        setPointing(false);
        closePeek();
      }}
      onPointerUp={pick}
    >
      {[glowRef, lineRef].map((ref, index) => (
        <canvas
          key={index}
          ref={ref}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        />
      ))}

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="w-full max-w-2xl text-center"
      >
        <div ref={columnRef}>
          <motion.div variants={item} className="mb-5 flex justify-center">
            <div
              data-obstacle
              className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-[var(--accent-border)] bg-[var(--surface)] shadow-[0_10px_32px_rgba(0,200,150,0.14),var(--shadow-card)] sm:h-28 sm:w-28"
            >
              <Image
                src="/images/adi-profile.png"
                alt="Portrait of Adi"
                fill
                priority
                sizes="(min-width: 640px) 7rem, 6rem"
                className="scale-[1.32] object-cover"
                style={{ objectPosition: 'center 40%' }}
              />
            </div>
          </motion.div>

          <motion.h1
            variants={item}
            data-obstacle
            className="mb-2 text-3xl font-bold tracking-tight text-[var(--text)] sm:text-5xl"
          >
            Hey, I&apos;m Adi
          </motion.h1>

          <motion.p
            variants={item}
            data-obstacle
            className="mx-auto max-w-[20rem] text-[13px] font-medium leading-6 text-[var(--text-muted)] sm:max-w-2xl sm:text-base sm:leading-7"
          >
            Generative AI Engineer | RAG, AI Agents &amp; LLM Evaluation | Python, FastAPI, AWS
          </motion.p>

          <motion.form
            variants={item}
            onSubmit={submit}
            role="search"
            data-obstacle
            className="mx-auto mt-7 flex w-full items-center gap-2 rounded-2xl border border-[var(--border-accent)] bg-white/90 px-4 py-3 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] focus-within:border-[var(--accent-border)] focus-within:shadow-[0_0_0_4px_var(--accent-dim),var(--shadow-card)]"
          >
            <input
              type="text"
              value={value}
              onChange={(event) => change(event.target.value)}
              onFocus={() => {
                endDemo();
                wake();
              }}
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
            data-obstacle
            className="mt-3 flex min-h-5 items-center justify-center gap-2 text-xs leading-5 text-[var(--text-muted)]"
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
            data-obstacle
            className="mt-4 flex flex-wrap justify-center gap-2"
          >
            {NAV_ITEMS.map(({ label, icon: Icon, question, color }) => (
              <button
                key={label}
                type="button"
                onClick={() => goToChat(question)}
                className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-white/85 px-3.5 py-1.5 text-sm font-medium text-[var(--text-sec)] shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5"
              >
                <Icon size={14} style={{ color }} />
                {label}
              </button>
            ))}
          </motion.div>
        </div>

        <div className="mt-6 min-h-[20rem]">
          {answer ? (
            <Answers
              panelRef={panelRef}
              result={answer.result}
              question={answer.question}
              offline={offline}
              lastMs={lastMs}
              onChat={() => goToChat(answer.question)}
            />
          ) : (
            <motion.div variants={item} data-obstacle>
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
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white/85 px-4 py-2 text-sm font-medium text-[var(--text-sec)] transition-opacity hover:opacity-80"
                >
                  See featured projects
                  <ArrowDownRight size={15} className="text-[var(--accent)]" />
                </a>
              </div>
              <p className="mt-6 text-xs text-[var(--text-muted)]">
                {facts.length} facts, {totalWords.toLocaleString('en-US')} words, one per dot.{' '}
                <span className="hidden [@media(hover:hover)]:inline">
                  Point at a cluster to read it.
                </span>
                <span className="[@media(hover:hover)]:hidden">Tap a cluster to ask it.</span>
              </p>
              <div ref={panelRef} />
            </motion.div>
          )}
        </div>
      </motion.div>

      {peek ? <PeekCard peek={peek} /> : null}

      <p role="status" className="sr-only">
        {answer?.settled && demo === null ? spoken(answer.result) : ''}
      </p>
    </section>
  );
}

/* One fact, read in place */
function PeekCard({ peek }: { peek: Peek }) {
  const fact = facts[peek.fact];
  return (
    <div
      key={fact.id}
      data-card
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 rounded-2xl border border-[var(--accent-border)] bg-white p-4 text-left shadow-[var(--shadow-hover)] ${
        peek.above ? '-translate-y-full' : ''
      }`}
      style={{ left: peek.left, top: peek.top, width: PEEK_WIDTH }}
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
    <div
      ref={panelRef}
      data-obstacle
      className="mx-auto max-w-[38rem] text-left"
    >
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
