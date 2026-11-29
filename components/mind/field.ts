/*
 * The field of words behind the page.
 *
 * Every dot is one word of one fact. Dots rest in clusters (one per fact), fly together into
 * sentences when a question finds them, and run through the project pipelines on scroll.
 * Plain canvas, page coordinates throughout, no React.
 */

export type Point = { x: number; y: number };

export type Box = { left: number; top: number; width: number; height: number };

export type FieldFact = { words: string[]; label: string; project?: string };

export type Assembly = {
  fact: number;
  /* Centre of each word, in reading order */
  words: Point[];
  font: string;
  ink: string;
  /* Where the thread back to the source may attach */
  left: Point;
  right: Point;
  onTakeoff: () => void;
  onLanded: () => void;
};

export type Flow = { project: string; nodes: Point[]; start: Point; gutter: boolean };

type Landing = Assembly & { since: number; landed: boolean };

type Whisper = { i: number; since: number; life: number };

const FIELD = 0;
const ASSEMBLE = 1;
const FLOW = 2;

const MINT = [0, 200, 150];
const INK = [10, 10, 10];
const GREY = [158, 164, 168];

const LANES = [0.12, 0.62, 0.95, 0.34, 0.8, 0.48];
/* Dot sprites: one row per colour, one column per size */
const DOT_SIZES = 12;
const DOT_STEP = 0.2;
const DOT_CELL = 8;
/* Glows are blurs, so a third of the pixels looks the same */
const GLOW_SCALE = 0.34;

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rgba = (rgb: number[], alpha: number) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;

