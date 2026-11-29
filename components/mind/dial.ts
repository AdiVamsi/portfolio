/*
 * The dial: one line of words that reshapes itself.
 *
 * Every tick is one word of one fact. At rest the ticks form a circle around the introduction.
 * While someone asks, the circle folds into a frame around the question box and matching words
 * fly off it into the answer. On scroll it unrolls into a ruler that marks what is being read.
 * Plain canvas, no React.
 */

export type Point = { x: number; y: number };

export type Box = { left: number; top: number; width: number; height: number };

export type DialFact = { words: string[]; group: string; project?: string };

/* Where the circle and the frame currently are, in viewport pixels */
export type Stage = { circle: { x: number; y: number; r: number }; frame: Box };

export type Assembly = {
  fact: number;
  /* Centre of each word in page pixels, in reading order */
  words: Point[];
  font: string;
  ink: string;
  onTakeoff: () => void;
  onLanded: () => void;
};

/* A project pipeline near the screen, in viewport pixels */
export type Flow = { project: string; nodes: Point[] };

type Landing = Assembly & { since: number; landed: boolean };

type Comet = { word: string; along: number; speed: number; node: number };

const TICK = 0;
const FLY = 1;
const HOME = 2;

const MINT = [0, 200, 150];
const INK = [10, 10, 10];
/* Resting ticks. Light enough that blending into mint stays clean. */
const REST = [178, 187, 184];

