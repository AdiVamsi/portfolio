/*
 * The dial: one line of words that reshapes itself.
 *
 * Every tick is one word of one fact. The page opens close up, where the words can be read, and
 * pulls back until they are ticks in a circle around the introduction. Ask something and the view
 * dives in again, the dial turns until the answer is under the needle, and its words drop off the
 * line into a sentence. On scroll the line flattens into a ruler that marks what is being read.
 * Plain canvas, no React.
 */

export type Point = { x: number; y: number };

export type Box = { left: number; top: number; width: number; height: number };

export type DialFact = { words: string[]; group: string; project?: string };

/* Where things are, in viewport pixels: the circle, the tip of the needle, the portrait the
 * words come from, and the question box */
export type Stage = {
  circle: { x: number; y: number; r: number };
  needle: Point;
  speaker: Point;
  box: Box;
};

export type Assembly = {
  fact: number;
  /* Centre of each word in page pixels, in reading order */
  words: Point[];
  font: string;
  size: number;
  spacing: string;
  ink: string;
  onTakeoff: () => void;
  onLanded: () => void;
};

/* A project pipeline near the screen, in viewport pixels */
export type Flow = { project: string; nodes: Point[] };

type Landing = Assembly & {
  order: number;
  since: number;
  launched: number | null;
  landed: boolean;
};

type Comet = { word: string; along: number; speed: number; node: number };

/* The line, described from the point under the needle outwards */
type Line = {
  x: number;
  y: number;
  bend: number;
  /* Pixels per word under the needle, and far from it */
  near: number;
  far: number;
  /* How far the view has dived in, and how far the line has flattened */
  dive: number;
  flat: number;
};

type Pose = { x: number; y: number; nx: number; ny: number; lens: number };

const TICK = 0;
const FLY = 1;
const HOME = 2;

const MINT = [0, 200, 150];
const INK = [10, 10, 10];
/* Resting ticks. Light enough that blending into mint stays clean. */
const REST = [178, 187, 184];

