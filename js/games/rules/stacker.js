// Dock Stacker simulation. No drawing here, so it can be tested and replayed.
// Units are pixels on a 360-wide world. y is height above the dock.
import { Rng } from '../../core/rng.js';

export const SECONDS = 90;
export const LIVES = 3;
export const STEP = 1 / 120;
export const DOCK = { x: 180, w: 190 };
export const PERFECT = 5;
const G = 2100;
const SWING = 128;
const DROP = 168; // hook height above the stack
export const KINDS = [
  { id: 'crate', name: 'crates', density: 1.0, h: 40 },
  { id: 'box', name: 'boxes', density: 0.6, h: 36 },
  { id: 'drum', name: 'drums', density: 1.5, h: 42 },
  { id: 'sack', name: 'sacks', density: 1.2, h: 34 },
  { id: 'fridge', name: 'a fridge', density: 1.1, h: 46 },
];

/** Everything about the nth pallet comes from the seed, so daily rounds match. */
export function pallet(seed, n) {
  const r = new Rng(`${seed}|stacker|${n}`);
  const kind = r.int(KINDS.length);
  const w = Math.round((n < 3 ? 104 : 74) + r.next() * (n < 3 ? 16 : 44));
  return { n, kind, w, h: KINDS[kind].h, mass: w * KINDS[kind].density, speed: Math.min(2.9, 1.45 + n * 0.055) * (0.92 + r.next() * 0.16), phase: r.next() * Math.PI * 2 };
}

/** The interface under each block: how far the load above sits from tipping. 1 is centred, 0 tips. */
export function balance(blocks) {
  let mass = 0;
  let moment = 0;
  let worst = { margin: 1, level: -1, side: 0 };
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    mass += b.mass;
    moment += b.mass * b.x;
    const com = moment / mass;
    const under = blocks[i - 1] ?? DOCK;
    const lo = Math.max(b.x - b.w / 2, under.x - under.w / 2);
    const hi = Math.min(b.x + b.w / 2, under.x + under.w / 2);
    const half = (hi - lo) / 2;
    const off = com - (lo + hi) / 2;
    const margin = half > 0 ? 1 - Math.abs(off) / half : -1;
    if (margin < worst.margin) worst = { margin, level: i, side: Math.sign(off) || 1, pivot: off > 0 ? hi : lo };
  }
  return worst;
}

