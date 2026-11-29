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
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  CornerDownLeft,
  Layers,
  Mail,
  PartyPopper,
  User,
  UserSearch,
  WifiOff,
  X,
} from 'lucide-react';
import { contact } from '@/lib/contact';
import { displayWords, facts, groupOf } from '@/lib/evidence';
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

/* Typed into the empty box as examples. Enter asks the one showing. */
const EXAMPLES = [
  'do you know Kubernetes?',
  'what if two sources disagree?',
  'why AI?',
  'can you play the violin?',
];

type Asked = { id: number; question: string; result: SearchResult };

/* A fact being read from the dial: where its card hangs and which way it points */
type Peek = { fact: number; x: number; y: number; nx: number; ny: number };

const factPosition = new Map(facts.map((fact, index) => [fact.id, index]));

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

const techName = (name: string) =>
  /[A-Z]/.test(name) ? name : name.charAt(0).toUpperCase() + name.slice(1);

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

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

/* One sentence for screen readers */
function spoken({ kind, hits, missing }: SearchResult): string {
  if (kind === 'private') return 'That one is better asked directly.';
  if (kind === 'none') {
    return missing.length
      ? `${list(missing.map(techName))} is not mentioned on this site.`
      : 'No evidence for that on this site.';
  }
  return hits.map(({ fact }) => fact.text).join(' ');
}

function statusLine(status: MindStatus, offline: boolean): string {
  if (offline && (status === 'ready' || status === 'keywords')) {
    return 'You’re offline, and it still works. Ask me something.';
  }
  if (status === 'limited') return 'Every line is a word from this site. Keyword search only for now.';
  return 'Every line is a word from this site.';
}