const STRENGTHS = 10;
const RULER_Y = 19;
const SECONDS_PER_TURN = 60;
const DIVE_SECONDS = 0.85;
const RISE_SECONDS = 0.8;
/* The opening: a moment close up, then out to the circle */
const OPENING_PAUSE = 0.8;
const OPENING_SECONDS = 1.5;
const TAP_SECONDS = 0.85;
/* Longest wait for the dial before an answer is simply shown */
const PATIENCE = 2.6;

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/* Between two sizes, in proportion */
const scale = (a: number, b: number, t: number) => a ** (1 - t) * b ** t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const settle = (t: number) => 1 - (1 - t) ** 3;
const gentle = (t: number) => t * t * (3 - 2 * t);
/* Swings a little past the end and comes back */
const swing = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const rgba = (rgb: number[], alpha: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
const between = (a: number[], b: number[], t: number) =>
  a.map((value, i) => Math.round(mix(value, b[i], t)));

/* Shortest way round between two positions on a closed line */
const apart = (a: number, b: number) => {
  const d = Math.abs(a - b) % 1;
  return d > 0.5 ? 1 - d : d;
};

const letters = (word: string) => word.replace(/[^a-z-]/gi, '');

export class MindDial {
  private readonly context: CanvasRenderingContext2D;
  private readonly facts: DialFact[];
  private readonly still: boolean;

  private width = 0;
  private height = 0;
  private density = 1;

  /* One entry per word */
  private readonly count: number;
  private readonly first: number[];
  private readonly fact: Uint16Array;
  private readonly word: string[];
  private readonly u: Float32Array;
  private readonly size: Float32Array;
  private readonly mode: Uint8Array;
  /* A flight: where it starts, how it is turned and sized, when, and for how long */
  private readonly startX: Float32Array;
  private readonly startY: Float32Array;
  private readonly startAngle: Float32Array;
  private readonly startSize: Float32Array;
  private readonly startTime: Float32Array;
  private readonly duration: Float32Array;

  /* One entry per fact */
  private readonly from: Float32Array;
  private readonly until: Float32Array;
  private readonly heat: Float32Array;
  private readonly goalHeat: Float32Array;
  private readonly lift: Float32Array;
  private readonly goalLift: Float32Array;
  private readonly read: Float32Array;
  private readonly goalRead: Float32Array;
  private readonly chosen: Float32Array;
  private readonly goalChosen: Float32Array;

  private readonly groups: Array<{ name: string; from: number; until: number; read: number }> = [];
  /* Facts in the order they run round the dial */
  private readonly sequence: number[] = [];
  /* Length of the whole line, counted in words */
  private readonly span: number;

  private readonly landings = new Map<number, Landing>();
  private readonly leaving = new Map<number, Landing>();
  private answerKey: number | null = null;

  private stage: () => Stage | null = () => null;
  private flows: () => Flow[] = () => [];
  private passing: (fact: number) => void = () => {};
  private arriving: () => void = () => {};
  private now: Stage | null = null;
  private readonly line: Line = { x: 0, y: 0, bend: 0, near: 1, far: 1, dive: 0, flat: 0 };
  private readonly spot: Pose = { x: 0, y: 0, nx: 0, ny: -1, lens: 0 };

  /* Words under the needle: how far apart, how large, and how many */
  private near = 14;
  private far = 4.2;
  private lens = 30;
  private print = 10.5;
  private reach = 1300;

  /* Seconds into the opening, or null once it is over */
  private opening: number | null = null;
  private openingTurn = 0.5;
  private zoom = 0;
  private goalZoom = 0;
  /* The place on the line that is under the needle, in turns */
  private turn = 0.5;
  private goalTurn = 0.5;
  private spin = 0;
  private held = false;
  private heldAt = 0;
  private passed = -1;

  private unroll = 0;
  private flat = 0;
  private goalFlat = 0;
  private asked = 0;
  private goalAsked = 0;
  private drawn = 0;
  private wave: number | null = null;
  private taps: number[] = [];
  private pointer: Point | null = null;
  private hovered = -1;
  /* The word of an answer under the pointer */
  private touched = -1;
  private clear: Box[] = [];

  private spokenFact = -1;
  private spokenWord = '';
  private spokenSince = 0;

  private readonly comets = new Map<string, Comet[]>();
  private readonly pulses = new Map<string, number[]>();

  private family = 'sans-serif';
  private readonly baseline = new Map<string, number>();
  private handle = 0;
  private last = 0;
  private time = 0;
  private odd = false;
  private lastActive = 0;
  private lastScroll = -1;
  private dirty = true;
  private painted = false;
  private flying = 0;

  constructor(
    canvas: HTMLCanvasElement,
    facts: DialFact[],
    options: { still: boolean; order: string[]; opening: number },
  ) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable');
    this.context = context;
    this.facts = facts;
    this.still = options.still;

    const total = facts.reduce((sum, item) => sum + item.words.length, 0);
    const floats = () => new Float32Array(total);
    const perFact = () => new Float32Array(facts.length);
    this.count = total;
    this.fact = new Uint16Array(total);
    this.word = new Array<string>(total);
    this.first = new Array<number>(facts.length).fill(0);
    this.mode = new Uint8Array(total);
    [this.u, this.size] = [floats(), floats()];
    [this.startX, this.startY, this.startAngle] = [floats(), floats(), floats()];
    [this.startSize, this.startTime, this.duration] = [floats(), floats(), floats()];
    [this.from, this.until] = [perFact(), perFact()];
    [this.heat, this.goalHeat] = [perFact(), perFact()];
    [this.lift, this.goalLift] = [perFact(), perFact()];
    [this.read, this.goalRead] = [perFact(), perFact()];
    [this.chosen, this.goalChosen] = [perFact(), perFact()];

    /* Words keep their place in the arrays by fact; the order round the dial is by group */
    let next = 0;
    facts.forEach((item, f) => {
      this.first[f] = next;
      item.words.forEach((word, position) => {
        this.fact[next + position] = f;
        this.word[next + position] = word;
        this.size[next + position] = 3.5 + Math.min(13, letters(word).length) * 0.92;
      });
      next += item.words.length;
    });

    const BETWEEN_FACTS = 1.6;
    const BETWEEN_GROUPS = 9;
    const sequence = options.order.map((name) => ({
      name,
      members: facts.map((_, f) => f).filter((f) => facts[f].group === name),
    }));
    this.span = sequence.reduce(
      (sum, { members }) =>
        sum +
        BETWEEN_GROUPS +
        members.reduce((inner, f) => inner + facts[f].words.length + BETWEEN_FACTS, 0),
      0,
    );
    let at = BETWEEN_GROUPS / 2;
    for (const { name, members } of sequence) {
      const start = at / this.span;
      for (const f of members) {
        this.sequence.push(f);
        this.from[f] = at / this.span;
        for (let k = 0; k < facts[f].words.length; k++) {
          this.u[this.first[f] + k] = (at + 0.5) / this.span;
          at += 1;
        }
        this.until[f] = at / this.span;
        at += BETWEEN_FACTS;
      }
      this.groups.push({ name, from: start, until: at / this.span, read: 0 });
      at += BETWEEN_GROUPS;
    }

    if (!this.still) {
      this.opening = 0;
      this.openingTurn = this.middle(options.opening);
      this.turn = this.openingTurn;
      this.zoom = 1;
      this.chosen[options.opening] = 1;
      this.goalChosen[options.opening] = 1;
    }
  }

  /* ---------- lifecycle ---------- */

  start(): void {
    if (this.handle) return;
    this.last = performance.now();
    const loop = (now: number) => {
      this.handle = requestAnimationFrame(loop);
      this.frame(now);
    };
    this.handle = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.handle);
    this.handle = 0;
  }

  resize(width: number, height: number): void {
    const { canvas } = this.context;
    const roomy = width >= 700;
    this.width = width;
    this.height = height;
    this.density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * this.density);
    canvas.height = Math.round(height * this.density);
    this.family = getComputedStyle(canvas).fontFamily;
    this.baseline.clear();
    this.near = roomy ? 14 : 12.5;
    this.far = roomy ? 4.2 : 3.8;
    this.lens = roomy ? 30 : 15;
    this.print = roomy ? 10.5 : 10;
    this.reach = Math.max(560, width * 0.9);
    this.dirty = true;
  }

  setStage(read: () => Stage | null): void {
    this.stage = read;
    this.dirty = true;
  }

  setFlows(read: () => Flow[]): void {
    this.flows = read;
  }

  /* Called with each fact that goes by while the dial is turned by hand */
  setPassing(report: (fact: number) => void): void {
    this.passing = report;
  }

  /* Called when the dial has stopped at an answer */
  setArriving(report: () => void): void {
    this.arriving = report;
  }

  /* Raise the line of one word of an answer, or none */
  touch(f: number, word: number): void {
    const i = f < 0 ? -1 : this.first[f] + word;
    if (i === this.touched) return;
    this.touched = i;
    this.dirty = true;
  }

  /* How strongly each fact answers the question, or null when nothing is asked */
  setRelevance(scores: number[] | null): void {
    const top = scores ? Math.max(0.0001, ...scores) : 1;
    this.goalAsked = scores ? 1 : 0;
    for (let f = 0; f < this.facts.length; f++) {
      this.goalHeat[f] = scores ? clamp((scores[f] ?? 0) / top) ** 2.8 : 0;
    }
    this.dirty = true;
  }

  /* Groups on screen right now, marked on the ruler */
  setReading(groups: Set<string>): void {
    for (let f = 0; f < this.facts.length; f++) {
      this.goalRead[f] = groups.has(this.facts[f].group) ? 1 : 0;
    }
    for (const group of this.groups) group.read = groups.has(group.name) ? 1 : 0;
    this.dirty = true;
  }

  /* Areas where names round the dial should not be drawn */
  setClear(boxes: Box[]): void {
    this.clear = boxes;
    this.dirty = true;
  }

  setPointer(point: Point | null): void {
    this.pointer = point;
    this.lastActive = this.time;
  }

  hover(f: number): void {
    if (f === this.hovered) return;
    if (this.hovered >= 0) this.goalLift[this.hovered] = 0;
    if (f >= 0) this.goalLift[f] = 1;
    this.hovered = f;
    this.dirty = true;
  }

  /* One pulse round the line */
  ripple(): void {
    if (!this.still) this.wave = this.time;
  }

  /* A key was pressed: the line listens */
  tap(): void {
    if (this.still) return;
    this.taps = [...this.taps.slice(-7), this.time];
    this.dirty = true;
  }

  /* ---------- turning ---------- */

  /* Dive into the rim and turn to a fact, or to an empty stretch when there is none */
  dive(f: number | null): void {
    const entering = this.goalZoom === 0;
    this.opening = null;
    this.goalZoom = 1;
    this.goalFlat = f === null ? 1 : 0;
    this.choose(f ?? -1);
    this.aim(f === null ? this.emptyPlace() : this.middle(f), entering ? 0.34 : 0.1);
  }

  /* Turn to another fact without changing anything else */
  turnTo(f: number): void {
    this.choose(f);
    this.aim(this.middle(f), 0);
  }

  /* Back out to the circle */
  surface(): void {
    if (this.opening !== null) return;
    this.goalZoom = 0;
    this.goalFlat = 0;
    this.choose(-1);
    this.aim(0.5, 0);
  }

  grab(): void {
    this.held = true;
    this.spin = 0;
    this.heldAt = performance.now();
    this.passed = this.nearest(this.turn);
    this.goalFlat = 0;
    this.choose(this.passed);
    this.passing(this.passed);
  }

  drag(dx: number): void {
    if (!this.held) return;
    const now = performance.now();
    const step = -dx / (mix(this.far, this.near, 0.6) * this.span);
    const seconds = Math.max(0.004, (now - this.heldAt) / 1000);
    this.heldAt = now;
    this.turn += step;
    this.goalTurn = this.turn;
    this.spin = mix(this.spin, step / seconds, 0.4);
    const f = this.nearest(this.turn);
    if (f !== this.passed) {
      this.passed = f;
      this.choose(f);
      this.passing(f);
    }
    this.dirty = true;
  }

  /* Let the dial run on and stop at a fact. Returns the fact. */
  letGo(): number {
    const resting = performance.now() - this.heldAt > 90;
    this.held = false;
    this.spin = resting ? 0 : clamp(this.spin, -0.7, 0.7);
    const ahead = this.turn + this.spin * 0.28;
    const f = this.nearest(ahead);
    this.choose(f);
    this.goalTurn = this.middle(f) + Math.round(ahead - this.middle(f));
    return f;
  }

  /* The fact before or after another round the dial */
  neighbour(f: number, step: number): number {
    const { length } = this.sequence;
    return this.sequence[(this.sequence.indexOf(f) + step + length) % length];
  }

  positionOf(f: number): number {
    return this.sequence.indexOf(f) + 1;
  }

  /* The fact closest to a point while dived in */
  factNear(point: Point): number {
    let best = -1;
    let least = Infinity;
    for (let i = 0; i < this.count; i++) {
      const pose = this.pose(i);
      if (!pose) continue;
      const d = Math.abs(pose.x - point.x) + Math.abs(pose.y - point.y) * 0.1;
      if (d < least) [least, best] = [d, this.fact[i]];
    }
    return best;
  }

  private choose(f: number): void {
    this.goalChosen.fill(0);
    if (f >= 0) this.goalChosen[f] = 1;
    this.dirty = true;
  }

  private middle(f: number): number {
    return (this.from[f] + this.until[f]) / 2;
  }

  private nearest(turn: number): number {
    return this.sequence.reduce((best, f) =>
      apart(this.middle(f), turn) < apart(this.middle(best), turn) ? f : best,
    );
  }

  /* A gap between two groups, some way round from here */
  private emptyPlace(): number {
    const gaps = this.groups.map(({ until }, g) => {
      const next = this.groups[g + 1]?.from ?? this.groups[0].from + 1;
      return (until + next) / 2;
    });
    return gaps.reduce((best, gap) =>
      Math.abs(apart(gap, this.turn) - 0.3) < Math.abs(apart(best, this.turn) - 0.3) ? gap : best,
    );
  }

  /* Turn to a place by the shortest way that is still a proper turn */
  private aim(at: number, least: number): void {
    const base = at + Math.round(this.turn - at);
    const ways = [base - 1, base, base + 1].filter((goal) => Math.abs(goal - this.turn) >= least);
    this.goalTurn = ways.reduce(
      (best, goal) => (Math.abs(goal - this.turn) < Math.abs(best - this.turn) ? goal : best),
      ways[0] ?? base,
    );
    this.dirty = true;
  }

  /* Close enough to its place for the answer to come off */
  private settled(): boolean {
    return (
      !this.held &&
      this.zoom > 0.88 &&
      Math.abs(this.goalTurn - this.turn) * this.span < 2.2 &&
      Math.abs(this.spin) * this.span < 40
    );
  }

  /* ---------- finding facts on the circle ---------- */

  /* The fact under a viewport point, if the pointer is on the line */
  factAt(point: Point, reach: number): number {
    if (!this.now || this.zoom > 0.1 || this.unroll > 0.2) return -1;
    const { x, y, r } = this.now.circle;
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance < r - reach || distance > r + reach + 16) return -1;
    const turn = (Math.atan2(point.y - y, point.x - x) - Math.PI / 2) / (Math.PI * 2);
    const at = ((turn % 1) + 1) % 1;
    for (let f = 0; f < this.facts.length; f++) {
      if (at >= this.from[f] - 0.0008 && at <= this.until[f] + 0.0008) return f;
    }
    return -1;
  }

  /* The middle of a fact on the circle and the direction pointing away from it */
  placeOf(f: number): { x: number; y: number; nx: number; ny: number } | null {
    if (!this.now) return null;
    const angle = Math.PI / 2 + this.middle(f) * Math.PI * 2;
    const { x, y, r } = this.now.circle;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    return { x: x + nx * r, y: y + ny * r, nx, ny };
  }

  /* ---------- words into sentences ---------- */

  /* Show these sentences. The same key means the same answer, perhaps laid out again. */
  assemble(key: number | null, list: Assembly[]): void {
    if (key !== this.answerKey) {
      for (const f of [...this.landings.keys()]) this.release(f);
      this.answerKey = key;
    }
    list.forEach((item, order) => {
      const before = this.landings.get(item.fact);
      if (before) {
        Object.assign(before, item);
        if (before.landed) item.onLanded();
        else item.onTakeoff();
        return;
      }
      const landing = { ...item, order, since: this.time, launched: null, landed: this.still };
      this.landings.set(item.fact, landing);
      if (this.still) item.onLanded();
      else item.onTakeoff();
    });
    this.dirty = true;
  }

  private launch(landing: Landing): void {
    landing.launched = this.time;
    if (landing.order === 0) {
      this.arriving();
      this.drop(landing);
    } else {
      this.slide(landing);
    }
    this.leaving.delete(landing.fact);
  }

  /* The answer falls off the line under the needle, one written line at a time */
  private drop(landing: Landing): void {
    const scroll = window.scrollY;
    const lines = linesOf(landing.words);
    const pace = Math.min(0.11, 0.42 / lines.length);
    lines.forEach((line, row) => {
      line.forEach((k, place) => {
        const i = this.first[landing.fact] + k;
        const pose = this.pose(i);
        const out = 14 + this.word[i].length * this.print * 0.27;
        this.startX[i] = clamp(pose ? pose.x + pose.nx * out : this.line.x, -90, this.width + 90);
        this.startY[i] = Math.max(-30, pose ? pose.y + pose.ny * out : this.line.y) + scroll;
        this.startAngle[i] = pose ? Math.atan2(pose.ny, pose.nx) : -Math.PI / 2;
        this.startSize[i] = this.print / landing.size;
        this.startTime[i] = this.time + row * pace + place * 0.012;
        this.duration[i] = 0.82;
        this.mode[i] = FLY;
      });
    });
  }

  /* Supporting lines peel in from the two ends of the arc */
  private slide(landing: Landing): void {
    const { line, width } = this;
    const scroll = window.scrollY;
    const middle = landing.words.reduce((sum, { x }) => sum + x, 0) / landing.words.length;
    const turned = this.middle(landing.fact) - this.turn;
    const centred = Math.abs(middle - width / 2) < 40;
    const left = centred ? turned - Math.round(turned) < 0 : middle < width / 2;
    const side = left ? -1 : 1;
    const lean = side * Math.asin(clamp((width / 2) * line.bend, 0, 0.95));
    const edge = left ? -50 : width + 50;
    const height = line.y + (1 - Math.cos(lean)) / Math.max(line.bend, 1e-5);

    linesOf(landing.words).forEach((written, row) => {
      const lead = landing.words[written[left ? written.length - 1 : 0]].x;
      written.forEach((k) => {
        const i = this.first[landing.fact] + k;
        const behind = (landing.words[k].x - lead) * 0.7;
        this.startX[i] = edge + behind * Math.cos(lean);
        this.startY[i] = height + behind * Math.sin(lean) + scroll;
        this.startAngle[i] = lean;
        this.startSize[i] = this.print / landing.size;
        this.startTime[i] = this.time + row * 0.08 + Math.abs(behind) * 0.0002;
        this.duration[i] = 0.72;
        this.mode[i] = FLY;
      });
    });
  }

  /* The last answer goes back the way it came */
  private release(f: number): void {
    const landing = this.landings.get(f);
    this.landings.delete(f);
    if (!landing) return;
    const speaker = this.now?.speaker ?? this.line;
    landing.words.forEach((target, k) => {
      const i = this.first[f] + k;
      const seen = landing.landed ? { ...target, angle: 0, size: 1 } : this.flight(i, landing);
      if (this.still || landing.launched === null || !seen) {
        this.mode[i] = TICK;
        return;
      }
      const distance = Math.hypot(seen.x - speaker.x, seen.y - window.scrollY - speaker.y);
      this.startX[i] = seen.x;
      this.startY[i] = seen.y;
      this.startAngle[i] = seen.angle;
      this.startSize[i] = seen.size;
      this.startTime[i] = this.time + Math.min(0.16, distance * 0.00024);
      this.duration[i] = 0.34;
      this.mode[i] = HOME;
    });
    if (!this.still) this.leaving.set(f, landing);
  }

  /* Where a flying word is now, in page pixels */
  private flight(
    i: number,
    landing: Landing,
  ): { x: number; y: number; angle: number; size: number; alpha: number } | null {
    const t = clamp((this.time - this.startTime[i]) / this.duration[i]);
    const x = this.startX[i];
    const y = this.startY[i];
    const angle = this.startAngle[i];
    const size = this.startSize[i];

    if (this.mode[i] === HOME) {
      const speaker = this.now?.speaker ?? this.line;
      const along = t * t * (2.2 - 1.2 * t);
      return {
        x: mix(x, speaker.x, along),
        y: mix(y, speaker.y + window.scrollY, along),
        angle,
        size: size * (1 - 0.86 * along),
        alpha: 1 - clamp((t - 0.55) / 0.45) ** 2,
      };
    }

    const target = landing.words[i - this.first[landing.fact]];
    if (!target) return null;
    if (landing.order === 0) {
      /* The row opens like a fan while the words are still small, then falls and swings upright */
      return {
        x: mix(x, target.x, settle(clamp(t * 1.25))),
        y: mix(y, target.y, ease(t)) - Math.sin(Math.PI * clamp(t * 2.4)) * 7,
        angle: angle * (1 - swing(clamp((t - 0.08) / 0.8))),
        size: mix(size, 1, gentle(clamp((t - 0.12) / 0.84))),
        alpha: 1,
      };
    }
    const along = settle(t);
    return {
      x: mix(x, target.x, along),
      y: mix(y, target.y, settle(clamp(t * 1.2))),
      angle: angle * (1 - along),
      size: mix(size, 1, along),
      alpha: clamp(t * 5),
    };
  }

  /* ---------- shape ---------- */

  /* Circle, dived-in arc and ruler are the same line with a different bend and spacing */
  private shape(): void {
    if (!this.now) return;
    const { circle, needle } = this.now;
    const { line } = this;
    const dive = ease(this.zoom);
    const flat = ease(this.unroll);
    const round = (Math.PI * 2 * circle.r) / this.span;
    const rule = (this.width - 36) / this.span;
    line.x = mix(mix(circle.x, needle.x, dive), this.width / 2, flat);
    line.y = mix(mix(circle.y - circle.r, needle.y, dive), RULER_Y, flat);
    line.bend = (1 - flat) / scale(circle.r, this.reach, dive);
    line.near = scale(scale(round, this.near, dive), rule, flat);
    line.far = scale(scale(round, this.far, dive), rule, flat);
    line.dive = dive * (1 - flat);
    line.flat = flat;
  }

  /* Where a tick stands and which way it points, in viewport pixels. Reused between calls. */
  private pose(i: number): Pose | null {
    const { line, spot } = this;
    let words = this.u[i] - this.turn;
    words = (words - Math.round(words)) * this.span;
    const tanh = Math.tanh(words / this.lens);
    const travelled = line.far * words + (line.near - line.far) * this.lens * tanh;
    const angle = travelled * line.bend;
    if (Math.abs(angle) > 3.15) return null;
    if (line.bend < 1e-5) {
      spot.x = line.x + travelled;
      spot.y = line.y;
    } else {
      spot.x = line.x + Math.sin(angle) / line.bend;
      spot.y = line.y + (1 - Math.cos(angle)) / line.bend;
    }
    spot.nx = Math.sin(angle);
    spot.ny = -Math.cos(angle);
    spot.lens = (1 - tanh * tanh) * line.dive;

    /* Small circles carry the words on three tracks, so ticks stay apart */
    if (this.now && this.now.circle.r < 260) {
      const track = (i % 3) * 9 * (1 - line.dive) * (1 - line.flat);
      spot.x += spot.nx * track;
      spot.y += spot.ny * track;
    }
    return spot;
  }

  /* ---------- animation ---------- */

  private frame(now: number): void {
    if (document.hidden) {
      this.last = now;
      return;
    }
    const scroll = window.scrollY;
    this.now = this.stage();
    if (!this.now || this.now.circle.r < 1) return;
    const goalUnroll = clamp((scroll - 90) / 460);
    const flows = this.flows();

    if (this.still) {
      if (!this.dirty && this.lastScroll === scroll) return;
      this.lastScroll = scroll;
      this.dirty = false;
      this.zoom = this.goalZoom;
      this.turn = this.goalTurn;
      this.flat = this.goalFlat;
      this.asked = this.goalAsked;
      this.unroll = goalUnroll > 0.5 ? 1 : 0;
      if (this.unroll) this.turn = 0.5;
      this.drawn = 1;
      this.heat.set(this.goalHeat);
      this.read.set(this.goalRead);
      this.lift.set(this.goalLift);
      this.chosen.set(this.goalChosen);
      this.shape();
      this.draw(scroll, []);
      return;
    }

    const lively =
      this.dirty ||
      this.opening !== null ||
      this.held ||
      this.wave !== null ||
      this.taps.length > 0 ||
      this.drawn < 1 ||
      scroll !== this.lastScroll ||
      flows.length > 0 ||
      this.zoom !== this.goalZoom ||
      this.spin !== 0 ||
      this.flying > 0 ||
      this.landingsWaiting() ||
      this.time - this.lastActive < 0.9;
    this.odd = !this.odd;
    /* Nothing but the second hand is moving: half the frames look the same */
    if (!lively && (this.odd || this.zoom === 1)) {
      this.last = now;
      return;
    }
    this.lastScroll = scroll;
    this.dirty = false;

    const dt = Math.min((now - this.last) / 1000, 1 / 24);
    this.last = now;
    this.time += dt;
    this.unroll = goalUnroll;
    this.move(dt, flows);
    this.shape();
    this.draw(scroll, flows);
  }

  private landingsWaiting(): boolean {
    for (const landing of this.landings.values()) if (!landing.landed) return true;
    return false;
  }

  private move(dt: number, flows: Flow[]): void {
    const soft = 1 - Math.exp(-dt * 7);
    let changing = false;
    const follow = (value: number, goal: number) => {
      if (Math.abs(goal - value) < 0.002) return goal;
      changing = true;
      return value + (goal - value) * soft;
    };
    this.flat = follow(this.flat, this.goalFlat);
    this.asked = follow(this.asked, this.goalAsked);
    this.drawn = Math.min(1, this.drawn + dt / 1.1);
    for (let f = 0; f < this.facts.length; f++) {
      this.heat[f] = follow(this.heat[f], this.goalHeat[f]);
      this.lift[f] = follow(this.lift[f], this.goalLift[f]);
      this.read[f] = follow(this.read[f], this.goalRead[f]);
      this.chosen[f] = follow(this.chosen[f], this.goalChosen[f]);
    }

    if (this.opening !== null) this.open(dt);
    else if (this.zoom < this.goalZoom) this.zoom = Math.min(1, this.zoom + dt / DIVE_SECONDS);
    else if (this.zoom > this.goalZoom) this.zoom = Math.max(0, this.zoom - dt / RISE_SECONDS);

    if (!this.held && this.opening === null) {
      /* On the ruler the line always starts from the same end */
      const goal = this.unroll > 0.5 ? 0.5 + Math.round(this.turn - 0.5) : this.goalTurn;
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      for (let n = 0; n < steps; n++) {
        this.spin += ((goal - this.turn) * 70 - this.spin * 14.6) * (dt / steps);
        this.turn += this.spin * (dt / steps);
      }
      if (Math.abs(goal - this.turn) * this.span < 0.02 && Math.abs(this.spin) * this.span < 0.2) {
        this.turn = goal;
        this.spin = 0;
      }
      if (this.zoom === 0 && this.goalZoom === 0 && this.spin === 0) {
        this.turn = 0.5;
        this.goalTurn = 0.5;
      }
    }

    if (this.wave !== null && this.time - this.wave > 1.3) this.wave = null;
    if (this.taps.length) this.taps = this.taps.filter((at) => this.time - at < TAP_SECONDS);

    const settled = this.settled();
    const main = [...this.landings.values()].find((item) => item.order === 0);
    for (const landing of this.landings.values()) {
      if (landing.launched === null) {
        const after = main?.launched ?? Infinity;
        const wait = 0.4 + landing.order * 0.08;
        const called = landing.order === 0 ? settled : this.time - after > wait;
        const overdue = this.unroll > 0.5 && this.time - landing.since > PATIENCE;
        if (called || overdue) this.launch(landing);
      }
      if (landing.launched !== null && !landing.landed) {
        const down = landing.words.every((_, k) => {
          const i = this.first[landing.fact] + k;
          return this.mode[i] === FLY && this.time >= this.startTime[i] + this.duration[i];
        });
        if (down) {
          landing.landed = true;
          landing.onLanded();
        }
      }
    }

    this.flying = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.mode[i] === TICK) continue;
      if (this.mode[i] === HOME && this.time >= this.startTime[i] + this.duration[i]) {
        this.mode[i] = TICK;
        continue;
      }
      if (this.mode[i] === FLY && this.landings.get(this.fact[i])?.landed) continue;
      this.flying += 1;
    }
    for (const [f, landing] of this.leaving) {
      const start = this.first[f];
      if (landing.words.every((_, k) => this.mode[start + k] !== HOME)) this.leaving.delete(f);
    }
    if (changing) this.dirty = true;

    this.runPipelines(dt, flows);
  }

  /* Close up on a sentence, then back until it is one mark in the circle */
  private open(dt: number): void {
    this.opening = (this.opening ?? 0) + dt;
    const t = clamp((this.opening - OPENING_PAUSE) / OPENING_SECONDS);
    const before = this.turn;
    this.zoom = 1 - t;
    this.turn = mix(this.openingTurn, 0.5, ease(clamp(t * 1.1)));
    this.spin = (this.turn - before) / Math.max(dt, 0.001);
    if (t > 0.3) this.goalChosen.fill(0);
    if (t < 1) return;
    this.opening = null;
    this.spin = 0;
    this.turn = 0.5;
    this.goalTurn = 0.5;
  }

  /* ---------- drawing ---------- */

  private draw(scroll: number, flows: Flow[]): void {
    const { context, density } = this;
    const idle = this.unroll >= 1 && !flows.length && !this.flying && this.width < 700;
    if (idle && !this.painted) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    this.painted = !idle;
    if (idle) return;
    context.setTransform(density, 0, 0, density, 0, 0);

    const hand = this.still ? 0.5 : (Date.now() / 1000 / SECONDS_PER_TURN + 0.5) % 1;
    this.drawTicks(hand);
    const spoken = this.still ? null : this.drawSpoken(hand);
    this.drawGroups(spoken);
    this.drawPipelines(flows);
    this.drawFlights(scroll);
  }

  private drawTicks(hand: number): void {
    const { context, width, height, line } = this;
    /* Resting and mint strokes are layered, so blends stay clean instead of going murky */
    const layers = [REST, MINT].map((colour) => ({
      colour,
      levels: Array.from({ length: STRENGTHS + 1 }, () => new Path2D()),
    }));
    const { dive } = line;
    const open = 1 - this.unroll;
    const resting = open * (1 - dive);
    const waveAt = this.wave === null ? -1 : (this.time - this.wave) / 1.3;
    const magnet = this.magnet();
    const tight = this.now !== null && this.now.circle.r < 260;
    const taps = this.taps.map((at) => {
      const t = (this.time - at) / TAP_SECONDS;
      return { front: settle(t), gain: (1 - t) ** 1.4 };
    });
    const sides = this.listeningFrom();
    const near =
      this.pointer && dive > 0
        ? { x: this.pointer.x, y: this.pointer.y - window.scrollY }
        : null;
    const printed: Array<{ i: number; pose: Pose; alpha: number }> = [];
    /* Too fast to read: words blur back into ticks */
    const calm = 1 - clamp((Math.abs(this.spin) * this.span - 14) / 110);

    for (let i = 0; i < this.count; i++) {
      const away = this.mode[i] === FLY && this.time >= this.startTime[i];
      const going = this.mode[i] === HOME;
      if ((away || going) && dive < 0.5) continue;
      const pose = this.pose(i);
      if (!pose || pose.y < -60 || pose.y > height + 40) continue;
      if (pose.x < -30 || pose.x > width + 30) continue;
      const f = this.fact[i];
      const at = this.u[i];

      /* Appears in one sweep from the needle round both sides */
      const entered = clamp((this.drawn * 1.25 - apart(at, this.turn) * 2) / 0.25);
      if (entered <= 0) continue;

      const chosen = this.chosen[f] * dive;
      let length = tight ? this.size[i] * 0.42 + 1 : this.size[i];
      if (dive > 0) {
        const diving = mix(3 + this.size[i] * 1.1, 8 + chosen * 5, clamp(pose.lens * 1.5));
        length = mix(length, diving, dive);
      }
      length = mix(length, 2 + this.size[i] * 0.2, line.flat);
      let strength = 0.95;
      let mint = 0;

      if (resting > 0.01) {
        const swept = Math.exp(-((apart(at, hand) / 0.013) ** 2)) * resting;
        length += swept * (tight ? 7 : 19);
        mint = Math.max(mint, swept * 1.5);
        if (magnet) {
          const pulled = Math.exp(-((apart(at, magnet.at) / 0.017) ** 2)) * magnet.force * resting;
          length += pulled * 13;
          mint = Math.max(mint, pulled);
        }
        const lift = this.lift[f] * resting;
        length += lift * 10;
        mint = Math.max(mint, lift * 1.2);
      }

      for (const { front, gain } of taps) {
        for (const side of sides) {
          const d = apart(at, side) - front * 0.26;
          const push = Math.exp(-((d / 0.011) ** 2)) * gain * open;
          length += push * (tight ? 6 : 13);
          mint = Math.max(mint, push * 1.2);
        }
      }

      if (dive > 0.01) {
        const heat = this.heat[f] * this.asked * dive;
        mint = Math.max(mint, heat * 0.9 * (1 - clamp(pose.lens * 1.4)), chosen);
        length += heat * 5;
        const edge = clamp((Math.abs(pose.x - line.x) - width * 0.2) / (width * 0.32));
        strength *= 1 - 0.72 * edge * dive;
        if (near) {
          const d = ((pose.x - near.x) ** 2 + (pose.y - near.y) ** 2) / 2100;
          if (d < 5) {
            const pulled = Math.exp(-d) * dive;
            length += pulled * 9;
            mint = Math.max(mint, pulled * 0.8);
          }
        }
        if (i === this.touched) length += 16 * dive;
      }

      if (this.unroll > 0.01) {
        const read = this.read[f] * this.unroll;
        length += read * 9;
        mint = Math.max(mint, read);
        strength = mix(strength, mix(0.7, 1, read), this.unroll);
      }

      if (waveAt >= 0) {
        const front = Math.exp(-(((Math.abs(at * 2 - 1) - (1 - waveAt)) / 0.12) ** 2));
        length += front * 12 * open;
        mint = Math.max(mint, front);
        strength = Math.max(strength, front);
      }

      /* No evidence: the line goes flat */
      length = mix(length, 1.6, this.flat);
      mint *= 1 - this.flat;
      strength = mix(strength, 0.6, this.flat);
      length *= entered;
      strength *= entered;

      const blend = clamp(mint);
      [1 - blend, blend].forEach((share, layer) => {
        const level = Math.round(clamp(strength * share) * STRENGTHS);
        if (!level) return;
        const path = layers[layer].levels[level];
        path.moveTo(pose.x, pose.y);
        path.lineTo(pose.x + pose.nx * length, pose.y + pose.ny * length);
      });

      if (dive > 0.4 && pose.lens > 0.06 && !away && !going) {
        const alpha =
          clamp((dive - 0.4) / 0.5) *
          calm *
          (1 - this.flat) *
          mix(0.46 * pose.lens ** 3.4, pose.lens ** 0.5, chosen) *
          entered;
        if (alpha > 0.03) {
          const out = length + 5;
          printed.push({
            i,
            alpha,
            pose: { ...pose, x: pose.x + pose.nx * out, y: pose.y + pose.ny * out },
          });
        }
      }
    }

    context.lineWidth = mix(this.density > 1 ? 0.9 : 1, 1.15, dive);
    context.lineCap = 'butt';
    for (const { colour, levels } of layers) {
      levels.forEach((path, level) => {
        if (!level) return;
        context.strokeStyle = rgba(colour, level / STRENGTHS);
        context.stroke(path);
      });
    }
    this.drawPrint(printed);
  }

  /* The words the ticks stand for, read outwards from the rim */
  private drawPrint(printed: Array<{ i: number; pose: Pose; alpha: number }>): void {
    if (!printed.length) return;
    const { context, density } = this;
    context.font = `600 ${this.print}px ${this.family}`;
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    for (const { i, pose, alpha } of printed) {
      context.fillStyle = rgba(INK, alpha);
      context.setTransform(
        density * pose.nx,
        density * pose.ny,
        -density * pose.ny,
        density * pose.nx,
        pose.x * density,
        pose.y * density,
      );
      context.fillText(this.word[i], 0, 0);
    }
    context.setTransform(density, 0, 0, density, 0, 0);
  }

  /* Where the question box touches the circle, or sits below it */
  private listeningFrom(): number[] {
    if (!this.now) return [];
    if (this.zoom > 0.5) return [((this.turn % 1) + 1) % 1];
    const { circle, box } = this.now;
    return box.top > circle.y + circle.r * 0.8 ? [0] : [0.25, 0.75];
  }

  /* Ticks near the pointer rise towards it */
  private magnet(): { at: number; force: number } | null {
    if (!this.pointer || !this.now || this.zoom > 0) return null;
    const { x, y, r } = this.now.circle;
    const px = this.pointer.x - x;
    const py = this.pointer.y - window.scrollY - y;
    const force = Math.exp(-(((Math.hypot(px, py) - r) / 46) ** 2));
    if (force < 0.03) return null;
    const turn = (Math.atan2(py, px) - Math.PI / 2) / (Math.PI * 2);
    return { at: ((turn % 1) + 1) % 1, force };
  }

  /* Names round the circle, or the one being read on the ruler */
  private drawGroups(spoken: Box | null): void {
    if (!this.now) return;
    const { context } = this;
    const { x, y, r } = this.now.circle;
    const away = Math.max(this.unroll, this.zoom);
    const resting = clamp(1 - away * 2.4) * clamp((this.drawn - 0.75) * 4);
    const roomy = r >= 260 && x - r > 128;
    context.textBaseline = 'middle';

    if (roomy && resting > 0.02) {
      context.font = `500 11.5px ${this.family}`;
      for (const group of this.groups) {
        const at = (group.from + group.until) / 2;
        const angle = Math.PI / 2 + at * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const named = this.hovered >= 0 && this.facts[this.hovered].group === group.name;
        const reach = r + 34;
        const label = this.place(group.name, x + cos * reach, y + sin * reach, cos);
        /* Step aside for the word being read out */
        const crossed =
          spoken !== null &&
          label.left < spoken.left + spoken.width + 10 &&
          label.left + label.width > spoken.left - 10 &&
          label.top < spoken.top + spoken.height + 3 &&
          label.top + label.height > spoken.top - 3;
        if (crossed || this.covered(x + cos * reach, y + sin * reach)) continue;
        context.fillStyle = rgba(INK, (named ? 0.9 : 0.5) * resting);
        context.fillText(group.name, label.left, y + sin * reach);
      }
    }

    const ruled = clamp((this.unroll - 0.8) * 5);
    if (ruled > 0.02 && this.width >= 700) {
      context.font = `600 11px ${this.family}`;
      context.textAlign = 'center';
      let edge = -Infinity;
      for (const group of this.groups) {
        if (!group.read) continue;
        const half = context.measureText(group.name).width / 2;
        const middle = mix(18, this.width - 18, (group.from + group.until) / 2);
        const left = clamp(middle, half + 12, this.width - half - 12);
        if (left - half < edge + 14) continue;
        edge = left + half;
        context.fillStyle = rgba(INK, 0.72 * ruled);
        context.fillText(group.name, left, RULER_Y + 13);
      }
    }
  }

  private covered(x: number, y: number): boolean {
    return this.clear.some(
      (box) =>
        x > box.left - 90 &&
        x < box.left + box.width + 90 &&
        y > box.top - 12 &&
        y < box.top + box.height + 12,
    );
  }

  /* The second hand reads a word from whatever it is passing */
  private drawSpoken(hand: number): Box | null {
    if (!this.now) return null;
    const { circle } = this.now;
    const away = Math.max(this.unroll, this.zoom);
    const resting = clamp(1 - away * 3) * clamp((this.drawn - 0.85) * 6);
    if (resting <= 0.02 || circle.r < 260) return null;

    let current = -1;
    for (let f = 0; f < this.facts.length; f++) {
      if (hand >= this.from[f] && hand <= this.until[f]) current = f;
    }
    if (current >= 0 && current !== this.spokenFact) {
      this.spokenFact = current;
      this.spokenSince = this.time;
      this.spokenWord = this.facts[current].words
        .map(letters)
        .reduce((best, word) => (word.length > best.length ? word : best), '');
    }
    if (!this.spokenWord) return null;
    const { context } = this;
    const angle = Math.PI / 2 + hand * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const reach = circle.r + 42;
    if (this.covered(circle.x + cos * reach, circle.y + sin * reach)) return null;
    context.font = `600 13px ${this.family}`;
    context.textBaseline = 'middle';
    const label = this.place(
      this.spokenWord,
      circle.x + cos * reach,
      circle.y + sin * reach,
      cos,
    );
    context.fillStyle = rgba(INK, 0.86 * resting * clamp((this.time - this.spokenSince) / 0.22));
    context.fillText(this.spokenWord, label.left, circle.y + sin * reach);
    return label;
  }

  /* Text hangs off the dial: centred at the top and bottom, sideways at the sides */
  private place(text: string, x: number, y: number, cos: number): Box {
    const { context } = this;
    context.textAlign = 'left';
    const width = context.measureText(text).width;
    const left = x - width * clamp(0.5 - cos * 1.6);
    return { left: clamp(left, 6, this.width - width - 6), top: y - 8, width, height: 16 };
  }

  /* Words on their way to or from a sentence */
  private drawFlights(scroll: number): void {
    if (!this.flying) return;
    const { context, density } = this;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    for (const set of [this.leaving, this.landings]) {
      for (const landing of set.values()) {
        if (landing.landed && set === this.landings) continue;
        context.font = landing.font;
        if ('letterSpacing' in context) context.letterSpacing = landing.spacing;
        const rise = this.rise(landing.font);
        landing.words.forEach((_, k) => {
          const i = this.first[landing.fact] + k;
          const wanted = set === this.landings ? FLY : HOME;
          if (this.mode[i] !== wanted || this.time < this.startTime[i]) return;
          const at = this.flight(i, landing);
          if (!at) return;
          const y = at.y - scroll;
          if (y < -80 || y > this.height + 80) return;
          const t = clamp((this.time - this.startTime[i]) / this.duration[i]);
          const cos = Math.cos(at.angle) * at.size * density;
          const sin = Math.sin(at.angle) * at.size * density;
          const glow = wanted === FLY ? Math.sin(Math.PI * clamp(t * 1.1)) * 0.85 : 0;
          context.globalAlpha = at.alpha;
          context.fillStyle = glow > 0.02 ? rgba(between(INK, MINT, glow), 1) : landing.ink;
          context.setTransform(cos, sin, -sin, cos, at.x * density, y * density);
          context.fillText(this.word[i], 0, rise);
        });
      }
    }
    context.globalAlpha = 1;
    if ('letterSpacing' in context) context.letterSpacing = '0px';
    context.setTransform(density, 0, 0, density, 0, 0);
  }

  /* Distance from the middle of the line to the text baseline, so canvas and page text agree */
  private rise(font: string): number {
    const known = this.baseline.get(font);
    if (known !== undefined) return known;
    const metrics = this.context.measureText('Hxg');
    const value = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
    this.baseline.set(font, value);
    return value;
  }

  /* ---------- pipelines ---------- */

  /* Short strokes of light carry each project's own words from step to step */
  private runPipelines(dt: number, flows: Flow[]): void {
    const active = new Set(flows.map((flow) => flow.project));
    for (const project of [...this.comets.keys()]) {
      if (!active.has(project)) this.comets.delete(project);
    }

    for (const flow of flows) {
      const length = pathLength(flow.nodes);
      let comets = this.comets.get(flow.project);
      if (!comets) {
        const words = this.facts
          .filter((item) => item.project === flow.project)
          .flatMap((item) => item.words.map(letters))
          .filter((word) => word.length >= 6);
        comets = Array.from({ length: 6 }, (_, k) => ({
          word: words[(k * 7) % words.length] ?? '',
          along: -k * (length / 5.2) - 10,
          speed: 118,
          node: -1,
        }));
        this.comets.set(flow.project, comets);
        this.pulses.set(flow.project, flow.nodes.map(() => 0));
      }
      const pulses = this.pulses.get(flow.project) ?? [];
      for (let n = 0; n < pulses.length; n++) pulses[n] *= Math.exp(-dt * 2.6);

      for (const comet of comets) {
        comet.along += comet.speed * dt;
        if (comet.along > length + 30) {
          comet.along -= length * 1.16 + 40;
          comet.node = -1;
        }
        const passed = comet.along < 0 ? -1 : nodeAt(flow.nodes, comet.along);
        if (passed > comet.node) {
          pulses[passed] = 1;
          comet.node = passed;
        }
      }
    }
  }

  private drawPipelines(flows: Flow[]): void {
    const { context } = this;
    context.lineCap = 'round';
    for (const flow of flows) {
      const pulses = this.pulses.get(flow.project) ?? [];
      flow.nodes.forEach((point, n) => {
        const pulse = pulses[n] ?? 0;
        if (pulse < 0.02) return;
        context.strokeStyle = rgba(MINT, 0.8 * pulse);
        context.lineWidth = 1.4;
        context.beginPath();
        context.arc(point.x, point.y, 15 + 5 * (1 - pulse), 0, Math.PI * 2);
        context.stroke();
      });

      const length = pathLength(flow.nodes);
      for (const comet of this.comets.get(flow.project) ?? []) {
        if (comet.along <= 0 || comet.along >= length) continue;
        const head = along(flow.nodes, comet.along);
        const tail = along(flow.nodes, Math.max(0, comet.along - 26));
        const fade = context.createLinearGradient(tail.x, tail.y, head.x, head.y);
        fade.addColorStop(0, rgba(MINT, 0));
        fade.addColorStop(1, rgba(MINT, 1));
        context.strokeStyle = fade;
        context.lineWidth = 2.2;
        context.beginPath();
        context.moveTo(tail.x, tail.y);
        context.lineTo(head.x, head.y);
        context.stroke();

        if (head.vertical || !comet.word) continue;
        const voice = clamp(1 - Math.abs(head.t - 0.5) / 0.27) ** 0.7;
        if (voice < 0.04) continue;
        context.font = `600 10.5px ${this.family}`;
        context.textAlign = 'center';
        context.textBaseline = 'alphabetic';
        context.fillStyle = rgba(INK, 0.78 * voice);
        context.fillText(comet.word, head.x, head.y - 9);
      }
    }
  }
}

/* Word positions grouped by the line they are written on */
function linesOf(words: Point[]): number[][] {
  const lines: number[][] = [];
  words.forEach(({ y }, k) => {
    if (k === 0 || y - words[k - 1].y > 5) lines.push([]);
    lines[lines.length - 1].push(k);
  });
  return lines;
}

/* ---------- paths ---------- */

function pathLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

function nodeAt(points: Point[], distance: number): number {
  let left = distance;
  for (let i = 1; i < points.length; i++) {
    const step = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (left < step) return i - 1;
    left -= step;
  }
  return points.length - 1;
}

function along(points: Point[], distance: number): Point & { t: number; vertical: boolean } {
  let left = distance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= step || i === points.length - 1) {
      const t = step ? clamp(left / step) : 0;
      return {
        x: mix(a.x, b.x, t),
        y: mix(a.y, b.y, t),
        t,
        vertical: Math.abs(b.y - a.y) > Math.abs(b.x - a.x),
      };
    }
    left -= step;
  }
  return { ...points[0], t: 0, vertical: false };
}