export class Sim {
  constructor(seed, saved) {
    this.seed = seed;
    this.blocks = saved?.blocks ?? [];
    this.n = saved?.n ?? 0;
    this.lost = saved?.lost ?? 0;
    this.score = saved?.score ?? 0;
    this.combo = saved?.combo ?? 0;
    this.maxCombo = saved?.maxCombo ?? 0;
    this.over = saved?.over ?? null;
    this.t = 0;
    this.lean = 0; // sway angle of the whole stack, radians
    this.leanV = 0;
    this.falling = null;
    this.debris = [];
    this.tipping = null;
    this.events = [];
    this.wait = 0;
    this.bal = balance(this.blocks);
    this.next = pallet(seed, this.n);
  }
  serialize() {
    const { blocks, n, lost, score, combo, maxCombo, over } = this;
    return { blocks, n, lost, score, combo, maxCombo, over };
  }
  get top() { return this.blocks.reduce((a, b) => a + b.h, 0); }
  get hook() { return this.top + DROP; }
  craneX(t = this.t) { return DOCK.x + Math.sin(this.next.phase + t * this.next.speed) * SWING; }
  drop() {
    if (this.falling || this.over || this.wait > 0) return false;
    const vx = Math.cos(this.next.phase + this.t * this.next.speed) * this.next.speed * SWING;
    this.falling = { ...this.next, x: this.craneX(), y: this.hook, vx: vx * 0.16, vy: 0 };
    this.n++;
    this.next = pallet(this.seed, this.n);
    this.t = 0;
    this.events.push({ type: 'drop' });
    return true;
  }
  step(dt = STEP) {
    this.t += dt;
    if (this.wait > 0) this.wait -= dt;
    // The stack is a stiff spring that softens as it grows, pulled toward its lean.
    const rest = this.blocks.length ? this.bal.side * (1 - this.bal.margin) * 0.012 : 0;
    this.leanV += (-(this.lean - rest) * 46 - this.leanV * 2.6) * dt;
    this.lean += this.leanV * dt;
    if (this.falling) this.#fall(dt);
    if (this.tipping) this.#tip(dt);
    for (const d of this.debris) {
      d.vy -= G * 0.8 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
      if (!d.hit && d.y < 0 && Math.abs(d.x - DOCK.x) < DOCK.w / 2 + 20) { d.y = 0; d.vy *= -0.3; d.vx *= 0.8; d.hit = true; this.events.push({ type: 'bump', x: d.x, y: 0 }); }
      else if (!d.wet && d.y < -46) { d.wet = true; this.events.push({ type: 'splash', x: d.x, y: -46 }); }
    }
    this.debris = this.debris.filter((d) => d.y > -160);
  }
  #fall(dt) {
    const f = this.falling;
    f.vy -= G * dt;
    f.y += f.vy * dt;
    f.x += f.vx * dt;
    const top = this.top;
    if (f.y > top) return;
    f.y = top;
    this.falling = null;
    const under = this.blocks.at(-1) ?? DOCK;
    const x = f.x - Math.sin(this.lean) * top; // into the swaying stack's own frame
    const off = x - under.x;
    if (Math.abs(off) >= under.w / 2) {
      // Its centre is past the edge: it tips off.
      const clear = Math.abs(off) > (under.w + f.w) / 2;
      const side = Math.sign(off);
      this.debris.push({ ...f, vx: side * (clear ? 20 : 90), vy: clear ? f.vy : 60, vr: side * (clear ? 0.6 : 3.4), rot: 0 });
      if (!clear) this.leanV += side * 0.12;
      this.lost++;
      this.combo = 0;
      this.events.push({ type: 'lost', x: f.x, y: top, side });
      if (this.lost >= LIVES) this.over = 'lost';
      return;
    }
    const perfect = Math.abs(off) <= PERFECT;
    const { n, kind, w, h, mass } = f;
    this.blocks.push({ n, kind, w, h, mass, x: perfect ? under.x : x });
    this.combo = perfect ? this.combo + 1 : 0;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const eased = perfect && this.combo % 3 === 0;
    if (eased) for (const b of this.blocks) b.x += (DOCK.x - b.x) * 0.35;
    const gain = 10 + (perfect ? 10 * Math.min(this.combo, 10) : 0);
    this.score += gain;
    this.leanV += Math.max(-0.16, Math.min(0.16, (off / 60) * 0.12)) * Math.min(1, this.blocks.length / 5);
    this.bal = balance(this.blocks);
    this.events.push({ type: perfect ? 'perfect' : 'land', x: f.x, y: top, w, gain, eased, combo: this.combo });
    if (this.bal.margin <= 0) {
      this.over = 'collapse';
      this.tipping = { level: this.bal.level, side: this.bal.side, pivot: this.bal.pivot, a: 0, v: 0.25 };
      this.events.push({ type: 'tip' });
    }
  }
  #tip(dt) {
    const t = this.tipping;
    t.v += (1.2 + Math.sin(t.a) * 9) * dt;
    t.a += t.v * dt;
    if (t.a < 0.42) return;
    const base = this.blocks.slice(0, t.level).reduce((a, b) => a + b.h, 0);
    let y = base;
    for (const b of this.blocks.splice(t.level)) {
      const [x, yy] = rotate(b.x, y, t.pivot, base, -t.side * t.a);
      const arm = y - base;
      this.debris.push({ ...b, x, y: yy, rot: t.side * t.a, vx: t.side * (arm * t.v * 0.9 + 40), vy: -arm * t.v * 0.3, vr: t.side * (t.v + (b.n % 3) * 0.7) });
      y += b.h;
    }
    this.tipping = null;
    this.events.push({ type: 'collapse' });
  }
}
/** Rotate a point about a pivot, counter-clockwise, with y up. */
export function rotate(x, y, px, py, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c];
}