const STRENGTHS = 10;
/* The folded dial is the border of the question box */
const FRAME_RADIUS = 16;
const RULER_Y = 19;
const SECONDS_PER_TURN = 60;

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const rgba = (rgb: number[], alpha: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;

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
  private readonly cos: Float32Array;
  private readonly sin: Float32Array;
  private readonly size: Float32Array;
  private readonly frameX: Float32Array;
  private readonly frameY: Float32Array;
  private readonly frameNx: Float32Array;
  private readonly frameNy: Float32Array;
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly tx: Float32Array;
  private readonly ty: Float32Array;
  private readonly wait: Float32Array;
  private readonly morph: Float32Array;
  private readonly mode: Uint8Array;

  /* One entry per fact */
  private readonly from: Float32Array;
  private readonly until: Float32Array;
  private readonly heat: Float32Array;
  private readonly goalHeat: Float32Array;
  private readonly lift: Float32Array;
  private readonly goalLift: Float32Array;
  private readonly read: Float32Array;
  private readonly goalRead: Float32Array;
  private readonly fonts: string[] = [];
  private readonly inks: string[] = [];
  private readonly baseline = new Map<string, number>();

  private readonly groups: Array<{ name: string; from: number; until: number; read: number }> = [];
  private readonly landings = new Map<number, Landing>();

  private stage: () => Stage | null = () => null;
  private flows: () => Flow[] = () => [];
  private now: Stage | null = null;
  private framed = { width: 0, height: 0 };

  private fold = 0;
  private goalFold = 0;
  private unroll = 0;
  private flat = 0;
  private goalFlat = 0;
  private asked = 0;
  private goalAsked = 0;
  private drawn = 0;
  private wave: number | null = null;
  private pointer: Point | null = null;
  private hovered = -1;
  private clear: Box[] = [];

  private spokenFact = -1;
  private spokenWord = '';
  private spokenSince = 0;

  private readonly comets = new Map<string, Comet[]>();
  private readonly pulses = new Map<string, number[]>();

  private family = 'sans-serif';
  private handle = 0;
  private last = 0;
  private time = 0;
  private odd = false;
  private lastActive = 0;
  private lastScroll = -1;
  private dirty = true;
  private painted = false;

  constructor(
    canvas: HTMLCanvasElement,
    facts: DialFact[],
    options: { still: boolean; order: string[] },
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
    [this.u, this.cos, this.sin, this.size] = [floats(), floats(), floats(), floats()];
    [this.frameX, this.frameY, this.frameNx, this.frameNy] = [
      floats(),
      floats(),
      floats(),
      floats(),
    ];
    [this.x, this.y, this.vx, this.vy] = [floats(), floats(), floats(), floats()];
    [this.tx, this.ty, this.wait, this.morph] = [floats(), floats(), floats(), floats()];
    this.mode = new Uint8Array(total);
    [this.from, this.until, this.lift, this.goalLift] = [
      perFact(),
      perFact(),
      perFact(),
      perFact(),
    ];
    this.heat = perFact();
    this.goalHeat = perFact();
    this.read = perFact();
    this.goalRead = perFact();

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

    const WORD = 1;
    const BETWEEN_FACTS = 1.6;
    const BETWEEN_GROUPS = 9;
    const sequence = options.order.map((name) => ({
      name,
      members: facts.map((_, f) => f).filter((f) => facts[f].group === name),
    }));
    const span = sequence.reduce(
      (sum, { members }) =>
        sum +
        BETWEEN_GROUPS +
        members.reduce((inner, f) => inner + facts[f].words.length * WORD + BETWEEN_FACTS, 0),
      0,
    );
    let at = BETWEEN_GROUPS / 2;
    for (const { name, members } of sequence) {
      const start = at / span;
      for (const f of members) {
        this.from[f] = at / span;
        for (let k = 0; k < facts[f].words.length; k++) {
          const i = this.first[f] + k;
          this.u[i] = (at + 0.5) / span;
          /* Starts at six o'clock and runs clockwise, so it opens at the bottom */
          const angle = Math.PI / 2 + this.u[i] * Math.PI * 2;
          this.cos[i] = Math.cos(angle);
          this.sin[i] = Math.sin(angle);
          at += WORD;
        }
        this.until[f] = at / span;
        at += BETWEEN_FACTS;
      }
      this.groups.push({ name, from: start, until: at / span, read: 0 });
      at += BETWEEN_GROUPS;
    }
  }

  get words(): number {
    return this.count;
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
    this.width = width;
    this.height = height;
    this.density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * this.density);
    canvas.height = Math.round(height * this.density);
    this.family = getComputedStyle(canvas).fontFamily;
    this.baseline.clear();
    this.dirty = true;
  }

  setStage(read: () => Stage | null): void {
    this.stage = read;
    this.dirty = true;
  }

  setFlows(read: () => Flow[]): void {
    this.flows = read;
  }

  /* Fold into the frame around the question box, or open back into the dial */
  setAsking(value: boolean): void {
    this.goalFold = value ? 1 : 0;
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

  setRefused(value: boolean): void {
    this.goalFlat = value ? 1 : 0;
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

  /* ---------- finding facts on the dial ---------- */

  /* The fact under a viewport point, if the pointer is on the line */
  factAt(point: Point, reach: number): number {
    if (!this.now || this.fold > 0.2 || this.unroll > 0.2) return -1;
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

  /* The middle of a fact on the dial and the direction pointing away from it */
  placeOf(f: number): { x: number; y: number; nx: number; ny: number } | null {
    if (!this.now) return null;
    const angle = Math.PI / 2 + ((this.from[f] + this.until[f]) / 2) * Math.PI * 2;
    const { x, y, r } = this.now.circle;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    return { x: x + nx * r, y: y + ny * r, nx, ny };
  }

  /* ---------- words into sentences ---------- */

  assemble(list: Assembly[]): void {
    const next = new Set(list.map((item) => item.fact));
    for (const f of [...this.landings.keys()]) if (!next.has(f)) this.release(f);

    const scroll = window.scrollY;
    for (const item of list) {
      const before = this.landings.get(item.fact);
      this.fonts[item.fact] = item.font;
      this.inks[item.fact] = item.ink;
      const start = this.first[item.fact];

      if (this.still) {
        this.landings.set(item.fact, { ...item, since: this.time, landed: true });
        for (let k = 0; k < item.words.length; k++) this.mode[start + k] = FLY;
        item.onLanded();
        continue;
      }

      /* Already sitting exactly there */
      const unmoved =
        before?.words.length === item.words.length &&
        before.words.every(
          (point, k) =>
            Math.abs(point.x - item.words[k].x) < 0.5 && Math.abs(point.y - item.words[k].y) < 0.5,
        );
      if (before && unmoved) {
        this.landings.set(item.fact, { ...item, since: before.since, landed: before.landed });
        if (before.landed) item.onLanded();
        else item.onTakeoff();
        continue;
      }

      item.onTakeoff();
      item.words.forEach((target, k) => {
        const i = start + k;
        if (before?.landed) {
          this.x[i] = before.words[k]?.x ?? this.x[i];
          this.y[i] = before.words[k]?.y ?? this.y[i];
          this.vx[i] = 0;
          this.vy[i] = 0;
        } else if (!before) {
          if (this.mode[i] === TICK) {
            const pose = this.pose(i);
            this.x[i] = pose ? pose.x + pose.nx * 8 : target.x;
            this.y[i] = pose ? pose.y + pose.ny * 8 + scroll : target.y;
            /* Spring off the line before turning towards the sentence */
            const kick = 260 + (k % 5) * 46;
            this.vx[i] = (pose?.nx ?? 0) * kick;
            this.vy[i] = (pose?.ny ?? 0) * kick;
            this.morph[i] = 0;
          }
        }
        this.mode[i] = FLY;
        this.tx[i] = target.x;
        this.ty[i] = target.y;
        this.wait[i] = before ? 0 : k * 0.012;
      });
      this.landings.set(item.fact, { ...item, since: this.time, landed: false });
    }
    this.dirty = true;
  }

  private release(f: number): void {
    const landing = this.landings.get(f);
    this.landings.delete(f);
    if (!landing) return;
    const start = this.first[f];
    landing.words.forEach((target, k) => {
      const i = start + k;
      if (landing.landed) {
        this.x[i] = target.x;
        this.y[i] = target.y;
        this.vx[i] = 0;
        this.vy[i] = 0;
        this.morph[i] = 1;
      }
      this.mode[i] = this.still ? TICK : HOME;
      this.wait[i] = this.still ? 0 : (k % 7) * 0.012;
    });
  }

  /* ---------- shape ---------- */

  /* Points along a rounded rectangle, from the bottom centre clockwise */
  private traceFrame(box: Box): void {
    const { width, height } = box;
    if (Math.abs(width - this.framed.width) < 0.5 && Math.abs(height - this.framed.height) < 0.5) {
      return;
    }
    this.framed = { width, height };
    const w = width;
    const h = height;
    const r = Math.min(FRAME_RADIUS, h / 2);
    const arc = (Math.PI / 2) * r;
    const flatX = w / 2 - r;
    const flatY = h - r * 2;
    const total = flatX * 4 + flatY * 2 + arc * 4;
    const corner = (cx: number, cy: number, start: number, t: number) => {
      const angle = start + (Math.PI / 2) * t;
      const nx = Math.cos(angle);
      const ny = Math.sin(angle);
      return [cx + nx * r, cy + ny * r, nx, ny];
    };

    for (let i = 0; i < this.count; i++) {
      let left = this.u[i] * total;
      let at: number[];
      if (left <= flatX) at = [-left, h / 2, 0, 1];
      else if ((left -= flatX) <= arc) at = corner(-flatX, h / 2 - r, Math.PI / 2, left / arc);
      else if ((left -= arc) <= flatY) at = [-w / 2, h / 2 - r - left, -1, 0];
      else if ((left -= flatY) <= arc) at = corner(-flatX, -h / 2 + r, Math.PI, left / arc);
      else if ((left -= arc) <= flatX * 2) at = [-flatX + left, -h / 2, 0, -1];
      else if ((left -= flatX * 2) <= arc) {
        at = corner(flatX, -h / 2 + r, Math.PI * 1.5, left / arc);
      } else if ((left -= arc) <= flatY) at = [w / 2, -h / 2 + r + left, 1, 0];
      else if ((left -= flatY) <= arc) at = corner(flatX, h / 2 - r, 0, left / arc);
      else at = [flatX - (left - arc), h / 2, 0, 1];
      [this.frameX[i], this.frameY[i], this.frameNx[i], this.frameNy[i]] = at;
    }
  }

  /* How far tick i has folded. The top goes first, so the circle seems to collapse downwards. */
  private folded(i: number): number {
    if (this.fold <= 0) return 0;
    if (this.fold >= 1) return 1;
    const away = Math.abs(this.u[i] * 2 - 1);
    return ease(clamp(this.fold * 1.2 - 0.2 * away));
  }

  /* Where a tick stands and which way it points, in viewport pixels */
  private pose(i: number): { x: number; y: number; nx: number; ny: number } | null {
    if (!this.now) return null;
    const { circle, frame } = this.now;
    /* Small circles carry the words on three tracks, so ticks stay apart */
    const track = circle.r < 260 ? (i % 3) * 9 : 0;
    const r = circle.r + track;
    let x = circle.x + this.cos[i] * r;
    let y = circle.y + this.sin[i] * r;
    let nx = this.cos[i];
    let ny = this.sin[i];

    const m = this.folded(i);
    if (m > 0) {
      const fx = frame.left + frame.width / 2 + this.frameX[i];
      const fy = frame.top + frame.height / 2 + this.frameY[i];
      x = mix(x, fx, m);
      y = mix(y, fy, m);
      nx = mix(nx, this.frameNx[i], m);
      ny = mix(ny, this.frameNy[i], m);
    }
    if (this.unroll > 0) {
      const s = ease(this.unroll);
      x = mix(x, mix(18, this.width - 18, this.u[i]), s);
      y = mix(y, RULER_Y, s);
      nx = mix(nx, 0, s);
      ny = mix(ny, -1, s);
    }
    const length = Math.hypot(nx, ny) || 1;
    return { x, y, nx: nx / length, ny: ny / length };
  }

  /* ---------- animation ---------- */

  private frame(now: number): void {
    if (document.hidden) {
      this.last = now;
      return;
    }
    const scroll = window.scrollY;
    this.now = this.stage();
    if (!this.now) return;
    this.traceFrame(this.now.frame);
    const goalUnroll = clamp((scroll - 90) / 460);
    const flows = this.flows();

    if (this.still) {
      if (!this.dirty && this.lastScroll === scroll) return;
      this.lastScroll = scroll;
      this.dirty = false;
      this.fold = this.goalFold;
      this.flat = this.goalFlat;
      this.asked = this.goalAsked;
      this.unroll = goalUnroll > 0.5 ? 1 : 0;
      this.drawn = 1;
      this.heat.set(this.goalHeat);
      this.read.set(this.goalRead);
      this.lift.set(this.goalLift);
      this.draw(scroll, []);
      return;
    }

    /* Nothing but the second hand is moving: half the frames look the same */
    const lively =
      this.dirty ||
      this.wave !== null ||
      this.drawn < 1 ||
      scroll !== this.lastScroll ||
      flows.length > 0 ||
      this.fold !== this.goalFold ||
      this.landingsBusy() ||
      this.time - this.lastActive < 0.9;
    this.odd = !this.odd;
    if (!lively && this.odd) return;
    this.lastScroll = scroll;
    this.dirty = false;

    const dt = Math.min((now - this.last) / 1000, 1 / 24);
    this.last = now;
    this.time += dt;
    this.unroll = goalUnroll;
    this.move(dt, scroll, flows);
    this.draw(scroll, flows);
  }

  private busyCount = 0;

  private landingsBusy(): boolean {
    return this.busyCount > 0;
  }

  private move(dt: number, scroll: number, flows: Flow[]): void {
    const soft = 1 - Math.exp(-dt * 7);
    this.flat += (this.goalFlat - this.flat) * soft;
    this.asked += (this.goalAsked - this.asked) * soft;
    this.drawn = Math.min(1, this.drawn + dt / 1.5);
    const step = dt / 0.72;
    if (this.fold < this.goalFold) this.fold = Math.min(this.goalFold, this.fold + step);
    else if (this.fold > this.goalFold) this.fold = Math.max(this.goalFold, this.fold - step);
    for (let f = 0; f < this.facts.length; f++) {
      this.heat[f] += (this.goalHeat[f] - this.heat[f]) * soft;
      this.lift[f] += (this.goalLift[f] - this.lift[f]) * soft;
      this.read[f] += (this.goalRead[f] - this.read[f]) * soft;
    }
    if (this.wave !== null && this.time - this.wave > 1.3) this.wave = null;

    let busy = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.mode[i] === TICK) continue;
      const f = this.fact[i];
      if (this.mode[i] === FLY && this.landings.get(f)?.landed) continue;
      busy += 1;
      if (this.wait[i] > 0) {
        this.wait[i] -= dt;
        continue;
      }

      let goalX = this.tx[i];
      let goalY = this.ty[i];
      let pull = 92;
      let drag = 17.5;
      if (this.mode[i] === HOME) {
        const pose = this.pose(i);
        goalX = pose?.x ?? goalX;
        goalY = (pose?.y ?? goalY) + scroll;
        pull = 120;
        drag = 21;
      }
      const dx = goalX - this.x[i];
      const dy = goalY - this.y[i];
      this.vx[i] += (dx * pull - this.vx[i] * drag) * dt;
      this.vy[i] += (dy * pull - this.vy[i] * drag) * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      const distance = Math.hypot(dx, dy);

      if (this.mode[i] === FLY) {
        const near = 1 - clamp((distance - 6) / 120);
        this.morph[i] += (near - this.morph[i]) * (1 - Math.exp(-dt * 15));
      } else {
        this.morph[i] *= Math.exp(-dt * 11);
        if (distance < 5 && this.morph[i] < 0.05) this.mode[i] = TICK;
      }
    }
    this.busyCount = busy;

    for (const [f, landing] of this.landings) {
      if (landing.landed) continue;
      const start = this.first[f];
      const arrived =
        this.time - landing.since > 1.6 ||
        landing.words.every(
          (target, k) =>
            this.wait[start + k] <= 0 &&
            Math.abs(target.x - this.x[start + k]) < 0.6 &&
            Math.abs(target.y - this.y[start + k]) < 0.6,
        );
      if (arrived) {
        landing.landed = true;
        landing.onLanded();
      }
    }

    this.runPipelines(dt, flows);
  }

  /* ---------- drawing ---------- */

  private draw(scroll: number, flows: Flow[]): void {
    const { context, density } = this;
    const idle = this.unroll >= 1 && !flows.length && !this.busyCount && this.width < 700;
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
    const { context, height } = this;
    /* Resting and mint strokes are layered, so blends stay clean instead of going murky */
    const layers = [REST, MINT].map((colour) => ({
      colour,
      levels: Array.from({ length: STRENGTHS + 1 }, () => new Path2D()),
    }));
    const open = 1 - this.unroll;
    const resting = open * (1 - this.fold);
    const waveAt = this.wave === null ? -1 : (this.time - this.wave) / 1.3;
    const magnet = this.magnet();
    const tight = this.now !== null && this.now.circle.r < 260;

    for (let i = 0; i < this.count; i++) {
      if (this.mode[i] !== TICK) continue;
      const pose = this.pose(i);
      if (!pose || pose.y < -40 || pose.y > height + 40) continue;
      const f = this.fact[i];
      const at = this.u[i];
      const m = this.folded(i);

      /* Drawn in one sweep from twelve o'clock round both sides */
      const entered = clamp((this.drawn * 1.25 - Math.abs(at * 2 - 1)) / 0.25);
      if (entered <= 0) continue;

      let length = mix(tight ? this.size[i] * 0.42 + 1 : this.size[i], 1.8, m);
      length = mix(length, 2 + this.size[i] * 0.2, ease(this.unroll));
      let strength = mix(0.95, 0.75, m);
      let mint = 0;

      if (resting > 0.01) {
        const near = Math.exp(-((apart(at, hand) / 0.013) ** 2)) * resting;
        length += near * (tight ? 7 : 19);
        mint = Math.max(mint, near * 1.5);
        if (magnet) {
          const pulled = Math.exp(-((apart(at, magnet.at) / 0.017) ** 2)) * magnet.force * resting;
          length += pulled * 13;
          mint = Math.max(mint, pulled);
        }
        const lift = this.lift[f] * resting;
        length += lift * 10;
        mint = Math.max(mint, lift * 1.2);
      }

      if (this.asked > 0.01) {
        const heat = this.heat[f] * this.asked * open;
        length += heat * 12;
        mint = Math.max(mint, heat * 1.6);
        strength = mix(strength, mix(0.5, 1, heat), this.asked * open);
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
      length = mix(length, 1.2, this.flat);
      mint *= 1 - this.flat;
      strength = mix(strength, 0.5, this.flat);
      /* Faint while crossing the introduction */
      strength *= 1 - 0.6 * Math.sin(Math.PI * m);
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
    }

    context.lineWidth = this.density > 1 ? 0.9 : 1;
    context.lineCap = 'butt';
    for (const { colour, levels } of layers) {
      levels.forEach((path, level) => {
        if (!level) return;
        context.strokeStyle = rgba(colour, level / STRENGTHS);
        context.stroke(path);
      });
    }
  }

  /* Ticks near the pointer rise towards it */
  private magnet(): { at: number; force: number } | null {
    if (!this.pointer || !this.now) return null;
    const { x, y, r } = this.now.circle;
    const px = this.pointer.x - x;
    const py = this.pointer.y - window.scrollY - y;
    const force = Math.exp(-(((Math.hypot(px, py) - r) / 46) ** 2));
    if (force < 0.03) return null;
    const turn = (Math.atan2(py, px) - Math.PI / 2) / (Math.PI * 2);
    return { at: ((turn % 1) + 1) % 1, force };
  }

  /* Names round the dial, or the one being read on the ruler */
  private drawGroups(spoken: Box | null): void {
    if (!this.now) return;
    const { context } = this;
    const { x, y, r } = this.now.circle;
    const away = Math.max(this.unroll, this.fold);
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
    const away = Math.max(this.unroll, this.fold);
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
    const { context, density } = this;
    context.lineCap = 'round';
    for (let i = 0; i < this.count; i++) {
      if (this.mode[i] === TICK || this.morph[i] > 0.75) continue;
      const f = this.fact[i];
      if (this.mode[i] === FLY && this.landings.get(f)?.landed) continue;
      const y = this.y[i] - scroll;
      if (y < -40 || y > this.height + 40) continue;
      const speed = Math.hypot(this.vx[i], this.vy[i]) || 1;
      const length = clamp(speed / 46, 2, 15);
      context.strokeStyle = rgba(MINT, 0.85 * (1 - this.morph[i]));
      context.lineWidth = 1.3;
      context.beginPath();
      context.moveTo(this.x[i], y);
      context.lineTo(
        this.x[i] - (this.vx[i] / speed) * length,
        y - (this.vy[i] / speed) * length,
      );
      context.stroke();
    }

    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    let font = '';
    for (let i = 0; i < this.count; i++) {
      const morph = this.morph[i];
      if (this.mode[i] === TICK || morph < 0.04) continue;
      const f = this.fact[i];
      if (this.mode[i] === FLY && this.landings.get(f)?.landed) continue;
      const wanted = this.fonts[f];
      if (!wanted) continue;
      if (wanted !== font) {
        font = wanted;
        context.font = wanted;
      }
      const y = this.y[i] - scroll;
      /* A handful of sizes, so the browser can reuse the glyphs it has drawn */
      const scale = Math.round((0.3 + 0.7 * morph) * 8) / 8;
      context.globalAlpha = morph;
      context.fillStyle = this.inks[f];
      context.setTransform(
        density * scale,
        0,
        0,
        density * scale,
        this.x[i] * density,
        (y + this.rise(font) * scale) * density,
      );
      context.fillText(this.word[i], 0, 0);
    }
    context.globalAlpha = 1;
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