/* Let a copy fade while the real thing is already gone */
function vanish(node: HTMLElement | null, frames: Keyframe[], duration: number) {
  const parent = node?.closest('.mind-hero');
  if (!node || !parent) return;
  const { left, top, width, height } = node.getBoundingClientRect();
  const ghost = node.cloneNode(true) as HTMLElement;
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    position: 'fixed',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    margin: '0',
    textAlign: 'center',
    pointerEvents: 'none',
  });
  parent.append(ghost);
  ghost
    .animate(frames, { duration, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' })
    .finished.finally(() => ghost.remove());
}

export default function HeroMind() {
  const router = useRouter();
  const { status, engine, dial, still, wake } = useMind();
  const offline = useOffline();

  const heroRef = useRef<HTMLElement>(null);
  const largeRef = useRef<HTMLDivElement>(null);
  const smallRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const restRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<HTMLSpanElement>(null);
  const stationRef = useRef<HTMLParagraphElement>(null);
  const sectionRef = useRef<HTMLParagraphElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const peekTimer = useRef(0);
  const asks = useRef(0);
  const places = useRef(new Map<string, DOMRect>());
  const turnFrom = useRef<{ x: number; moved: boolean } | null>(null);

  const [value, setValue] = useState('');
  const [example, setExample] = useState({ typed: '', whole: '' });
  const [asked, setAsked] = useState<Asked | null>(null);
  /* Sent before the search had loaded */
  const [waiting, setWaiting] = useState('');
  const [turning, setTurning] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pointing, setPointing] = useState(false);
  const [peek, setPeek] = useState<Peek | null>(null);

  const answering = asked !== null || turning;

  /* ---------- asking ---------- */

  /* Remember where the moving parts are, so they can glide to their new places */
  const remember = useCallback(() => {
    for (const element of heroRef.current?.querySelectorAll<HTMLElement>('[data-glide]') ?? []) {
      places.current.set(element.dataset.glide ?? '', element.getBoundingClientRect());
    }
  }, []);

  const show = useCallback(
    (question: string, result: SearchResult) => {
      window.clearTimeout(peekTimer.current);
      setPeek(null);
      remember();
      if (!still && !heroRef.current?.matches('[data-mode="answer"]')) {
        /* The view passes through the introduction on its way into the dial */
        const through = [
          { opacity: 1, transform: 'none', filter: 'none' },
          { opacity: 0, transform: 'scale(1.16)', filter: 'blur(3px)' },
        ];
        vanish(introRef.current, through, 420);
        vanish(restRef.current, [{ opacity: 1 }, { opacity: 0 }], 220);
      }
      asks.current += 1;
      setAsked({ id: asks.current, question, result });
      setTurning(false);
      if (window.scrollY > 30) window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    },
    [remember, still],
  );

  const ask = useCallback(
    (text: string) => {
      const question = text.trim();
      if (!question) return;
      wake();
      if (!engine) {
        setWaiting(question);
        return;
      }
      const result = engine.search(question);
      if (result.kind === 'empty') return;
      setValue('');
      setWaiting('');
      setExample({ typed: '', whole: '' });
      show(question, result);
      /* Put the phone keyboard away so the answer can be seen. Elsewhere, stay ready to type. */
      if (window.matchMedia('(hover: none)').matches) inputRef.current?.blur();
      else inputRef.current?.focus({ preventScroll: true });
    },
    [engine, show, wake],
  );

  /* Sent before the search was ready: answer as soon as it is */
  useEffect(() => {
    if (!waiting || !engine) return;
    const handle = window.setTimeout(() => ask(waiting), 0);
    return () => window.clearTimeout(handle);
  }, [waiting, engine, ask]);

  const dismiss = useCallback(() => {
    remember();
    setAsked(null);
    setTurning(false);
    setValue('');
  }, [remember]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(value || example.whole);
  };

  const change = (text: string) => {
    wake();
    if (text !== value) dial?.tap();
    setValue(text);
    setExample({ typed: '', whole: '' });
  };

  const goToChat = (question: string) => {
    router.push(`/chat?q=${encodeURIComponent(question)}`);
  };

  /* Escape leaves the answer */
  useEffect(() => {
    if (!answering) return;
    const leave = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [answering, dismiss]);

  /* ---------- examples ---------- */

  const idle = !still && !answering && !focused && value === '' && status !== 'waking';

  useEffect(() => {
    if (!idle || asks.current > 0) return;
    let timer = 0;
    const wait = (ms: number, next: () => void) => {
      timer = window.setTimeout(next, ms);
    };
    const play = (index: number) => {
      if (index >= EXAMPLES.length) {
        setExample({ typed: '', whole: '' });
        return;
      }
      const whole = EXAMPLES[index];
      const type = (length: number) => {
        setExample({ typed: whole.slice(0, length), whole });
        dial?.tap();
        if (length < whole.length) wait(46 + Math.random() * 60, () => type(length + 1));
        else wait(3000, () => erase(length));
      };
      const erase = (length: number) => {
        setExample({ typed: whole.slice(0, length), whole: length ? whole : '' });
        if (length) wait(18, () => erase(length - 1));
        else wait(700, () => play(index + 1));
      };
      type(1);
    };
    wait(2600, () => play(0));
    return () => window.clearTimeout(timer);
  }, [idle, dial]);

  /* ---------- the dial ---------- */

  /* Tell the dial where its circle, its needle and the question box are, live */
  useEffect(() => {
    if (!dial) return;
    let circle = { x: 0, y: 0, r: 0 };
    /* Until an answer has been laid out, the needle is where the stylesheet would put it */
    let needle: { x: number; y: number } | null = null;
    let speaker = { x: 0, y: 0 };
    let box = { left: 0, top: 0, width: 0, height: 0 };
    dial.setStage(() => {
      const anchor = [largeRef.current, smallRef.current].find((element) => element?.offsetWidth);
      const scroll = window.scrollY;
      if (anchor) {
        const { left, top, width } = anchor.getBoundingClientRect();
        circle = { x: left + width / 2, y: top + width / 2 + scroll, r: width / 2 };
      }
      if (needleRef.current) {
        const { left, top, width } = needleRef.current.getBoundingClientRect();
        needle = { x: left + width / 2, y: top + scroll };
      }
      const portrait = heroRef.current?.querySelector('[data-glide="portrait"]');
      if (portrait) {
        const { left, top, width, height } = portrait.getBoundingClientRect();
        speaker = { x: left + width / 2, y: top + height / 2 };
      }
      const form = inputRef.current?.form;
      if (form) {
        const { left, top, width, height } = form.getBoundingClientRect();
        box = { left, top, width, height };
      }
      const { x, y } = needle ?? {
        x: window.innerWidth / 2,
        y: Math.min(126, Math.max(94, window.innerHeight * 0.134)),
      };
      return {
        circle: { ...circle, y: circle.y - scroll },
        needle: { x, y: y - scroll },
        speaker,
        box,
      };
    });
  }, [dial]);

  /* The needle gives a little when the dial stops */
  useEffect(() => {
    if (still) return;
    dial?.setArriving(() => {
      const portrait = heroRef.current?.querySelector('.mind-speaker');
      needleRef.current?.animate(
        [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.55)' }, { transform: 'scaleY(1)' }],
        { duration: 420, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' },
      );
      portrait?.animate(
        [
          { transform: 'none', boxShadow: '0 0 0 0 rgba(0, 200, 150, 0.45)' },
          { transform: 'scale(1.07)', offset: 0.3 },
          { transform: 'none', boxShadow: '0 0 0 22px rgba(0, 200, 150, 0)' },
        ],
        { duration: 780, easing: 'ease-out' },
      );
    });
  }, [dial, still]);

  useEffect(() => {
    if (offline) dial?.ripple();
  }, [dial, offline]);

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

  /* Glide between the two layouts instead of jumping */
  useLayoutEffect(() => {
    const hero = heroRef.current;
    if (hero && !still) {
      for (const element of hero.querySelectorAll<HTMLElement>('[data-glide]')) {
        const before = places.current.get(element.dataset.glide ?? '');
        if (!before || element.dataset.glide === 'question') continue;
        const { left, top, width } = element.getBoundingClientRect();
        const x = before.left + before.width / 2 - (left + width / 2);
        const y = before.top - top;
        if (Math.abs(x) + Math.abs(y) < 1) continue;
        const size = element.dataset.glide === 'portrait' ? before.width / width : 1;
        element.animate(
          [
            { transform: `translate(${x}px, ${y}px) scale(${size})`, transformOrigin: 'top' },
            { transform: 'none', transformOrigin: 'top' },
          ],
          { duration: 860, easing: 'cubic-bezier(0.5, 0, 0.12, 1)' },
        );
      }

      /* The question lifts out of the box it was typed in */
      const typed = places.current.get('form');
      const question = hero.querySelector<HTMLElement>('[data-glide="question"]');
      if (typed && question && asked?.question) {
        const { left, top } = question.getBoundingClientRect();
        const x = typed.left + 17 - left;
        const y = typed.top + 15 - top;
        question.animate(
          [
            {
              transform: `translate(${x}px, ${y}px) scale(1.12)`,
              color: 'var(--text)',
              transformOrigin: 'left',
            },
            { transform: 'none', transformOrigin: 'left' },
          ],
          { duration: 680, easing: 'cubic-bezier(0.5, 0, 0.12, 1)' },
        );
      }
    }
    places.current.clear();
  }, [answering, asked, still]);

  /* Turn the dial to the answer */
  useEffect(() => {
    if (!dial) return;
    if (asked) {
      const { kind, hits, scores } = asked.result;
      const main = hits[0] ? (factPosition.get(hits[0].fact.id) ?? null) : null;
      dial.hover(-1);
      dial.setRelevance(kind === 'found' ? scores : null);
      if (asked.question || main === null) dial.dive(main);
    } else if (!turning) {
      dial.setRelevance(null);
      dial.surface();
    }
  }, [dial, asked, turning]);

  /* Hand the words of the answer and the open card to the dial, so they can fly into place */
  useLayoutEffect(() => {
    const hero = heroRef.current;
    if (!dial || !hero) return;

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

      dial.assemble(
        asked?.id ?? null,
        [...hero.querySelectorAll<HTMLElement>('[data-answer]')].map((sentence) => {
          const style = getComputedStyle(sentence);
          return {
            fact: Number(sentence.dataset.answer),
            words: [...sentence.querySelectorAll('[data-word]')].map((word) => {
              const { left, top, width, height } = word.getBoundingClientRect();
              return {
                x: left + window.scrollX + width / 2,
                y: top + window.scrollY + height / 2,
              };
            }),
            font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
            size: parseFloat(style.fontSize),
            spacing: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing,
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
    let width = hero.clientWidth;
    const observer = new ResizeObserver(() => {
      if (hero.clientWidth === width) return;
      width = hero.clientWidth;
      collect();
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, [dial, asked, peek]);

  /* ---------- pointing at the circle ---------- */

  const overControl = (target: EventTarget) =>
    target instanceof Element && Boolean(target.closest('a, button, input, form, [data-answer]'));

  const closePeek = useCallback(() => {
    window.clearTimeout(peekTimer.current);
    setPeek(null);
  }, []);

  const point = (event: ReactPointerEvent) => {
    if (!dial || answering || event.pointerType !== 'mouse') return;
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
        setPeek(place ? { fact: found, ...place } : null);
      },
      found < 0 ? 180 : 110,
    );
  };

  /* Clicking a fact on the circle asks the question it answers */
  const pick = (event: ReactPointerEvent) => {
    if (!dial || answering || overControl(event.target)) return;
    const found = dial.factAt({ x: event.clientX, y: event.clientY }, 22);
    if (found < 0) return;
    setPointing(false);
    ask(questionsFor[facts[found].id]?.[0] ?? facts[found].label);
  };

  /* ---------- turning by hand ---------- */

  const read = useCallback(
    (f: number) => {
      const fact = facts[f];
      const scores = facts.map((_, index) => (index === f ? 1 : 0));
      const heat = displayWords(fact.text).map(() => 0);
      show('', {
        kind: 'found',
        hits: [{ fact, score: 1, heat }],
        missing: [],
        unsupported: [],
        scores,
      });
    },
    [show],
  );

  const shownFact = asked?.result.hits[0]
    ? (factPosition.get(asked.result.hits[0].fact.id) ?? 0)
    : 0;

  const turnStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dial || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    turnFrom.current = { x: event.clientX, moved: false };
  };

  const turnMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const from = turnFrom.current;
    if (!dial || !from) return;
    const dx = event.clientX - from.x;
    if (!from.moved) {
      if (Math.abs(dx) < 4) return;
      from.moved = true;
      dial.setPassing((f) => {
        if (stationRef.current) stationRef.current.textContent = facts[f].label;
        if (sectionRef.current) sectionRef.current.textContent = groupOf(facts[f]);
        navigator.vibrate?.(3);
      });
      flushSync(() => {
        setTurning(true);
        setAsked(null);
      });
      dial.setRelevance(null);
      dial.grab();
    }
    from.x = event.clientX;
    dial.drag(dx);
  };

  const turnEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const from = turnFrom.current;
    turnFrom.current = null;
    if (!dial || !from) return;
    if (from.moved) read(dial.letGo());
    else {
      const near = dial.factNear({ x: event.clientX, y: event.clientY });
      if (near >= 0 && near !== shownFact) {
        dial.turnTo(near);
        read(near);
      }
    }
  };

  const turnKey = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!dial || !step) return;
    event.preventDefault();
    const next = dial.neighbour(shownFact, step);
    dial.turnTo(next);
    read(next);
  };

  /* ---------- page ---------- */

  const placeholder = waiting
    ? waiting
    : answering
      ? 'Ask something else, or turn the dial'
      : example.typed
        ? `${focused ? example.whole : example.typed}${focused ? '' : '▏'}`
        : 'Ask me anything…';
  const ready = Boolean(value.trim() || example.whole);
  const refused = asked !== null && !asked.result.hits.length;

  return (
    <section
      ref={heroRef}
      data-mode={answering ? 'answer' : 'rest'}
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

      {answering ? (
        <div
          role="slider"
          tabIndex={0}
          aria-label="Turn the dial to read more"
          aria-valuemin={1}
          aria-valuemax={facts.length}
          aria-valuenow={dial ? dial.positionOf(shownFact) : 1}
          aria-valuetext={refused ? 'Nothing found' : facts[shownFact].label}
          className="mind-turn"
          onPointerDown={turnStart}
          onPointerMove={turnMove}
          onPointerUp={turnEnd}
          onPointerCancel={turnEnd}
          onKeyDown={turnKey}
        />
      ) : null}

      <motion.div variants={container} initial="hidden" animate="show" className="mind-column">
        {answering ? (
          <div className="mind-stage">
            <span ref={needleRef} aria-hidden="true" className="mind-needle" />
            <button
              type="button"
              onClick={dismiss}
              aria-label="Back to the start"
              data-glide="portrait"
              className="mind-speaker"
            >
              <Portrait />
            </button>
            {asked ? (
              <Answer
                key={asked.id}
                asked={asked}
                offline={offline}
                onClear={dismiss}
                onPoint={(f) => dial?.turnTo(f)}
                onTouch={(f, word) => dial?.touch(f, word)}
              />
            ) : (
              <div aria-hidden="true" className="mind-reply">
                <p ref={sectionRef} className="mind-question" />
                <p ref={stationRef} className="mind-station" />
              </div>
            )}
          </div>
        ) : (
          <div className="mind-intro">
            <div ref={smallRef} aria-hidden="true" className="mind-dial-small" />
            <motion.div variants={item} className="mb-4 flex justify-center">
              <div
                data-glide="portrait"
                className="mind-portrait shadow-[0_10px_32px_rgba(0,200,150,0.14),var(--shadow-card)]"
              >
                <Portrait />
              </div>
            </motion.div>

            <div ref={introRef}>
              <motion.h1
                variants={item}
                className="mind-name mb-2 text-3xl font-bold tracking-tight text-[var(--text)] lg:text-5xl"
              >
                Hey, I&apos;m Adi
              </motion.h1>

              <motion.p
                variants={item}
                className="mind-title mx-auto max-w-[15.5rem] text-balance text-sm font-medium leading-6 text-[var(--text-sec)] lg:max-w-md lg:text-lg lg:leading-8"
              >
                {contact.headline}
              </motion.p>
              <motion.p
                variants={item}
                className="mind-place mt-1 text-xs leading-5 text-[var(--text-muted)] lg:mt-1.5 lg:text-sm"
              >
                {contact.place}
              </motion.p>
            </div>
          </div>
        )}

        <motion.form variants={item} onSubmit={submit} role="search" className="mind-form">
          <div data-glide="form" className="mind-box">
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(event) => change(event.target.value)}
              onFocus={() => {
                wake();
                closePeek();
                setFocused(true);
              }}
              onBlur={() => setFocused(false)}
              placeholder={placeholder}
              aria-label="Ask about my work"
              autoComplete="off"
              enterKeyHint="send"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-[15px] text-[var(--text)] caret-[var(--accent)] outline-none placeholder:text-[var(--text-muted)] sm:text-base"
              suppressHydrationWarning
            />
            <button type="submit" disabled={!ready} aria-label="Ask" className="mind-send">
              <span className="mind-send__label">Enter</span>
              <CornerDownLeft size={15} />
            </button>
          </div>
        </motion.form>

        {answering ? (
          <p className="mind-foot">
            {offline || !asked?.question ? null : (
              <button type="button" onClick={() => goToChat(asked.question)}>
                Continue in chat
                <ArrowUpRight size={13} className="text-[var(--accent)]" />
              </button>
            )}
            <button type="button" onClick={dismiss}>
              Back to the start
            </button>
          </p>
        ) : (
          <div ref={restRef}>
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
              className="mind-nav mt-4 flex flex-wrap justify-center gap-2"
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

            <motion.div
              variants={item}
              className="mind-lower mt-5 flex flex-wrap justify-center gap-3"
            >
              <button
                type="button"
                onClick={() =>
                  goToChat('Walk me through your best AI projects and what each one proves')
                }
                className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent-dim)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-opacity hover:opacity-80"
              >
                Chat with me
              </button>
              <a
                href="#projects"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-sec)] transition-opacity hover:opacity-80"
              >
                See my work
                <ArrowDownRight size={15} className="text-[var(--accent)]" />
              </a>
            </motion.div>
          </div>
        )}
      </motion.div>

      {peek && !answering ? <PeekCard peek={peek} /> : null}

      <p role="status" className="sr-only">
        {asked ? spoken(asked.result) : ''}
      </p>
    </section>
  );
}