/* Same scatter on every visit */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class MindField {
  private readonly context: CanvasRenderingContext2D;
  private readonly facts: FieldFact[];
  private readonly still: boolean;
  private readonly random = seeded(20260110);

  private width = 0;
  private height = 0;
  private density = 1;
  private hero: Box = { left: 0, top: 0, width: 0, height: 0 };
  private column: Box = { left: 0, top: 0, width: 0, height: 0 };
  /* Content the field flows around */
  private obstacles: Box[] = [];
  /* Areas kept clear so text over the field stays readable */
  private clear: Box[] = [];
  private whispers: Whisper[] = [];
  private nextWhisper = 0;
  private scored = 0;
  private goalScored = 0;

  /* One entry per word */
  private readonly count: number;
  private readonly first: number[] = [];
  private readonly fact: Uint16Array;
  private readonly word: string[] = [];
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly ox: Float32Array;
  private readonly oy: Float32Array;
  private readonly tx: Float32Array;
  private readonly ty: Float32Array;
  private readonly depth: Float32Array;
  private readonly size: Float32Array;
  private readonly phase: Float32Array;
  private readonly spin: Float32Array;
  private readonly wait: Float32Array;
  private readonly morph: Float32Array;
  private readonly along: Float32Array;
  private readonly speed: Float32Array;
  private readonly node: Int8Array;
  private readonly mode: Uint8Array;
  private readonly inky: Uint8Array;
  private readonly spoken: Uint8Array;

  /* One entry per fact */
  private readonly cx: Float32Array;
  private readonly cy: Float32Array;
  private readonly goalX: Float32Array;
  private readonly goalY: Float32Array;
  private readonly glow: Float32Array;
  private readonly goalGlow: Float32Array;
  private readonly fonts: string[] = [];
  private readonly inks: string[] = [];
  private readonly baseline = new Map<string, number>();
  private readonly voice: Float32Array;
  private family = 'sans-serif';
  private sprite: HTMLCanvasElement | null = null;
  private dots: HTMLCanvasElement | null = null;
  /* Glows and lines live behind the text and are repainted only when they change */
  private glows: CanvasRenderingContext2D | null = null;
  private lines: CanvasRenderingContext2D | null = null;
  private backdropDirty = true;
  private lastActive = 0;
  private odd = false;

  private order: number[];
  private links: Array<[number, number]> = [];
  private spreadScale = 1;
  private linkReach = 160;

  private readonly landings = new Map<number, Landing>();
  private refused = 0;
  private goalRefused = 0;
  private hovered = -1;
  private pointer: Point | null = null;
  private parallax: Point = { x: 0, y: 0 };
  private wave: { x: number; y: number; since: number } | null = null;
  private born = 0;

  private readFlows: () => Flow[] = () => [];
  private readonly running = new Set<string>();
  private readonly pulses = new Map<string, number[]>();
  /* At most one word is read aloud per stretch of pipeline */
  private readonly speakers = new Map<string, number>();

  private handle = 0;
  private last = 0;
  private time = 0;
  private dirty = true;
  private painted = false;
  private busy = false;
  /* Clusters are on their way somewhere, or changing brightness */
  private moving = true;
  private lastScroll = -1;
  private slow = 0;

  constructor(canvas: HTMLCanvasElement, facts: FieldFact[], options: { still: boolean }) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable');
    this.context = context;
    this.facts = facts;
    this.still = options.still;

    const total = facts.reduce((sum, item) => sum + item.words.length, 0);
    const floats = () => new Float32Array(total);
    this.count = total;
    this.fact = new Uint16Array(total);
    this.x = floats();
    this.y = floats();
    this.vx = floats();
    this.vy = floats();
    this.ox = floats();
    this.oy = floats();
    this.tx = floats();
    this.ty = floats();
    this.depth = floats();
    this.size = floats();
    this.phase = floats();
    this.spin = floats();
    this.wait = floats();
    this.morph = floats();
    this.along = floats();
    this.speed = floats();
    this.voice = floats();
    this.node = new Int8Array(total);
    this.mode = new Uint8Array(total);
    this.inky = new Uint8Array(total);
    this.spoken = new Uint8Array(total);

    const perFact = () => new Float32Array(facts.length);
    this.cx = perFact();
    this.cy = perFact();
    this.goalX = perFact();
    this.goalY = perFact();
    this.glow = perFact().fill(1);
    this.goalGlow = perFact().fill(1);
    this.order = facts.map((_, index) => index);

    let i = 0;
    facts.forEach((item, f) => {
      this.first.push(i);
      item.words.forEach((word) => {
        const angle = this.random() * Math.PI * 2;
        const radius = Math.sqrt(-2 * Math.log(1 - this.random() * 0.93));
        this.fact[i] = f;
        this.word.push(word);
        this.ox[i] = Math.cos(angle) * radius;
        this.oy[i] = Math.sin(angle) * radius;
        this.depth[i] = this.random();
        this.size[i] = 0.75 + Math.min(1.9, word.length * 0.15) * (0.6 + 0.4 * this.depth[i]);
        this.phase[i] = this.random() * Math.PI * 2;
        this.spin[i] = (this.random() - 0.5) * 0.22;
        this.speed[i] = 92 + this.random() * 46;
        this.inky[i] = this.random() < 0.26 ? 1 : 0;
        i += 1;
      });
      /* The longest words are the ones read aloud in the pipelines */
      item.words
        .map((word, position) => [word.replace(/[^a-z]/gi, '').length, position] as const)
        .sort((a, b) => b[0] - a[0])
        .slice(0, 3)
        .forEach(([length, position]) => {
          if (length >= 6) this.spoken[this.first[f] + position] = 1;
        });
    });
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
    this.density = Math.min(window.devicePixelRatio || 1, this.slow > 1 ? 1 : 2);
    canvas.width = Math.round(width * this.density);
    canvas.height = Math.round(height * this.density);
    this.family = getComputedStyle(canvas).fontFamily;
    this.baseline.clear();
    this.dots = null;
    this.sizeBackdrop();
    this.dirty = true;
  }

  attachBackdrop(glows: HTMLCanvasElement, lines: HTMLCanvasElement): void {
    this.glows = glows.getContext('2d');
    this.lines = lines.getContext('2d');
    this.sizeBackdrop();
  }

  private sizeBackdrop(): void {
    const fit = (layer: CanvasRenderingContext2D | null, scale: number) => {
      if (!layer || !this.hero.width) return;
      layer.canvas.width = Math.round(this.hero.width * scale);
      layer.canvas.height = Math.round(this.hero.height * scale);
    };
    fit(this.glows, GLOW_SCALE);
    fit(this.lines, this.density);
    this.backdropDirty = true;
  }

  /* Where the field may live: the hero, minus everything people need to read */
  setStage(hero: Box, column: Box, obstacles: Box[]): void {
    const firstTime = this.hero.width === 0;
    const close = (a: Box, b: Box) =>
      Math.abs(a.left - b.left) < 6 &&
      Math.abs(a.top - b.top) < 6 &&
      Math.abs(a.width - b.width) < 12 &&
      Math.abs(a.height - b.height) < 12;
    const unchanged =
      !firstTime &&
      close(this.hero, hero) &&
      this.obstacles.length === obstacles.length &&
      this.obstacles.every((box, index) => close(box, obstacles[index]));
    const resized = this.hero.width !== hero.width || this.hero.height !== hero.height;
    this.hero = hero;
    this.column = column;
    if (resized) this.sizeBackdrop();
    if (unchanged) return;

    this.obstacles = obstacles;
    this.arrange();

    if (firstTime) {
      this.cx.set(this.goalX);
      this.cy.set(this.goalY);
      /* Everything starts as one point behind the portrait, then spreads out */
      const portrait = obstacles[0] ?? column;
      const centreX = portrait.left + portrait.width / 2;
      const centreY = portrait.top + portrait.height / 2;
      for (let i = 0; i < this.count; i++) {
        if (this.still) this.settle(i);
        else {
          const angle = this.random() * Math.PI * 2;
          const push = 120 + this.random() * 900;
          this.x[i] = centreX;
          this.y[i] = centreY;
          this.vx[i] = Math.cos(angle) * push;
          this.vy[i] = Math.sin(angle) * push;
          this.wait[i] = this.random() * 0.25;
        }
      }
    } else if (this.still) {
      this.cx.set(this.goalX);
      this.cy.set(this.goalY);
      for (let i = 0; i < this.count; i++) if (this.mode[i] === FIELD) this.settle(i);
    }
    this.dirty = true;
  }

  /* Seat facts with similar meaning next to each other */
  setMeaning(vectors: Array<Float32Array | null>): void {
    const size = this.facts.length;
    const similarity = (a: number, b: number) => {
      const left = vectors[a];
      const right = vectors[b];
      if (!left || !right) return 0;
      let sum = 0;
      for (let i = 0; i < left.length; i++) sum += left[i] * right[i];
      return sum;
    };

    const distance: number[][] = Array.from({ length: size }, (_, a) =>
      Array.from({ length: size }, (_, b) => 1 - similarity(a, b)),
    );

    /* Nearest neighbour tour, then untangle it */
    const tour = [0];
    const left = new Set(this.order.filter((index) => index !== 0));
    while (left.size) {
      const from = tour[tour.length - 1];
      let best = -1;
      for (const candidate of left) {
        if (best < 0 || distance[from][candidate] < distance[from][best]) best = candidate;
      }
      tour.push(best);
      left.delete(best);
    }
    for (let pass = 0, improved = true; improved && pass < 24; pass++) {
      improved = false;
      for (let a = 0; a < size - 1; a++) {
        for (let b = a + 2; b < size - (a === 0 ? 1 : 0); b++) {
          const next = (b + 1) % size;
          const before = distance[tour[a]][tour[a + 1]] + distance[tour[b]][tour[next]];
          const after = distance[tour[a]][tour[b]] + distance[tour[a + 1]][tour[next]];
          if (after < before - 1e-6) {
            const flipped = tour.slice(a + 1, b + 1).reverse();
            tour.splice(a + 1, flipped.length, ...flipped);
            improved = true;
          }
        }
      }
    }
    this.order = tour;

    const links = new Map<string, [number, number]>();
    for (let a = 0; a < size; a++) {
      const nearest = distance[a]
        .map((value, b) => [value, b] as const)
        .filter(([value, b]) => b !== a && value < 0.62)
        .sort((p, q) => p[0] - q[0])
        .slice(0, 2);
      for (const [, b] of nearest) links.set([a, b].sort((p, q) => p - q).join('-'), [a, b]);
    }
    this.links = [...links.values()];
    this.arrange();
    if (this.still) {
      this.cx.set(this.goalX);
      this.cy.set(this.goalY);
      for (let i = 0; i < this.count; i++) this.settle(i);
    }
    this.dirty = true;
  }

  setFlowSource(read: () => Flow[]): void {
    this.readFlows = read;
  }

  /* How strongly each fact answers the current question, or null when nothing is asked */
  setRelevance(scores: number[] | null): void {
    const top = scores ? Math.max(0.0001, ...scores) : 1;
    this.goalScored = scores ? 1 : 0;
    for (let f = 0; f < this.facts.length; f++) {
      this.goalGlow[f] = scores ? 0.3 + 0.7 * clamp((scores[f] ?? 0) / top) ** 1.8 : 1;
    }
    this.dirty = true;
  }

  setRefused(value: boolean): void {
    this.goalRefused = value ? 1 : 0;
    this.dirty = true;
  }

  setClear(boxes: Box[]): void {
    this.clear = boxes;
    this.dirty = true;
  }

  /* Page position of a fact's cluster */
  centreOf(f: number): Point {
    return { x: this.hero.left + this.cx[f], y: this.hero.top + this.cy[f] };
  }

  setPointer(point: Point | null): void {
    this.pointer = point;
    this.lastActive = this.time;
  }

  ripple(origin: Point): void {
    if (!this.still) this.wave = { ...origin, since: this.time };
  }

  /* The fact under a page point, if any */
  factAt(point: Point, reach = 30): number {
    let best = -1;
    let nearest = reach * reach;
    for (let f = 0; f < this.facts.length; f++) {
      const dx = this.hero.left + this.cx[f] - point.x;
      const dy = this.hero.top + this.cy[f] - point.y;
      const distance = dx * dx + dy * dy;
      if (distance < nearest) {
        nearest = distance;
        best = f;
      }
    }
    return best;
  }

  hover(f: number): void {
    if (f === this.hovered) return;
    this.hovered = f;
    this.dirty = true;
    this.backdropDirty = true;
  }

  /* ---------- words into sentences ---------- */

  assemble(list: Assembly[]): void {
    const next = new Set(list.map((item) => item.fact));
    for (const f of [...this.landings.keys()]) if (!next.has(f)) this.release(f);

    for (const item of list) {
      const before = this.landings.get(item.fact);
      this.fonts[item.fact] = item.font;
      this.inks[item.fact] = item.ink;

      if (this.still) {
        this.landings.set(item.fact, { ...item, since: this.time, landed: true });
        item.onLanded();
        continue;
      }

      /* Already sitting exactly there */
      const unmoved = before?.words.every(
        (point, position) =>
          Math.abs(point.x - (item.words[position]?.x ?? 0)) < 0.5 &&
          Math.abs(point.y - (item.words[position]?.y ?? 0)) < 0.5,
      );
      if (before && unmoved && before.words.length === item.words.length) {
        this.landings.set(item.fact, { ...item, since: before.since, landed: before.landed });
        if (before.landed) item.onLanded();
        else item.onTakeoff();
        continue;
      }

      item.onTakeoff();
      const start = this.first[item.fact];
      item.words.forEach((target, position) => {
        const i = start + position;
        if (before?.landed) {
          this.x[i] = before.words[position]?.x ?? this.x[i];
          this.y[i] = before.words[position]?.y ?? this.y[i];
          this.vx[i] = 0;
          this.vy[i] = 0;
        } else if (!before) {
          /* Leave the cluster on a curve */
          const dx = target.x - this.x[i];
          const dy = target.y - this.y[i];
          const bend = (this.depth[i] - 0.5) * 2.6;
          this.vx[i] += -dy * bend;
          this.vy[i] += dx * bend;
        }
        this.mode[i] = ASSEMBLE;
        this.tx[i] = target.x;
        this.ty[i] = target.y;
        this.wait[i] = before ? 0 : position * 0.011 + this.depth[i] * 0.09;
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
    landing.words.forEach((target, position) => {
      const i = start + position;
      if (landing.landed) {
        this.x[i] = target.x;
        this.y[i] = target.y;
        this.vx[i] = 0;
        this.vy[i] = 0;
        this.morph[i] = this.still ? 0 : 1;
      }
      this.mode[i] = FIELD;
      this.wait[i] = this.depth[i] * 0.12;
      if (this.still) this.settle(i);
    });
  }

  /* ---------- layout ---------- */

  private arrange(): void {
    const { hero, order } = this;
    if (!hero.width) return;
    const size = order.length;
    const cell = hero.width < 760 ? 8 : 12;
    const columns = Math.ceil(hero.width / cell);
    const rows = Math.ceil(hero.height / cell);
    const margin = hero.width < 760 ? 14 : 26;
    const pad = hero.width < 760 ? 13 : 26;

    /* Free space, as a grid */
    const blocked = new Uint8Array(columns * rows);
    const free: number[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const x = (col + 0.5) * cell;
        const y = (row + 0.5) * cell;
        const outside =
          x < margin || x > hero.width - margin || y < margin || y > hero.height - margin - 12;
        const covered = this.obstacles.some(
          (box) =>
            x > box.left - hero.left - pad &&
            x < box.left - hero.left + box.width + pad &&
            y > box.top - hero.top - pad &&
            y < box.top - hero.top + box.height + pad,
        );
        if (outside || covered) blocked[row * columns + col] = 1;
        else free.push(row * columns + col);
      }
    }
    if (free.length < size) return;
    const isFree = (x: number, y: number) => {
      const col = Math.floor(x / cell);
      const row = Math.floor(y / cell);
      return (
        col >= 0 && row >= 0 && col < columns && row < rows && !blocked[row * columns + col]
      );
    };

    /* Deal the free space out around a circle, so neighbours in meaning stay neighbours */
    const centreX = hero.width / 2;
    const centreY = hero.height / 2;
    const spots = free
      .map((index) => {
        const x = ((index % columns) + 0.5) * cell;
        const y = (Math.floor(index / columns) + 0.5) * cell;
        const dx = (x - centreX) / hero.width;
        const dy = (y - centreY) / hero.height;
        return { x, y, angle: (Math.atan2(dy, dx) + Math.PI * 2.5) % (Math.PI * 2), far: Math.hypot(dx, dy) };
      })
      .sort((p, q) => p.angle - q.angle);

    const gap = clamp(Math.sqrt((free.length * cell * cell) / size) * 0.98, 15, 112);
    this.spreadScale = clamp(gap * 0.155, 3.4, 13.5);
    this.linkReach = Math.min(168, gap * 1.75);
    const px = new Float32Array(size);
    const py = new Float32Array(size);
    const seat = new Int16Array(size);
    order.forEach((f, k) => {
      seat[f] = k;
      const from = Math.floor((k / size) * spots.length);
      const until = Math.max(from + 1, Math.floor(((k + 1) / size) * spots.length));
      const slice = spots.slice(from, until).sort((p, q) => p.far - q.far);
      const spot = slice[Math.min(slice.length - 1, Math.floor(LANES[k % LANES.length] * slice.length))];
      px[k] = spot.x;
      py[k] = spot.y;
    });

    /* Longer facts take more room */
    const heft = order.map((f) => clamp(this.facts[f].words.length / 17, 0.62, 1.4));
    const mx = new Float32Array(size);
    const my = new Float32Array(size);
    for (let round = 0; round < 200; round++) {
      mx.fill(0);
      my.fill(0);
      for (const [a, b] of this.links) {
        const i = seat[a];
        const j = seat[b];
        const dx = px[j] - px[i];
        const dy = py[j] - py[i];
        const distance = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const rest = gap * 0.8;
        if (distance < rest || distance > gap * 3.2) continue;
        const pull = ((distance - rest) / distance) * 0.016;
        mx[i] += dx * pull;
        my[i] += dy * pull;
        mx[j] -= dx * pull;
        my[j] -= dy * pull;
      }
      for (let a = 0; a < size; a++) {
        for (let b = a + 1; b < size; b++) {
          const dx = px[b] - px[a];
          const dy = py[b] - py[a];
          const distance = Math.sqrt(dx * dx + dy * dy) || 0.01;
          const room = gap * 0.46 * (heft[a] + heft[b]);
          if (distance >= room) continue;
          const push = ((room - distance) / distance) * 0.22;
          mx[a] -= dx * push;
          my[a] -= dy * push;
          mx[b] += dx * push;
          my[b] += dy * push;
        }
      }
      for (let k = 0; k < size; k++) {
        const x = px[k] + clamp(mx[k], -cell, cell);
        const y = py[k] + clamp(my[k], -cell, cell);
        if (isFree(x, y)) {
          px[k] = x;
          py[k] = y;
        } else if (isFree(x, py[k])) px[k] = x;
        else if (isFree(px[k], y)) py[k] = y;
      }
    }

    order.forEach((f, k) => {
      this.goalX[f] = px[k];
      this.goalY[f] = py[k];
    });
  }

  private settle(i: number): void {
    const f = this.fact[i];
    this.x[i] = this.hero.left + this.cx[f] + this.ox[i] * this.spreadScale;
    this.y[i] = this.hero.top + this.cy[f] + this.oy[i] * this.spreadScale;
    this.vx[i] = 0;
    this.vy[i] = 0;
    this.morph[i] = 0;
  }

  /* ---------- animation ---------- */

  private frame(now: number): void {
    if (document.hidden) {
      this.last = now;
      return;
    }

    if (this.still) {
      if (this.dirty || this.backdropDirty || this.lastScroll !== window.scrollY) {
        this.lastScroll = window.scrollY;
        this.glow.set(this.goalGlow);
        this.refused = this.goalRefused;
        this.scored = this.goalScored;
        this.drawBackdrop();
        this.draw(window.scrollY, true);
        this.dirty = false;
      }
      return;
    }

    const scroll = window.scrollY;
    const heroVisible = scroll < this.hero.top + this.hero.height + 80;
    const flows = this.readFlows();

    /* A slow drift looks the same at half the frames */
    const lively =
      this.busy ||
      this.moving ||
      this.wave !== null ||
      flows.length > 0 ||
      this.born < 3 ||
      scroll !== this.lastScroll ||
      this.time - this.lastActive < 1;
    this.odd = !this.odd;
    if (!lively && this.odd) return;
    this.lastScroll = scroll;

    const elapsed = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(elapsed, 1 / 24);
    this.time += dt;
    this.born += dt;
    if (lively) this.watchSpeed(elapsed);
    this.switchFlows(flows);

    if (!heroVisible && !flows.length && !this.busy) {
      if (this.painted) {
        this.context.setTransform(1, 0, 0, 1, 0, 0);
        this.context.clearRect(0, 0, this.context.canvas.width, this.context.canvas.height);
        this.painted = false;
      }
      return;
    }

    this.move(dt, scroll, heroVisible, flows);
    if (heroVisible) {
      this.whisper(scroll);
      this.drawBackdrop();
    }
    this.draw(scroll, heroVisible, flows);
    this.painted = true;
  }

  /* Drop to one pixel per point on devices that cannot keep up */
  private watchSpeed(elapsed: number): void {
    if (this.born < 3 || this.slow > 1) return;
    this.slow = clamp(this.slow + (elapsed > 0.03 ? 0.02 : -0.01), 0, 1.01);
    if (this.slow > 1) this.resize(this.width, this.height);
  }

  private switchFlows(flows: Flow[]): void {
    const active = new Set(flows.map((flow) => flow.project));
    for (const project of active) {
      if (this.running.has(project)) continue;
      this.running.add(project);
      const flow = flows.find((item) => item.project === project);
      if (!flow) continue;
      this.pulses.set(project, flow.nodes.map(() => 0));
      let queue = 0;
      for (let f = 0; f < this.facts.length; f++) {
        if (this.facts[f].project !== project || this.landings.has(f)) continue;
        const start = this.first[f];
        for (let i = start; i < start + this.facts[f].words.length; i++) {
          this.mode[i] = FLOW;
          this.node[i] = -1;
          /* Negative distance is time still to fall before entering the path */
          this.along[i] = -(queue * 9 + this.random() * 60);
          queue += 1;
          if (this.y[i] < flow.start.y - 700) {
            this.x[i] = flow.start.x + (this.random() - 0.5) * 60;
            this.y[i] = flow.start.y - 60 - this.random() * 240;
            this.vx[i] = 0;
            this.vy[i] = 0;
          }
        }
      }
    }
    for (const project of [...this.running]) {
      if (active.has(project)) continue;
      this.running.delete(project);
      for (let i = 0; i < this.count; i++) {
        if (this.mode[i] === FLOW && this.facts[this.fact[i]].project === project) {
          this.mode[i] = FIELD;
          this.wait[i] = 0;
        }
      }
    }
  }

  private move(dt: number, scroll: number, heroVisible: boolean, flows: Flow[]): void {
    const ease = 1 - Math.exp(-dt * 5);
    this.refused += (this.goalRefused - this.refused) * ease;
    this.scored += (this.goalScored - this.scored) * ease;
    const clusterEase = 1 - Math.exp(-dt * 2.6);
    let moving = Math.abs(this.goalRefused - this.refused) > 0.01 || Math.abs(this.goalScored - this.scored) > 0.01;
    for (let f = 0; f < this.facts.length; f++) {
      this.glow[f] += (this.goalGlow[f] - this.glow[f]) * ease;
      this.cx[f] += (this.goalX[f] - this.cx[f]) * clusterEase;
      this.cy[f] += (this.goalY[f] - this.cy[f]) * clusterEase;
      moving ||=
        Math.abs(this.goalX[f] - this.cx[f]) > 0.4 ||
        Math.abs(this.goalY[f] - this.cy[f]) > 0.4 ||
        Math.abs(this.goalGlow[f] - this.glow[f]) > 0.01;
    }
    this.moving = moving;
    if (moving || this.born < 3.2) this.backdropDirty = true;

    const lean = this.pointer
      ? {
          x: (this.pointer.x - this.hero.left) / Math.max(1, this.hero.width) - 0.5,
          y: (this.pointer.y - this.hero.top) / Math.max(1, this.hero.height) - 0.5,
        }
      : { x: 0, y: 0 };
    this.parallax.x += (lean.x - this.parallax.x) * (1 - Math.exp(-dt * 3));
    this.parallax.y += (lean.y - this.parallax.y) * (1 - Math.exp(-dt * 3));

    const paths = new Map(flows.map((flow) => [flow.project, buildPath(flow)]));
    for (const pulses of this.pulses.values()) {
      for (let n = 0; n < pulses.length; n++) pulses[n] *= Math.exp(-dt * 2.4);
    }

    const waveAge = this.wave ? this.time - this.wave.since : 0;
    if (this.wave && waveAge > 1.8) this.wave = null;

    let busy = false;
    for (let i = 0; i < this.count; i++) {
      const f = this.fact[i];
      if (this.wait[i] > 0) this.wait[i] -= dt;

      if (this.mode[i] === FLOW) {
        const path = paths.get(this.facts[f].project ?? '');
        if (path) {
          this.follow(i, f, path, dt);
          continue;
        }
      }

      if (this.mode[i] === ASSEMBLE && this.wait[i] <= 0) {
        const landing = this.landings.get(f);
        if (landing?.landed) continue;
        const dx = this.tx[i] - this.x[i];
        const dy = this.ty[i] - this.y[i];
        const distance = Math.sqrt(dx * dx + dy * dy);
        this.vx[i] += (dx * 96 - this.vx[i] * 18) * dt;
        this.vy[i] += (dy * 96 - this.vy[i] * 18) * dt;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
        const goal = 1 - clamp((distance - 6) / 150);
        this.morph[i] += (goal - this.morph[i]) * (1 - Math.exp(-dt * 14));
        busy = true;
        continue;
      }

      /* Out of sight: no need to simulate the trip */
      if (!heroVisible && this.y[i] < scroll - 200 && this.mode[i] === FIELD) {
        this.settle(i);
        continue;
      }

      const lift = f === this.hovered ? 1.55 : 1;
      const spread = this.spreadScale * lift * (1 + this.refused * 0.35);
      const angle = this.time * this.spin[i];
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const drift = Math.sin(this.time * 0.6 + this.phase[i]) * 1.6;
      let goalX =
        this.hero.left +
        this.cx[f] +
        (this.ox[i] * cos - this.oy[i] * sin) * spread +
        drift -
        this.parallax.x * (this.depth[i] - 0.2) * 26;
      let goalY =
        this.hero.top +
        this.cy[f] +
        (this.ox[i] * sin + this.oy[i] * cos) * spread +
        Math.cos(this.time * 0.5 + this.phase[i] * 1.7) * 1.6 -
        this.parallax.y * (this.depth[i] - 0.2) * 20;

      if (this.wave) {
        const dx = goalX - this.wave.x;
        const dy = goalY - this.wave.y;
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        const front = (distance - waveAge * 820) / 70;
        const push = Math.exp(-front * front) * 22 * (1 - waveAge / 1.8);
        goalX += (dx / distance) * push;
        goalY += (dy / distance) * push;
      }

      if (this.pointer) {
        const dx = goalX - this.pointer.x;
        const dy = goalY - this.pointer.y;
        const distance = dx * dx + dy * dy;
        if (distance < 8100 && f !== this.hovered) {
          const near = 1 - Math.sqrt(distance) / 90;
          const length = Math.sqrt(distance) || 1;
          goalX += (dx / length) * near * near * 16;
          goalY += (dy / length) * near * near * 16;
        }
      }

      const pull = this.born < 1.6 ? 11 : 30;
      const drag = this.born < 1.6 ? 4.6 : 8.5;
      this.vx[i] += ((goalX - this.x[i]) * pull - this.vx[i] * drag) * dt;
      this.vy[i] += ((goalY - this.y[i]) * pull - this.vy[i] * drag) * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      if (this.morph[i] > 0.001) {
        this.morph[i] *= Math.exp(-dt * 7);
        busy = true;
      }
    }
    this.busy = busy;

    for (const [f, landing] of this.landings) {
      if (landing.landed) continue;
      const start = this.first[f];
      let arrived = this.time - landing.since > 1.5;
      if (!arrived) {
        arrived = landing.words.every((target, position) => {
          const i = start + position;
          return (
            this.wait[i] <= 0 &&
            Math.abs(target.x - this.x[i]) < 0.7 &&
            Math.abs(target.y - this.y[i]) < 0.7
          );
        });
      }
      if (arrived) {
        landing.landed = true;
        landing.onLanded();
      }
    }
  }

  private follow(i: number, f: number, path: Path, dt: number): void {
    this.along[i] += this.speed[i] * dt;
    if (this.along[i] > path.length) {
      this.along[i] = -this.random() * 260;
      this.node[i] = -1;
      this.x[i] = path.points[0].x;
      this.y[i] = path.points[0].y - 40;
      this.vx[i] = 0;
      this.vy[i] = 0;
    }

    const at = pointAlong(path, Math.max(0, this.along[i]));
    const before = Math.min(0, this.along[i]);
    const sway = Math.sin(this.time * 1.7 + this.phase[i]) * (path.gutter ? 4.5 : 3.5);
    const goalX = at.x + (at.vertical ? sway : 0) + (before < 0 ? Math.sin(this.phase[i] * 5) * 10 : 0);
    const goalY = at.y + (at.vertical ? 0 : sway) + before * 0.9;

    const pull = this.along[i] < 0 ? 26 : 90;
    const drag = this.along[i] < 0 ? 8 : 17;
    this.vx[i] += ((goalX - this.x[i]) * pull - this.vx[i] * drag) * dt;
    this.vy[i] += ((goalY - this.y[i]) * pull - this.vy[i] * drag) * dt;
    this.x[i] += this.vx[i] * dt;
    this.y[i] += this.vy[i] * dt;
    this.morph[i] *= Math.exp(-dt * 8);
    this.speak(i, f, at);

    const passed = at.node;
    if (passed > this.node[i]) {
      const pulses = this.pulses.get(this.facts[f].project ?? '');
      if (pulses && passed >= 0) pulses[passed] = Math.min(1, pulses[passed] + 0.2);
      this.node[i] = passed;
    }
  }

  private speak(i: number, f: number, at: { node: number; t: number; vertical: boolean }): void {
    this.voice[i] = 0;
    if (!this.spoken[i] || at.node < 0 || at.vertical) return;
    const stretch = `${this.facts[f].project}:${at.node}`;
    const speaker = this.speakers.get(stretch);
    const idle =
      speaker === undefined || this.mode[speaker] !== FLOW || this.node[speaker] !== at.node;
    if (idle && at.t < 0.25) this.speakers.set(stretch, i);
    /* Only mid-stretch, so neighbours never overlap at a step */
    if (this.speakers.get(stretch) === i) {
      this.voice[i] = clamp(1 - Math.abs(at.t - 0.5) / 0.24) ** 0.7;
    }
  }

  /* ---------- drawing ---------- */

  private draw(scroll: number, heroVisible: boolean, flows: Flow[] = []): void {
    const { context, density } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    context.setTransform(density, 0, 0, density, 0, 0);

    this.drawPulses(scroll, flows);
    this.drawDots(scroll);
    if (heroVisible) {
      this.drawWhispers(scroll);
      this.drawThreads(scroll);
      this.drawHover(scroll);
    }
    this.drawWords(scroll);
  }

  private drawBackdrop(): void {
    if (!this.backdropDirty) return;
    this.backdropDirty = false;
    const fresh = (layer: CanvasRenderingContext2D, scale: number) => {
      layer.setTransform(1, 0, 0, 1, 0, 0);
      layer.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      layer.setTransform(scale, 0, 0, scale, 0, 0);
    };
    if (this.glows) {
      fresh(this.glows, GLOW_SCALE);
      this.drawGlows(this.glows);
    }
    if (this.lines) {
      fresh(this.lines, this.density);
      this.drawLinks(this.lines);
    }
  }

  /* A soft halo under each fact, brighter when it answers the question */
  private drawGlows(paint: CanvasRenderingContext2D): void {
    const sprite = this.glowSprite();
    if (!sprite) return;
    const shown = this.still ? 1 : clamp((this.born - 0.7) / 1.4);
    for (let f = 0; f < this.facts.length; f++) {
      const weight = 0.75 + Math.min(1, this.facts[f].words.length / 26) * 0.6;
      const reach = this.spreadScale * 4.6 * weight * (f === this.hovered ? 1.4 : 1);
      const landed = this.landings.has(f) ? 1.35 : 1;
      const relevant = clamp((this.glow[f] - 0.3) / 0.7);
      const strength = mix(0.42, 0.1 + 0.9 * relevant, this.scored);
      paint.globalAlpha = clamp(strength * shown * (1 - this.refused * 0.9) * landed);
      paint.drawImage(sprite, this.cx[f] - reach, this.cy[f] - reach, reach * 2, reach * 2);
    }
    paint.globalAlpha = 1;
  }

  private glowSprite(): HTMLCanvasElement | null {
    if (this.sprite) return this.sprite;
    const sprite = document.createElement('canvas');
    sprite.width = 128;
    sprite.height = 128;
    const paint = sprite.getContext('2d');
    if (!paint) return null;
    const gradient = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, rgba(MINT, 0.34));
    gradient.addColorStop(0.35, rgba(MINT, 0.14));
    gradient.addColorStop(0.7, rgba(MINT, 0.04));
    gradient.addColorStop(1, rgba(MINT, 0));
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, 128, 128);
    this.sprite = sprite;
    return sprite;
  }

  private drawLinks(paint: CanvasRenderingContext2D): void {
    const shown = this.still ? 1 : clamp((this.born - 1.4) / 1.6);
    if (shown <= 0) return;
    const mint = MINT.map((value, index) => Math.round(mix(value, GREY[index], this.refused)));
    paint.lineWidth = 0.7;
    for (const [a, b] of this.links) {
      const length = Math.hypot(this.cx[b] - this.cx[a], this.cy[b] - this.cy[a]);
      if (length > this.linkReach) continue;
      paint.strokeStyle = rgba(mint, 0.34 * Math.min(this.glow[a], this.glow[b]) * shown);
      paint.beginPath();
      paint.moveTo(this.cx[a], this.cy[a]);
      paint.lineTo(this.cx[b], this.cy[b]);
      paint.stroke();
    }
  }

  private dotSheet(): HTMLCanvasElement | null {
    if (this.dots) return this.dots;
    const sheet = document.createElement('canvas');
    const cell = DOT_CELL * this.density;
    sheet.width = cell * DOT_SIZES;
    sheet.height = cell * 3;
    const paint = sheet.getContext('2d');
    if (!paint) return null;
    [MINT, INK, GREY].forEach((colour, row) => {
      paint.fillStyle = rgba(colour, 1);
      for (let column = 0; column < DOT_SIZES; column++) {
        paint.beginPath();
        paint.arc(
          (column + 0.5) * cell,
          (row + 0.5) * cell,
          (column + 1) * DOT_STEP * this.density,
          0,
          Math.PI * 2,
        );
        paint.fill();
      }
    });
    this.dots = sheet;
    return sheet;
  }

  private drawDots(scroll: number): void {
    const { context, width, height } = this;
    const sheet = this.dotSheet();
    if (!sheet) return;
    const cell = DOT_CELL * this.density;
    const half = DOT_CELL / 2;
    const stamp = (row: number, column: number, x: number, y: number, alpha: number) => {
      if (alpha < 0.02) return;
      context.globalAlpha = alpha;
      context.drawImage(
        sheet,
        column * cell,
        row * cell,
        cell,
        cell,
        x - half,
        y - half,
        DOT_CELL,
        DOT_CELL,
      );
    };

    for (let i = 0; i < this.count; i++) {
      const f = this.fact[i];
      const x = this.x[i];
      const y = this.y[i] - scroll;
      if (x < -6 || x > width + 6 || y < -6 || y > height + 6) continue;
      if (this.mode[i] === ASSEMBLE && this.landings.get(f)?.landed) continue;

      let alpha = (0.3 + 0.62 * this.depth[i]) * (1 - this.morph[i]);
      let radius = this.size[i];
      if (this.mode[i] === FLOW) {
        alpha = (0.5 + 0.4 * this.depth[i]) * clamp((this.along[i] + 40) / 70);
        radius = Math.min(2, this.size[i] + 0.2);
      } else {
        alpha *= this.mode[i] === ASSEMBLE ? 1 : this.glow[f];
        alpha *= 1 - 0.35 * this.refused;
      }
      for (const box of this.clear) {
        const inside =
          x > box.left &&
          x < box.left + box.width &&
          this.y[i] > box.top &&
          this.y[i] < box.top + box.height;
        if (inside && this.mode[i] !== ASSEMBLE) alpha *= 0.05;
      }
      alpha = clamp(alpha * (1 - this.hush(i)));

      const column = Math.min(DOT_SIZES - 1, Math.max(0, Math.round(radius / DOT_STEP) - 1));
      if (this.inky[i]) stamp(1, column, x, y, alpha * 0.5);
      else if (this.mode[i] === FLOW) stamp(0, column, x, y, alpha);
      else {
        stamp(0, column, x, y, alpha * (1 - this.refused));
        stamp(2, column, x, y, alpha * this.refused);
      }
    }
    context.globalAlpha = 1;
  }

  /* A ring where each answer's words came from, and a thread from there to the answer */
  private drawThreads(scroll: number): void {
    const { context, column } = this;
    /* Threads need room beside the text; labels need a little less */
    const wide = column.left - this.hero.left > 110;
    const taken: Box[] = [];

    for (const [f, landing] of this.landings) {
      const x = this.hero.left + this.cx[f];
      const y = this.hero.top + this.cy[f] - scroll;
      const age = this.time - landing.since;
      const shown = this.still ? 1 : clamp(age / 0.5);
      const onLeft = x < column.left + column.width / 2;
      const end = onLeft ? landing.left : landing.right;
      const endY = end.y - scroll;
      const isPeek = landing.words.length > 0 && landing.left.x === landing.right.x;

      if (wide && !isPeek) {
        /* Run down the side of the text, never across it */
        const side = onLeft
          ? Math.min(column.left - 34, Math.max(x, column.left - 64))
          : Math.max(column.left + column.width + 34, Math.min(x, column.left + column.width + 64));
        context.strokeStyle = rgba(MINT, 0.5 * shown);
        context.lineWidth = 1.1;
        context.setLineDash([2, 5]);
        context.lineDashOffset = this.still ? 0 : -this.time * 18;
        context.beginPath();
        context.moveTo(x, y);
        context.bezierCurveTo(side, y, side, endY, end.x, endY);
        context.stroke();
        context.setLineDash([]);
      }

      context.strokeStyle = rgba(MINT, 0.75 * shown);
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(x, y, 5 + 4 * shown, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = rgba(MINT, 0.85 * shown);
      context.beginPath();
      context.arc(x, y, 2.4, 0, Math.PI * 2);
      context.fill();
      if (this.hero.width >= 700 && !isPeek) this.drawLabel(this.facts[f].label, x, y, 0.8 * shown, taken, scroll);
    }
  }

  private drawHover(scroll: number): void {
    const f = this.hovered;
    if (f < 0 || this.landings.has(f)) return;
    const x = this.hero.left + this.cx[f];
    const y = this.hero.top + this.cy[f] - scroll;
    const { context } = this;
    context.strokeStyle = rgba(MINT, 0.6);
    context.lineWidth = 1;
    context.beginPath();
    context.arc(x, y, this.spreadScale * 2.5, 0, Math.PI * 2);
    context.stroke();
  }

  private drawLabel(
    text: string,
    x: number,
    y: number,
    alpha: number,
    taken: Box[],
    scroll: number,
  ): void {
    const { context } = this;
    context.font = `600 11.5px ${this.family}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const width = context.measureText(text).width + 12;
    const left = clamp(x - width / 2, 4, this.width - width - 4);
    const floor = this.hero.top + this.hero.height - scroll - 14;
    const choices = [22, -22, 38, -38].map((offset) => y + offset);
    const free = choices.find(
      (top) =>
        top > 10 &&
        top < floor &&
        !taken.some(
          (box) =>
            left < box.left + box.width &&
            left + width > box.left &&
            Math.abs(top - box.top) < box.height,
        ),
    );
    const top = free ?? choices[0];
    taken.push({ left, top, width, height: 17 });
    context.fillStyle = rgba(INK, alpha);
    context.fillText(text, left + width / 2, top);
  }

  /* ---------- whispers ---------- */

  /* Now and then a resting dot shows the word it is */
  private whisper(scroll: number): void {
    const limit = this.hero.width < 760 ? 5 : 13;
    this.whispers = this.whispers.filter(
      ({ i, since, life }) => this.time - since < life && this.mode[i] === FIELD,
    );
    const quiet = this.refused > 0.3 || this.born < 2.6;
    if (quiet || this.time < this.nextWhisper || this.whispers.length >= limit) return;
    this.nextWhisper = this.time + 0.12 + Math.random() * 0.2;

    for (let attempt = 0; attempt < 12; attempt++) {
      const i = Math.floor(Math.random() * this.count);
      const text = this.word[i].replace(/[^a-z-]/gi, '');
      if (text.length < 7 || this.mode[i] !== FIELD || this.morph[i] > 0.02) continue;
      const f = this.fact[i];
      if (this.landings.has(f) || f === this.hovered) continue;
      if (this.goalScored && this.goalGlow[f] < 0.6) continue;
      const x = this.x[i];
      const y = this.y[i];
      const half = text.length * 4.1 + 6;
      if (x - half < 4 || x + half > this.width - 4) continue;
      if (y - scroll < 12 || y - scroll > this.height - 12) continue;
      const blocked = [...this.obstacles, ...this.clear].some(
        (box) =>
          x + half > box.left - 6 &&
          x - half < box.left + box.width + 6 &&
          y > box.top - 12 &&
          y < box.top + box.height + 12,
      );
      const crowded = this.whispers.some(
        (other) => Math.abs(this.x[other.i] - x) < 96 && Math.abs(this.y[other.i] - y) < 26,
      );
      if (blocked || crowded) continue;
      this.whispers.push({ i, since: this.time, life: 2.2 + Math.random() * 1.6 });
      return;
    }
  }

  private loudness({ since, life }: Whisper): number {
    const t = clamp((this.time - since) / life);
    return clamp(Math.sin(Math.PI * t) * 1.5);
  }

  /* How much of a dot has turned into its word */
  private hush(i: number): number {
    if (!this.whispers.length) return 0;
    const found = this.whispers.find((item) => item.i === i);
    return found ? this.loudness(found) : 0;
  }

  private drawWhispers(scroll: number): void {
    const { context } = this;
    context.font = `600 11.5px ${this.family}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const item of this.whispers) {
      context.fillStyle = rgba(INK, 0.66 * this.loudness(item));
      context.fillText(
        this.word[item.i].replace(/[^a-z-]/gi, ''),
        this.x[item.i],
        this.y[item.i] - scroll,
      );
    }
  }

  private drawPulses(scroll: number, flows: Flow[]): void {
    const { context } = this;
    for (const flow of flows) {
      const pulses = this.pulses.get(flow.project);
      if (!pulses) continue;
      flow.nodes.forEach((point, n) => {
        const pulse = pulses[n] ?? 0;
        if (pulse < 0.02) return;
        const y = point.y - scroll;
        context.fillStyle = rgba(MINT, 0.16 * pulse);
        context.beginPath();
        context.arc(point.x, y, 14 + 9 * pulse, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = rgba(MINT, 0.65 * pulse);
        context.lineWidth = 1.2;
        context.beginPath();
        context.arc(point.x, y, 15 + 4 * pulse, 0, Math.PI * 2);
        context.stroke();
      });
    }
  }

  private drawWords(scroll: number): void {
    const { context, density } = this;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    let font = '';

    for (let i = 0; i < this.count; i++) {
      const morph = this.morph[i];
      if (morph < 0.03) continue;
      const f = this.fact[i];
      const landing = this.landings.get(f);
      if (landing?.landed && this.mode[i] === ASSEMBLE) continue;
      const y = this.y[i] - scroll;
      if (y < -40 || y > this.height + 40) continue;
      const wanted = this.fonts[f];
      if (!wanted) continue;
      if (wanted !== font) {
        font = wanted;
        context.font = wanted;
      }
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
        (y + this.lift(font) * scale) * density,
      );
      context.fillText(this.word[i], 0, 0);
    }

    context.setTransform(density, 0, 0, density, 0, 0);
    context.globalAlpha = 1;
    this.drawSpoken(scroll);
  }

  /* A few words read aloud as they pass through a pipeline */
  private drawSpoken(scroll: number): void {
    if (!this.running.size || this.still) return;
    const { context } = this;
    context.font = `600 10.5px ${this.family}`;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    for (let i = 0; i < this.count; i++) {
      if (!this.spoken[i] || this.mode[i] !== FLOW || this.node[i] < 0) continue;
      const voice = this.voice[i];
      if (voice < 0.04) continue;
      context.fillStyle = rgba(INK, 0.72 * voice);
      context.fillText(this.word[i].replace(/[^a-z-]/gi, ''), this.x[i], this.y[i] - scroll - 10);
    }
  }

  /* Distance from the middle of the line to the text baseline, so canvas and page text agree */
  private lift(font: string): number {
    const known = this.baseline.get(font);
    if (known !== undefined) return known;
    const metrics = this.context.measureText('Hxg');
    const value = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
    this.baseline.set(font, value);
    return value;
  }
}

