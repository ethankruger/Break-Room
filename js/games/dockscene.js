// Drawing for Dock Stacker. Reads the simulation, never changes it.
import { Rng } from '../core/rng.js';
import { DOCK, KINDS } from './rules/stacker.js';

const INK = '#0a1330';
const TAU = Math.PI * 2;
const BASE = 104; // dock surface sits this far above the bottom edge
const SKY = [[0, 0xff, 0xdf, 0xa6], [450, 0xfb, 0xae, 0x8c], [850, 0xe8, 0x8f, 0xa6], [1300, 0x94, 0x80, 0xcc], [1900, 0x3f, 0x57, 0xb4], [2800, 0x0c, 0x1c, 0x4c], [9999, 0x06, 0x0d, 0x28]];
function sky(y) {
  const i = Math.max(1, SKY.findIndex((s) => s[0] > y));
  const a = SKY[i - 1], b = SKY[i], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  return `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * t)).join(',')})`;
}

export class DockScene {
  constructor(canvas, { reduced }) {
    this.cv = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.reduced = reduced;
    this.cam = 0;
    this.shake = 0;
    this.bits = [];
    this.pops = [];
    this.sprites = new Map();
    this.t = 0;
    this.bubble = 0;
    const r = new Rng('dock-sky');
    this.clouds = Array.from({ length: 16 }, (_, i) => ({ x: r.range(-60, 420), y: 260 + i * 130 + r.range(-40, 40), s: r.range(0.6, 1.2), v: r.range(3, 9) }));
    this.stars = Array.from({ length: 70 }, () => ({ x: r.next(), y: r.next(), s: r.range(0.8, 2) }));
    this.resize();
  }
  resize() {
    const box = this.cv.getBoundingClientRect();
    if (!box.width || !box.height) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = box.width;
    this.h = box.height;
    this.cv.width = Math.round(this.w * this.dpr);
    this.cv.height = Math.round(this.h * this.dpr);
    this.k = Math.min(1.35, this.w / 360, Math.max(0.55, this.h / 500));
    this.sprites.clear();
  }
  goal(sim) { return Math.max(0, sim.hook + BASE + 20 - (this.h - 96) / this.k); }
  update(dt, sim) {
    this.t += dt;
    const goal = this.goal(sim);
    this.cam += (goal - this.cam) * Math.min(1, dt * 4);
    this.shake = Math.max(0, this.shake - dt * 26);
    const lean = sim.blocks.length ? sim.bal.side * (1 - Math.max(0, sim.bal.margin)) : 0;
    this.bubble += (lean - this.bubble) * Math.min(1, dt * 7);
    for (const b of this.bits) { b.life -= dt; b.vy -= 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; }
    if (this.bits.length) this.bits = this.bits.filter((b) => b.life > 0);
    for (const p of this.pops) p.life -= dt;
    if (this.pops.length) this.pops = this.pops.filter((p) => p.life > 0);
  }
  settle(sim) { this.cam = this.goal(sim); }
  burst(x, y, n, colors, power = 160) {
    if (this.reduced) return;
    for (let i = 0; i < n && this.bits.length < 140; i++) {
      const a = Math.random() * Math.PI;
      const v = power * (0.4 + Math.random() * 0.8);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 40, r: a, vr: (Math.random() - 0.5) * 14, s: 3 + Math.random() * 5, c: colors[i % colors.length], life: 0.45 + Math.random() * 0.45 });
    }
  }
  jolt(n) { if (!this.reduced) this.shake = Math.min(14, this.shake + n); }
  pop(x, y, text, big) { this.pops.push({ x, y, text, big, life: 1.1 }); }

  sprite(b) {
    const id = `${b.kind}:${b.w}`;
    let s = this.sprites.get(id);
    if (!s) {
      const q = this.k * this.dpr;
      s = document.createElement('canvas');
      s.width = Math.ceil((b.w + 8) * q);
      s.height = Math.ceil((b.h + 8) * q);
      const g = s.getContext('2d');
      g.scale(q, q);
      g.translate(4 + b.w / 2, 4 + b.h);
      paint(g, KINDS[b.kind].id, b.w, b.h);
      this.sprites.set(id, s);
    }
    return s;
  }
  #block(b, x, y, rot = 0) {
    // x, y is the middle of the block's base, in world units
    const { g } = this;
    const s = this.sprite(b);
    if (rot) { g.save(); g.translate(x, -y); g.rotate(rot); g.drawImage(s, -b.w / 2 - 4, -b.h - 4, b.w + 8, b.h + 8); g.restore(); } else g.drawImage(s, x - b.w / 2 - 4, -y - b.h - 4, b.w + 8, b.h + 8);
  }

  draw(sim) {
    const { g, w, h, k, cam, dpr } = this;
    if (!w) return;
    const view = h / k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bands = 5;
    for (let i = 0; i < bands; i++) { g.fillStyle = sky(cam + view * (1 - i / bands) * 0.9); g.fillRect(0, (h * i) / bands - 1, w, h / bands + 2); }
    if (cam > 1300) {
      g.fillStyle = '#fffdeb';
      g.globalAlpha = Math.min(1, (cam - 1300) / 900);
      for (const s of this.stars) g.fillRect(s.x * w, ((s.y * h * 1.4 + cam * 0.08) % (h * 1.1)) - 10, s.s, s.s);
      g.globalAlpha = 1;
    }
    const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    // World space: origin at the dock surface under the crane, y up is negative.
    g.translate(w / 2 + sx, h + sy);
    g.scale(k, k);
    const half = w / 2 / k;
    g.translate(-DOCK.x, -BASE + cam);
    const left = DOCK.x - half, right = DOCK.x + half;

    // sun, far cranes, container ship: slower than the stack
    g.save();
    g.translate(0, -cam * 0.72);
    g.fillStyle = '#fff3c4';
    g.beginPath(); g.arc(300, -190, 40, 0, TAU); g.fill();
    g.fillStyle = '#d9785f';
    for (let i = -3; i < 6; i++) { const x = DOCK.x + i * 150 - 60; g.fillRect(x, -120, 8, 130); g.fillRect(x + 34, -120, 8, 130); g.fillRect(x - 40, -126, 130, 9); g.fillRect(x + 4, -150, 34, 26); }
    const bx = left + ((this.t * 6 + 160) % (half * 2 + 360)) - 260;
    g.fillStyle = '#34487f';
    g.beginPath(); g.moveTo(bx, -14); g.lineTo(bx + 230, -14); g.lineTo(bx + 208, 20); g.lineTo(bx + 18, 20); g.fill();
    ['#c94f3d', '#2b7f69', '#d99a1f', '#4565b8', '#c94f3d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(bx + 14 + i * 32, -34, 30, 20); if (i % 2) g.fillRect(bx + 14 + i * 32, -54, 30, 20); });
    g.fillStyle = '#fff6da'; g.fillRect(bx + 182, -56, 26, 42);
    g.restore();

    for (const c of this.clouds) {
      if (c.y > cam * 0.85 + view + 60 || c.y < cam * 0.85 - 200) continue;
      const cx = left + ((c.x + this.t * c.v + 100) % (half * 2 + 200)) - 100;
      const cy = -c.y - cam * 0.15;
      g.fillStyle = 'rgba(255,253,235,.75)';
      g.beginPath(); g.arc(cx, cy, 18 * c.s, 0, TAU); g.arc(cx + 24 * c.s, cy - 9 * c.s, 23 * c.s, 0, TAU); g.arc(cx + 52 * c.s, cy, 17 * c.s, 0, TAU); g.rect(cx, cy, 52 * c.s, 17 * c.s); g.fill();
    }

    if (cam < BASE + 60) {
      g.fillStyle = '#1f6f8f';
      g.fillRect(left, 44, half * 2, 120);
      g.strokeStyle = '#7fd0dc'; g.lineWidth = 3;
      for (let j = 0; j < 2; j++) {
        g.beginPath();
        for (let x = left; x <= right + 12; x += 12) { const y = 48 + j * 26 + Math.sin(x * 0.05 + this.t * (this.reduced ? 0 : 1.6) + j * 2) * 3; x === left ? g.moveTo(x, y) : g.lineTo(x, y); }
        g.stroke();
      }
      g.lineWidth = 4; g.strokeStyle = INK;
      const l = DOCK.x - DOCK.w / 2, r = DOCK.x + DOCK.w / 2;
      g.fillStyle = '#7a4a2b';
      for (const x of [l + 14, DOCK.x - 9, r - 32]) { g.fillRect(x, 16, 18, 120); g.strokeRect(x, 16, 18, 120); }
      g.fillStyle = '#c98a4b';
      g.fillRect(l - 6, 0, DOCK.w + 12, 22); g.strokeRect(l - 6, 0, DOCK.w + 12, 22);
      g.fillStyle = '#f6b91c'; g.fillRect(l - 4, 2, DOCK.w + 8, 7);
      g.fillStyle = INK;
      for (let x = l + 4; x < r - 6; x += 24) { g.beginPath(); g.moveTo(x, 9); g.lineTo(x + 8, 2); g.lineTo(x + 18, 2); g.lineTo(x + 10, 9); g.fill(); }
    }

    // the stack, swaying as one piece from the dock
    g.save();
    g.translate(DOCK.x, 0);
    g.rotate(sim.lean);
    g.translate(-DOCK.x, 0);
    let y = 0;
    const tip = sim.tipping;
    let rotated = false;
    sim.blocks.forEach((b, i) => {
      if (tip && i === tip.level) { g.save(); rotated = true; g.translate(tip.pivot, -y); g.rotate(tip.side * tip.a); g.translate(-tip.pivot, y); }
      if (y + b.h > cam - BASE - 40) this.#block(b, b.x, y);
      y += b.h;
    });
    if (rotated) g.restore();
    g.restore();

    for (const d of sim.debris) this.#block(d, d.x, d.y, d.rot);
    if (sim.falling) this.#block(sim.falling, sim.falling.x, sim.falling.y);

    if (!sim.over) this.#crane(sim, left, right, cam, view);

    for (const b of this.bits) {
      g.globalAlpha = Math.min(1, b.life * 4);
      g.fillStyle = b.c;
      g.save(); g.translate(b.x, -b.y); g.rotate(b.r); g.fillRect(-b.s / 2, -b.s / 2, b.s, b.s); g.restore();
    }
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const p of this.pops) {
      g.globalAlpha = Math.min(1, p.life * 3);
      g.font = `400 ${p.big ? 30 : 21}px Bagel, sans-serif`;
      const py = -p.y - (this.reduced ? 20 : (1.1 - p.life) * 42);
      const px = Math.max(left + 70, Math.min(right - 70, p.x));
      g.lineWidth = 7; g.strokeStyle = INK; g.fillStyle = p.big ? '#f6b91c' : '#fffdeb';
      g.strokeText(p.text, px, py); g.fillText(p.text, px, py);
    }
    g.globalAlpha = 1;
    this.#level(sim);
  }
  #crane(sim, left, right, cam, view) {
    const { g } = this;
    const x = sim.craneX();
    const y = -sim.hook;
    const rail = -(cam + view - BASE) + 82 / this.k;
    g.lineWidth = 4; g.strokeStyle = INK;
    g.fillStyle = '#e4572e';
    g.fillRect(left - 6, rail, right - left + 12, 14); g.strokeRect(left - 6, rail, right - left + 12, 14);
    g.fillStyle = '#2440b0';
    g.fillRect(x - 22, rail - 6, 44, 24); g.strokeRect(x - 22, rail - 6, 44, 24);
    const n = sim.next;
    const show = !sim.falling && sim.wait <= 0;
    const hookY = show ? y - n.h - 26 : rail + 44;
    g.beginPath(); g.moveTo(x, rail + 18); g.lineTo(x, hookY); g.stroke();
    g.fillStyle = '#f6b91c';
    g.beginPath(); g.arc(x, hookY, 7, 0, TAU); g.fill(); g.stroke();
    if (show) {
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, hookY + 6); g.lineTo(x - n.w / 2 + 4, y - n.h + 2); g.moveTo(x, hookY + 6); g.lineTo(x + n.w / 2 - 4, y - n.h + 2); g.stroke();
      this.#block(n, x, sim.hook);
    }
  }
  /** A spirit level: the bubble slides toward the heavy side. */
  #level(sim) {
    const { g, w, dpr } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const L = 172, x = w / 2 - L / 2, y = 50, H = 22;
    g.lineWidth = 3; g.strokeStyle = INK;
    g.fillStyle = sim.blocks.length && sim.bal.margin < 0.3 ? '#ff8a70' : '#c9ec6a';
    g.beginPath(); g.roundRect(x, y, L, H, 11); g.fill(); g.stroke();
    const bx = w / 2 + Math.max(-1, Math.min(1, this.bubble)) * (L / 2 - 17);
    g.fillStyle = '#fffdeb';
    g.beginPath(); g.ellipse(bx, y + H / 2, 13, 7.5, 0, 0, TAU); g.fill(); g.lineWidth = 2; g.stroke();
    g.beginPath(); g.moveTo(w / 2 - 19, y); g.lineTo(w / 2 - 19, y + H); g.moveTo(w / 2 + 19, y); g.lineTo(w / 2 + 19, y + H); g.stroke();
  }
}