function Portrait() {
  return (
    <Image
      src="/images/adi-profile.png"
      alt="Portrait of Adi"
      fill
      priority
      sizes="(min-width: 640px) 6rem, 5rem"
      className="scale-[1.32] object-cover"
      style={{ objectPosition: 'center 40%' }}
    />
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
      <p className="mt-1.5 text-[13px] font-medium leading-5 text-[var(--text-sec)]">{fact.text}</p>
      <p className="mt-2 text-[11px] text-[var(--text-muted)]">{fact.source}</p>
    </div>
  );
}

function Words({ text, heat }: { text: string; heat: number[] }) {
  return displayWords(text).map((word, index) => (
    <span key={`${word}-${index}`}>
      <span
        data-word
        className={`mind-word ${(heat[index] ?? 0) >= 0.5 ? 'mind-word--lit' : ''}`}
        style={{ '--heat': heat[index]?.toFixed(2) ?? 0, '--order': index } as CSSProperties}
      >
        {word}
      </span>{' '}
    </span>
  ));
}

const lengthOf = (text: string) => {
  const { length } = displayWords(text);
  return length <= 12 ? 'short' : length <= 21 ? 'medium' : 'long';
};

function Answer({
  asked,
  offline,
  onClear,
  onPoint,
  onTouch,
}: {
  asked: Asked;
  offline: boolean;
  onClear: () => void;
  onPoint: (fact: number) => void;
  onTouch: (fact: number, word: number) => void;
}) {
  const { question, result } = asked;
  const { kind, hits, missing, unsupported } = result;
  const refused = kind === 'none' || kind === 'private';
  const absent = list(missing.map(techName));
  const [main, ...others] = hits;
  const lookedAt = useRef(-1);
  const positionOf = (id: string) => factPosition.get(id) ?? 0;
  const mail = `mailto:${contact.email}?subject=${encodeURIComponent(
    'A question from your portfolio',
  )}&body=${encodeURIComponent(question)}`;

  /* Only a pointer that really moves counts. Text arriving under a resting one does not. */
  const moved = (event: ReactPointerEvent) =>
    event.pointerType === 'mouse' && (event.movementX !== 0 || event.movementY !== 0);

  /* Turn the dial to the line being pointed at */
  const lookAt = (event: ReactPointerEvent<HTMLLIElement>, fact: number) => {
    const landed = event.currentTarget.querySelector('[data-state="landed"]');
    if (!landed || lookedAt.current === fact || !moved(event)) return;
    lookedAt.current = fact;
    onPoint(fact);
  };

  const lookBack = (fact: number) => {
    if (lookedAt.current < 0) return;
    lookedAt.current = -1;
    onPoint(fact);
  };

  const touchWord = (event: ReactPointerEvent<HTMLParagraphElement>, fact: number) => {
    const word = event.target instanceof Element ? event.target.closest('[data-word]') : null;
    if (!word || event.currentTarget.dataset.state !== 'landed') return;
    onTouch(fact, [...event.currentTarget.querySelectorAll('[data-word]')].indexOf(word));
  };

  return (
    <div className="mind-reply">
      <p data-glide="question" className="mind-question">
        {question || main?.fact.label}
        <button type="button" onClick={onClear} aria-label="Clear this answer">
          <X size={13} />
        </button>
      </p>

      {refused ? (
        <div className="mind-refusal">
          <p className="mind-main" data-length="medium">
            {kind === 'private'
              ? 'That one is better asked directly.'
              : absent
                ? `${absent} isn’t mentioned anywhere on this site.`
                : 'I don’t have evidence for that, so I won’t guess.'}
          </p>
          {kind === 'none' && !absent && unsupported.length ? (
            <p className="mind-aside">
              Nothing on this site backs up “{unsupported.slice(0, 3).join('”, “')}”.
            </p>
          ) : null}
          {offline ? null : (
            <a href={mail} className="mind-mail">
              <Mail size={15} className="text-[var(--accent)]" />
              Ask the real Adi
            </a>
          )}
        </div>
      ) : (
        <>
          {absent ? (
            <p className="mind-aside">
              {absent} isn’t mentioned anywhere on this site. The closest things I can back up:
            </p>
          ) : null}
          <p
            data-answer={positionOf(main.fact.id)}
            data-length={lengthOf(main.fact.text)}
            className="mind-answer mind-main"
            onPointerMove={(event) => touchWord(event, positionOf(main.fact.id))}
            onPointerLeave={() => onTouch(-1, 0)}
          >
            <Words text={main.fact.text} heat={main.heat} />
          </p>
          <p className="mind-source">
            <SourceLink href={main.fact.href} label={main.fact.source} />
          </p>

          {others.length ? (
            <ol className="mind-others" data-count={others.length}>
              {others.map(({ fact, heat }) => (
                <li
                  key={fact.id}
                  onPointerMove={(event) => lookAt(event, positionOf(fact.id))}
                  onPointerLeave={() => lookBack(positionOf(main.fact.id))}
                >
                  <p
                    data-answer={positionOf(fact.id)}
                    className="mind-answer mind-other"
                    onPointerMove={(event) => touchWord(event, positionOf(fact.id))}
                    onPointerLeave={() => onTouch(-1, 0)}
                  >
                    <Words text={fact.text} heat={heat} />
                  </p>
                  <p className="mind-source">
                    <SourceLink href={fact.href} label={fact.source} />
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
        </>
      )}
    </div>
  );
}

function SourceLink({ href, label }: { href: string; label: string }) {
  const className =
    'inline-flex items-center gap-1 font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]';

  if (!href.startsWith('#')) {
    return (
      <Link href={href} className={className}>
        {label}
        <ArrowUpRight size={13} className="text-[var(--accent)]" />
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
      <ArrowDownRight size={13} className="text-[var(--accent)]" />
    </a>
  );
}
