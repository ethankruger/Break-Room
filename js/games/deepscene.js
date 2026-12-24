// The descent. One canvas, everything drawn in code. Depth in metres maps to a
// tall virtual sea that scrolls past the submarine.
import { Rng } from '../core/rng.js';

const PX = 1.5; // pixels per metre
const FLOOR = 4270;
const WATER = [[0, 0x74, 0xd6, 0xe2], [250, 0x37, 0xa6, 0xcb], [800, 0x15, 0x66, 0xa3], [1500, 0x0c, 0x38, 0x73], [2400, 0x08, 0x1d, 0x4a], [3300, 0x05, 0x10, 0x30], [4300, 0x03, 0x08, 0x1c]];
const INK = '#0a1330';
const TAU = Math.PI * 2;

function water(m) {
  m = Math.max(0, Math.min(4299, m));
  const i = WATER.findIndex((w) => w[0] > m);
  const a = WATER[i - 1], b = WATER[i], t = (m - a[0]) / (b[0] - a[0]);
  return `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * t)).join(',')})`;
}
function glowSprite(color, r = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, r * 2, r * 2);
  return c;
}

export class DeepScene {
  constructor(canvas, { reduced }) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.reduced = reduced;
    this.depth = 0;
    this.target = 0;
    this.vel = 0;
    this.t = 0;
    this.bubbles = [];
    this.glows = { warm: glowSprite('rgba(255,226,150,.85)'), cyan: glowSprite('rgba(120,240,255,.7)'), pink: glowSprite('rgba(255,140,200,.6)'), red: glowSprite('rgba(255,90,50,.7)') };
    this.#populate();
    this.ro = new ResizeObserver(() => { this.#size(); this.draw(); });
    this.ro.observe(canvas);
    this.#size();
    this.subY = this.anchor = this.h * 0.7;
    this.placed = false;
  }
  #size() {
    const r = this.cv.getBoundingClientRect();
    const d = Math.min(2, devicePixelRatio || 1);
    this.w = r.width || 1;
    this.h = r.height || 1;
    this.cv.width = Math.round(this.w * d);
    this.cv.height = Math.round(this.h * d);
    this.g.setTransform(d, 0, 0, d, 0, 0);
  }
  #populate() {
    const r = new Rng('sea life');
    const L = (this.life = []);
    const add = (n, lo, hi, kind, size, speed, colors) => {
      for (let i = 0; i < n; i++) L.push({ kind, d: r.range(lo, hi), x: r.next(), s: r.range(size[0], size[1]), v: r.range(speed[0], speed[1]) * (r.next() < 0.5 ? -1 : 1), p: r.range(0, TAU), c: r.pick(colors) });
    };
    add(9, 70, 700, 'school', [5, 8], [14, 26], ['#ffd34d', '#ff8a5c', '#f7f7f0']);
    add(12, 60, 900, 'fish', [12, 22], [10, 22], ['#f58a42', '#f0c62f', '#e2574c', '#8be0c8']);
    add(9, 700, 1700, 'fish', [14, 30], [8, 16], ['#5f8fc4', '#7da7cf', '#466fa6']);
    add(11, 850, 2500, 'jelly', [15, 32], [2, 6], ['#ffb3d9', '#a5e8ff', '#d9b8ff']);
    add(4, 1500, 2900, 'squid', [26, 40], [9, 15], ['#b34a56', '#8f3b5e']);
    add(8, 1950, 4100, 'angler', [22, 36], [6, 12], ['#2b2440', '#1f2c4a']);
    add(9, 2300, 4150, 'eel', [40, 80], [10, 18], ['#3f6b80', '#5b4a78']);
    L.push({ kind: 'whale', d: 1230, x: 0.7, s: 120, v: -7, p: 0, c: '#0b2c5c' });
    L.push({ kind: 'mug', d: 560, x: 0.2, s: 16, v: 2, p: 1, c: '#f4f7dc' });
    L.push({ kind: 'chair', d: 1420, x: 0.24, s: 30, v: 1.5, p: 2, c: '#26365f' });
    L.push({ kind: 'machine', d: 2720, x: 0.78, s: 62, v: 0, p: 0, c: '#2440b0' });
    this.snow = Array.from({ length: 70 }, () => ({ x: r.next(), y: r.next(), s: r.range(0.6, 2), z: r.range(0.4, 1.1) }));
    this.kelp = Array.from({ length: 16 }, (_, i) => ({ side: i % 2, off: r.range(0, 0.2), len: r.range(180, 420), p: r.range(0, TAU), w: r.range(5, 10) }));
    this.wall = Array.from({ length: 90 }, () => [r.next(), r.next()]);
  }

  start() {
    if (this.raf) return;
    this.last = performance.now();
    const loop = (now) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.draw();
    };
    if (this.reduced) this.draw();
    else this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  destroy() { this.stop(); this.ro.disconnect(); }

  diveTo(m, instant) {
    this.target = Math.min(m, FLOOR - 60);
    if (instant || this.reduced) { this.depth = this.target; this.vel = 0; this.draw(); }
  }
  /** Leave the area above `y` for the interface. */
  keepClear(y) {
    this.anchor = Math.min(this.h - 46, y + (this.h - y) * 0.46);
    if (this.reduced || !this.placed) { this.subY = this.anchor; this.placed = true; this.draw(); }
  }
  step(dt) {
    this.t += dt;
    this.subY += (this.anchor - this.subY) * Math.min(1, dt * 5);
    // critically damped spring: quick to leave, soft to arrive
    const k = 7, a = k * (this.target - this.depth) - 5.3 * this.vel;
    this.vel += a * dt;
    this.depth += this.vel * dt;
    if (Math.random() < 0.05 + Math.abs(this.vel) * 0.004) this.bubbles.push({ x: -46, y: (Math.random() - 0.5) * 8, r: 1.5 + Math.random() * 3.5, a: 1 });
    for (const b of this.bubbles) { b.y -= (50 + this.vel * PX * 0.9) * dt; b.x += Math.sin(this.t * 6 + b.r * 9) * 0.5; b.a -= dt * 0.6; }
    this.bubbles = this.bubbles.filter((b) => b.a > 0);
  }

  draw() {
    const { g, w, h, t } = this;
    const { subY } = this;
    const top = this.depth - subY / PX;
    const yOf = (d) => (d - top) * PX;
    const grad = g.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i <= 4; i++) grad.addColorStop(i / 4, water(top + (h * i) / 4 / PX));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    const surf = yOf(0);
    if (surf > -260) this.#surface(surf);
    if (this.depth < 1250) this.#kelp(yOf);
    this.#walls(yOf, top);

    const dark = Math.min(1, Math.max(0, (this.depth - 900) / 1300));
    // marine snow
    g.fillStyle = `rgba(230,245,255,${0.1 + dark * 0.35})`;
    for (const p of this.snow) {
      const y = ((((p.y * h * 1.4 + t * 9 * p.z - this.depth * PX * p.z) % (h * 1.4)) + h * 1.4) % (h * 1.4)) - 20;
      g.fillRect(((p.x * w + Math.sin(t * 0.4 + p.y * 9) * 8) % w), y, p.s, p.s);
    }
    for (const c of this.life) {
      const y = yOf(c.d);
      if (y < -180 || y > h + 180) continue;
      const span = w + 260;
      const x = ((((c.x * w + c.v * t) % span) + span) % span) - 130;
      g.save();
      g.translate(x, y + Math.sin(t * 0.8 + c.p) * 5);
      this[`_${c.kind}`](c, dark);
      g.restore();
    }
    const fl = yOf(FLOOR);
    if (fl < h + 60) this.#floor(fl);
    this.#sub(w * (w < 700 ? 0.6 : 0.5), subY, dark);
    this.#ruler(yOf, top);
  }

  #surface(y) {
    const { g, w, t } = this;
    const sky = g.createLinearGradient(0, y - 300, 0, y);
    sky.addColorStop(0, '#ffe3a1'); sky.addColorStop(1, '#fff6d8');
    g.fillStyle = sky;
    g.fillRect(0, y - 1000, w, 1000);
    g.fillStyle = '#f6b91c';
    g.beginPath(); g.arc(w * 0.8, y - 34, 26, 0, TAU); g.fill();
    // light shafts
    g.save();
    g.globalAlpha = 0.16;
    g.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) {
      const x = w * (0.05 + i * 0.22) + Math.sin(t * 0.3 + i) * 14;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 34, y); g.lineTo(x - 40, y + 460); g.lineTo(x - 120, y + 460); g.fill();
    }
    g.restore();
    for (const [amp, off, col] of [[6, 0, '#a9ecec'], [5, 7, '#74d6e2']]) {
      g.fillStyle = col;
      g.beginPath(); g.moveTo(0, y + 40);
      for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, y + off + Math.sin(x * 0.03 + t * 1.4 + off) * amp);
      g.lineTo(w, y + 40); g.fill();
      if (off) break;
      g.globalAlpha = 0.9;
    }
    g.globalAlpha = 1;
  }
  #kelp(yOf) {
    const { g, w, t } = this;
    const base = yOf(790);
    if (base < -500) return;
    g.lineCap = 'round';
    for (const k of this.kelp) {
      const x0 = k.side ? w - k.off * w * 0.9 : k.off * w * 0.9;
      g.strokeStyle = k.w > 7 ? '#1d6b52' : '#2d8b62';
      g.lineWidth = k.w;
      g.beginPath();
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const y = base + 20 - (k.len * PX * i) / n;
        const x = x0 + Math.sin(i * 0.7 + t * 0.9 + k.p) * (3 + i * 0.9);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = '#123f5e';
    for (const side of [0, 1]) {
      const sx = side ? w : 0, d = side ? -1 : 1;
      g.beginPath(); g.moveTo(sx, base - 26);
      g.lineTo(sx + d * w * 0.12, base - 10); g.lineTo(sx + d * w * 0.24, base + 16); g.lineTo(sx + d * w * 0.16, base + 60); g.lineTo(sx, base + 190); g.fill();
    }
  }
  #walls(yOf, top) {
    if (this.depth < 2500) return;
    const { g, w, h } = this;
    const step = 40;
    const first = Math.floor(top / step) - 1, last = Math.ceil((top + h / PX) / step) + 1;
    for (const side of [0, 1]) {
      const x = (i) => {
        const close = Math.min(1, Math.max(0, (i * step - 2700) / 1300));
        const v = this.wall[((i % 90) + 90) % 90][side] * 0.09 + close * 0.13;
        return side ? w - v * w : v * w;
      };
      g.fillStyle = '#02060f';
      g.beginPath(); g.moveTo(side ? w + 5 : -5, yOf(first * step));
      for (let i = first; i <= last; i++) if (i * step > 2600) g.lineTo(x(i), yOf(i * step));
      g.lineTo(side ? w + 5 : -5, yOf(last * step)); g.fill();
    }
  }
  #floor(y) {
    const { g, w, t } = this;
    g.fillStyle = '#0a0d1c';
    g.beginPath(); g.moveTo(0, y + 600);
    for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, y + Math.sin(x * 0.05) * 6 + Math.sin(x * 0.013) * 10);
    g.lineTo(w, y + 600); g.fill();
    for (const [f, s] of [[0.16, 1], [0.74, 1.3], [0.86, 0.8]]) {
      const x = w * f;
      g.drawImage(this.glows.red, x - 50 * s, y - 80 * s, 100 * s, 90 * s);
      g.fillStyle = '#1a1424';
      g.beginPath(); g.moveTo(x - 16 * s, y + 8); g.lineTo(x - 7 * s, y - 34 * s); g.lineTo(x + 7 * s, y - 34 * s); g.lineTo(x + 18 * s, y + 8); g.fill();
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.35 + i / 5) % 1;
        g.fillStyle = `rgba(190,170,190,${0.28 * (1 - k)})`;
        g.beginPath(); g.arc(x + Math.sin(k * 7 + i) * 8, y - 36 * s - k * 90, 6 + k * 14, 0, TAU); g.fill();
      }
    }
  }
  #ruler(yOf, top) {
    const { g, w, h } = this;
    g.save();
    g.fillStyle = g.strokeStyle = 'rgba(255,253,235,.8)';
    g.font = '700 12px Barlow, sans-serif';
    g.textAlign = 'right';
    g.lineWidth = 2;
    for (let d = Math.max(0, Math.ceil(top / 50) * 50); yOf(d) < h; d += 50) {
      const y = yOf(d), major = d % 250 === 0;
      if (d > 0 && this.depth < 60 && d < 0) continue;
      g.beginPath(); g.moveTo(w, y); g.lineTo(w - (major ? 16 : 8), y); g.stroke();
      if (major && d) g.fillText(d.toLocaleString('en-US'), w - 21, y + 4);
    }
    g.restore();
  }

  /** A vacuum flask with a propeller. */
  #sub(x, y, dark) {
    const { g, t } = this;
    const tilt = Math.max(-0.35, Math.min(0.42, this.vel * 0.0011)) + (this.reduced ? 0 : Math.sin(t * 1.3) * 0.03);
    g.save();
    g.translate(x, y + (this.reduced ? 0 : Math.sin(t * 1.7) * 4));
    for (const b of this.bubbles) {
      g.strokeStyle = `rgba(225,248,255,${b.a})`;
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke();
    }
    g.rotate(tilt);
    if (dark > 0.05) {
      g.save();
      g.globalAlpha = dark * 0.5;
      const beam = g.createLinearGradient(46, 0, 260, 0);
      beam.addColorStop(0, 'rgba(255,240,180,.9)'); beam.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = beam;
      g.beginPath(); g.moveTo(46, -6); g.lineTo(260, -66); g.lineTo(260, 74); g.lineTo(46, 8); g.fill();
      g.restore();
      g.globalAlpha = dark * 0.5;
      g.drawImage(this.glows.warm, -70, -70, 140, 140);
      g.globalAlpha = 1;
    }
    g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = 'round';
    // propeller
    const p = this.reduced ? 1 : Math.cos(t * (14 + Math.abs(this.vel) * 0.1));
    g.fillStyle = '#fffdeb';
    g.beginPath(); g.ellipse(-52, 0, 4, 15 * Math.abs(p) + 2, 0, 0, TAU); g.fill(); g.stroke();
    // cap (the flask's cup) and body
    g.fillStyle = '#d9382b';
    g.beginPath(); g.roundRect(-49, -14, 18, 28, 4); g.fill(); g.stroke();
    g.fillStyle = '#f6b91c';
    g.beginPath(); g.roundRect(-32, -19, 74, 38, [4, 19, 19, 4]); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.fillRect(-26, -13, 44, 5);
    g.strokeStyle = '#2440b0'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-20, -17); g.lineTo(-20, 17); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 3;
    // handle as a conning tower
    g.beginPath(); g.moveTo(-12, -20); g.lineTo(-12, -31); g.lineTo(12, -31); g.lineTo(12, -20); g.stroke();
    // porthole
    g.fillStyle = dark > 0.3 ? '#ffe9a6' : '#c9f1f7';
    g.beginPath(); g.arc(20, 0, 10, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = INK;
    g.beginPath(); g.arc(18, 1, 2, 0, TAU); g.arc(25, 1, 2, 0, TAU); g.fill();
    g.lineWidth = 2;
    g.beginPath(); g.arc(21.5, 3.5, 2.6, 0.2, Math.PI - 0.2); g.stroke();
    g.restore();
  }

  _fish(c) {
    const { g, t } = this;
    if (c.v < 0) g.scale(-1, 1);
    const s = c.s, wag = Math.sin(t * 7 + c.p) * 0.25;
    g.fillStyle = c.c;
    g.beginPath(); g.moveTo(-s * 0.7, 0); g.lineTo(-s * 1.35, -s * (0.45 + wag)); g.lineTo(-s * 1.35, s * (0.45 - wag)); g.fill();
    g.beginPath(); g.ellipse(0, 0, s, s * 0.55, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(-s * 0.15, -s * 0.5, s * 0.2, s);
    g.fillStyle = INK;
    g.beginPath(); g.arc(s * 0.58, -s * 0.1, Math.max(1.4, s * 0.1), 0, TAU); g.fill();
  }
  _school(c) {
    const { g } = this;
    for (let i = 0; i < 9; i++) {
      g.save();
      g.translate((i % 3) * 24 + (i > 4 ? 9 : 0), Math.floor(i / 3) * 15 + Math.sin(this.t * 2 + i) * 3);
      this._fish({ ...c, p: c.p + i });
      g.restore();
    }
  }
  _jelly(c, dark) {
    const { g, t } = this;
    const s = c.s, beat = 1 + Math.sin(t * 2.2 + c.p) * 0.12;
    g.globalAlpha = 0.25 + dark * 0.4;
    g.drawImage(c.c === '#ffb3d9' ? this.glows.pink : this.glows.cyan, -s * 2, -s * 2, s * 4, s * 4);
    g.globalAlpha = 0.85;
    g.strokeStyle = g.fillStyle = c.c;
    g.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * s * 0.32, 0);
      g.quadraticCurveTo(i * s * 0.32 + Math.sin(t * 2 + i) * 7, s * 0.9, i * s * 0.26 + Math.sin(t * 2 + i + 1) * 9, s * 1.8);
      g.stroke();
    }
    g.beginPath(); g.ellipse(0, 0, s * beat, s * 0.85, 0, Math.PI, TAU); g.quadraticCurveTo(0, s * 0.35, -s * beat, 0); g.fill();
  }
  _squid(c) {
    const { g, t } = this;
    if (c.v < 0) g.scale(-1, 1);
    const s = c.s;
    g.strokeStyle = g.fillStyle = c.c;
    g.lineWidth = 4; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-s * 0.4, i * 3); g.quadraticCurveTo(-s, i * 6 + Math.sin(t * 3 + i) * 6, -s * 1.7, i * 7 + Math.sin(t * 3 + i + 1) * 9); g.stroke(); }
    g.beginPath(); g.moveTo(s * 1.3, 0); g.lineTo(s * 0.7, -s * 0.5); g.lineTo(-s * 0.4, -s * 0.24); g.lineTo(-s * 0.4, s * 0.24); g.lineTo(s * 0.7, s * 0.5); g.fill();
    g.fillStyle = '#fffdeb'; g.beginPath(); g.arc(-s * 0.18, -2, s * 0.12, 0, TAU); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(-s * 0.18, -2, s * 0.06, 0, TAU); g.fill();
  }
  _angler(c) {
    const { g, t } = this;
    if (c.v < 0) g.scale(-1, 1);
    const s = c.s, lx = s * 1.5, ly = -s * 0.75 + Math.sin(t * 2 + c.p) * 4;
    g.drawImage(this.glows.cyan, lx - s * 1.3, ly - s * 1.3, s * 2.6, s * 2.6);
    g.fillStyle = c.c; g.strokeStyle = '#56648f'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-s * 0.8, 0); g.lineTo(-s * 1.5, -s * 0.5); g.lineTo(-s * 1.4, s * 0.5); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, 0, s, s * 0.78, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(s * 0.2, -s * 0.74); g.quadraticCurveTo(s * 0.9, -s * 1.5, lx, ly); g.stroke();
    g.fillStyle = '#dffbff'; g.beginPath(); g.arc(lx, ly, 3.5, 0, TAU); g.fill();
    g.beginPath(); g.arc(s * 0.4, -s * 0.25, s * 0.12, 0, TAU); g.fill();
    g.beginPath();
    for (let i = 0; i < 5; i++) { const x = s * (0.3 + i * 0.13); g.moveTo(x, s * 0.12); g.lineTo(x + s * 0.05, s * 0.36); g.lineTo(x + s * 0.1, s * 0.12); }
    g.fill();
  }
  _eel(c) {
    const { g, t } = this;
    if (c.v < 0) g.scale(-1, 1);
    g.strokeStyle = c.c; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const y = (k) => Math.sin(k * 0.6 - t * 4 + c.p) * 7;
      g.lineWidth = 3 + i * 0.6;
      g.beginPath(); g.moveTo((i / 12 - 1) * c.s, y(i)); g.lineTo(((i + 1) / 12 - 1) * c.s, y(i + 1)); g.stroke();
      if (i % 3 === 1) { g.fillStyle = '#9ff5ff'; g.fillRect((i / 12 - 1) * c.s, y(i) - 1, 2.5, 2.5); }
    }
  }
  _whale(c) {
    const { g, t } = this;
    if (c.v < 0) g.scale(-1, 1);
    const s = c.s, f = Math.sin(t * 0.9) * 10;
    g.fillStyle = c.c;
    g.beginPath(); g.moveTo(s, -6); g.bezierCurveTo(s * 0.9, -s * 0.46, -s * 0.2, -s * 0.42, -s * 0.95, -4 + f * 0.4);
    g.lineTo(-s * 1.28, -26 + f); g.lineTo(-s * 1.16, 2 + f * 0.6); g.lineTo(-s * 1.3, 24 + f); g.lineTo(-s * 0.9, 8 + f * 0.4);
    g.bezierCurveTo(-s * 0.2, s * 0.3, s * 0.7, s * 0.36, s, -6); g.fill();
    g.beginPath(); g.moveTo(s * 0.2, s * 0.16); g.lineTo(-s * 0.12, s * 0.46); g.lineTo(-s * 0.08, s * 0.14); g.fill();
    g.fillStyle = '#7fb0de'; g.beginPath(); g.arc(s * 0.68, -2, 3, 0, TAU); g.fill();
  }
  _mug(c) {
    const { g, t } = this;
    g.rotate(Math.sin(t * 0.5) * 0.5 + 0.5);
    g.lineWidth = 3; g.strokeStyle = INK; g.fillStyle = c.c;
    g.beginPath(); g.arc(15, 0, 8, -1.4, 1.4); g.stroke();
    g.beginPath(); g.roundRect(-14, -16, 28, 32, 4); g.fill(); g.stroke();
    g.fillStyle = '#d9382b'; g.fillRect(-12, -3, 24, 7);
  }
  _chair(c) {
    const { g, t } = this;
    g.rotate(Math.sin(t * 0.3) * 0.4 - 0.4);
    g.lineWidth = 4; g.strokeStyle = '#6f86bd'; g.fillStyle = c.c;
    g.beginPath(); g.roundRect(-20, -42, 34, 34, 8); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-24, -4, 46, 11, 5); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-1, 8); g.lineTo(-1, 26); g.moveTo(-22, 34); g.lineTo(-1, 26); g.lineTo(20, 34); g.stroke();
  }
  _machine(c) {
    const { g, t } = this;
    const s = c.s;
    g.rotate(0.32);
    const on = this.reduced || Math.sin(t * 9) + Math.sin(t * 2.3) > -0.7;
    if (on) g.drawImage(this.glows.warm, -s * 1.6, -s * 1.9, s * 3.2, s * 3.2);
    g.lineWidth = 3; g.strokeStyle = '#0a1330'; g.fillStyle = c.c;
    g.beginPath(); g.roundRect(-s * 0.5, -s, s, s * 1.7, 6); g.fill(); g.stroke();
    g.fillStyle = on ? '#f4f7dc' : '#46506e';
    g.fillRect(-s * 0.4, -s * 0.85, s * 0.56, s * 1.05); g.strokeRect(-s * 0.4, -s * 0.85, s * 0.56, s * 1.05);
    g.fillStyle = '#d9382b'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(-s * 0.34 + j * s * 0.25, -s * 0.74 + i * s * 0.33, s * 0.16, s * 0.2);
    g.fillStyle = '#1d6b52'; g.beginPath(); g.ellipse(-s * 0.4, s * 0.66, s * 0.3, s * 0.13, 0, 0, TAU); g.ellipse(s * 0.3, s * 0.7, s * 0.4, s * 0.12, 0, 0, TAU); g.fill();
  }
}