/** Cargo on a pallet. Origin is the middle of the base, y up is negative. */
function paint(g, kind, w, h) {
  const l = -w / 2;
  const P = 11; // pallet height
  g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = 'round';
  const box = (x, y, bw, bh, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill(); g.stroke(); };
  const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const top = -h + 1.5, H = h - P - 1.5, x = l + 5, W = w - 10;
  if (kind === 'crate') {
    box(x, top, W, H, '#dca15a', 2);
    g.lineWidth = 2; line(x, top + H / 3, x + W, top + H / 3); line(x, top + (H * 2) / 3, x + W, top + (H * 2) / 3);
    g.lineWidth = 3; box(x, top, 11, H, '#b87a3a', 2); box(x + W - 11, top, 11, H, '#b87a3a', 2);
  } else if (kind === 'box') {
    const n = w > 95 ? 3 : 2, bw = W / n;
    for (let i = 0; i < n; i++) { box(x + i * bw, top, bw, H, ['#fffdeb', '#7fd0dc', '#fffdeb'][i], 3); g.fillStyle = '#e4572e'; g.fillRect(x + i * bw + bw / 2 - 4, top + 1.5, 8, H - 3); }
  } else if (kind === 'drum') {
    const n = Math.max(2, Math.round(W / 32)), bw = W / n;
    for (let i = 0; i < n; i++) { box(x + i * bw, top, bw, H, i % 2 ? '#1f7a62' : '#2440b0', 6); g.lineWidth = 2; line(x + i * bw + 2, top + 9, x + (i + 1) * bw - 2, top + 9); line(x + i * bw + 2, top + H - 8, x + (i + 1) * bw - 2, top + H - 8); g.lineWidth = 3; }
  } else if (kind === 'sack') {
    const s = H / 2;
    box(x - 2, top + s, W / 2 + 2, s, '#f3e3bd', 9); box(l + w / 2, top + s, W / 2 + 2, s, '#f3e3bd', 9);
    box(x + W * 0.12, top, W * 0.76, s, '#fff2cf', 9);
    g.fillStyle = '#c23a52'; g.beginPath(); g.arc(0, top + s / 2, 3.5, 0, TAU); g.fill();
  } else {
    box(x, top, W, H, '#ff8fbf', 7); line(x + W * 0.36, top, x + W * 0.36, top + H);
    g.lineWidth = 4; line(x + W * 0.28, top + 9, x + W * 0.28, top + H - 9); line(x + W * 0.44, top + 9, x + W * 0.44, top + H - 9); g.lineWidth = 3;
  }
  box(l + 1.5, -P, w - 3, 4.5, '#c98a4b'); box(l + 1.5, -4.5, w - 3, 3, '#c98a4b');
  for (const px of [l + 5, -6, w / 2 - 17]) { g.fillStyle = '#7a4a2b'; g.fillRect(px, -7, 12, 4); }
}