/* ---------- pipeline paths ---------- */

type Path = {
  points: Point[];
  lengths: number[];
  length: number;
  /* How many leading points come before the first node */
  lead: number;
  gutter: boolean;
};

function buildPath(flow: Flow): Path {
  const entry = flow.nodes[0];
  const lead: Point[] = flow.gutter
    ? [flow.start, { x: flow.start.x, y: entry.y }]
    : [flow.start];
  const points = [...lead, ...flow.nodes];
  const lengths: number[] = [];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const step = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    lengths.push(step);
    length += step;
  }
  return { points, lengths, length, lead: lead.length, gutter: flow.gutter };
}

function pointAlong(
  path: Path,
  distance: number,
): Point & { vertical: boolean; node: number; t: number } {
  let left = distance;
  for (let i = 0; i < path.lengths.length; i++) {
    const length = path.lengths[i];
    if (left <= length || i === path.lengths.length - 1) {
      const t = length ? clamp(left / length) : 0;
      const from = path.points[i];
      const to = path.points[i + 1];
      return {
        x: mix(from.x, to.x, t),
        y: mix(from.y, to.y, t),
        vertical: Math.abs(to.y - from.y) > Math.abs(to.x - from.x),
        node: i - path.lead,
        t,
      };
    }
    left -= length;
  }
  const end = path.points[path.points.length - 1];
  return { ...end, vertical: false, node: path.points.length - 1 - path.lead, t: 1 };
}
