import { h, fmt } from '../ui/dom.js';
import { SECONDS, LIVES, STEP, Sim } from './rules/stacker.js';
import { DockScene } from './dockscene.js';

export function create(ctx) {
  const { root, clock, sfx, say } = ctx;
  const sim = new Sim(ctx.seed, ctx.saved?.sim);
  const canvas = h('canvas', { class: 'fill', 'aria-hidden': 'true' });
  const score = h('b', {});
  const high = h('span', {});
  const lives = h('span', { class: 'ds-lives', role: 'img' });
  // The whole stage is the button, so a thumb can land anywhere.
  const pad = h('button', { class: 'ds-pad', 'aria-label': 'Drop pallet', onpointerdown: (e) => { if (e.button === 0) drop(); }, onclick: (e) => { if (e.detail === 0) drop(); } });
  const hint = h('p', { class: 'ds-hint' }, 'Tap to drop');
  root.append(canvas, h('div', { class: 'ds-hud' }, high, score, lives), hint, pad);
  const scene = new DockScene(canvas, { reduced: ctx.reduced });
  let raf = 0;
  let last = 0;
  let acc = 0;
  let slow = 0;
  let endIn = 0;
  let done = false;

  function hud() {
    score.textContent = fmt(sim.score);
    high.textContent = `${sim.blocks.length} high`;
    const left = LIVES - sim.lost;
    lives.setAttribute('aria-label', `${left} pallets left to lose`);
    lives.replaceChildren(...Array.from({ length: LIVES }, (_, i) => h('i', { class: i < left ? '' : 'gone' }, i < left ? '■' : '✕')));
  }
  function drop() {
    if (!raf || done) return;
    if (sim.drop()) { sfx('tap'); hint.hidden = true; }
  }
  function handle(e) {
    const side = sim.bal.side > 0 ? 'right' : 'left';
    const lean = sim.bal.margin > 0.7 ? 'Steady.' : sim.bal.margin > 0.3 ? `Leaning ${side}.` : `Close to tipping ${side}.`;
    if (e.type === 'land') { scene.jolt(3); scene.burst(e.x, e.y, 7, ['#fffdeb', '#dca15a']); scene.pop(e.x, e.y + 60, `+${e.gain}`); sfx('thud'); say(`Landed, ${sim.blocks.length} high. ${lean}`); }
    if (e.type === 'perfect') {
      scene.jolt(4); scene.burst(e.x, e.y, 20, ['#f6b91c', '#fffdeb', '#ff8fbf', '#7fd0dc'], 230);
      scene.pop(e.x, e.y + 60, e.eased ? 'Straightened!' : e.combo > 1 ? `Dead level x${e.combo}` : 'Dead level', true);
      sfx('perfect', 1 + Math.min(e.combo - 1, 8) * 0.08);
      say(`Dead level, combo ${e.combo}. ${lean}`);
    }
    if (e.type === 'lost') { scene.jolt(6); scene.pop(e.x, e.y + 40, 'Missed'); sfx('bad'); say(`Missed. ${LIVES - sim.lost} left to lose.`); }
    if (e.type === 'tip') { sfx('bad'); say('The stack is going over.'); slow = ctx.reduced ? 0 : 0.5; }
    if (e.type === 'collapse') { scene.jolt(14); scene.burst(180, sim.top + 40, 40, ['#dca15a', '#fffdeb', '#e4572e', '#2440b0'], 320); sfx('crash'); }
    if (e.type === 'splash') scene.burst(e.x, e.y, 12, ['#7fd0dc', '#fffdeb'], 240);
    if (e.type === 'land' || e.type === 'perfect' || e.type === 'lost') { hud(); ctx.save(); }
    if (sim.over && !endIn) { clock.stop(); endIn = sim.over === 'collapse' ? 2.1 : 1.3; }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    slow = Math.max(0, slow - dt);
    acc += dt * (slow > 0 ? 0.45 : 1);
    while (acc >= STEP) {
      sim.step(STEP);
      acc -= STEP;
      if (sim.events.length) sim.events.splice(0).forEach(handle);
    }
    scene.update(dt, sim);
    scene.draw(sim);
    if (endIn && (endIn -= dt) <= 0) finish();
  }
  function run() { if (raf || done) return; last = performance.now(); raf = requestAnimationFrame(frame); }
  function halt() { cancelAnimationFrame(raf); raf = 0; }

  function timeUp() {
    // A pallet already in the air still counts.
    const wait = () => { if (done) return; if (sim.falling) return setTimeout(wait, 60); if (!sim.over) { sim.over = 'time'; endIn = 0.7; hud(); } };
    sim.wait = 99;
    wait();
  }
  function finish() {
    if (done) return;
    done = true;
    halt();
    const tall = Math.max(sim.blocks.length, peak);
    ctx.finish({
      score: sim.score,
      share: `${'📦'.repeat(Math.min(10, Math.ceil(tall / 3)))}${{ collapse: '💥', lost: '💦', time: '⏱️' }[sim.over] ?? ''} ${tall} high${sim.maxCombo > 1 ? `, combo ${sim.maxCombo}` : ''}`,
      stats: { 'max.dsHeight': tall, 'max.dsCombo': sim.maxCombo },
      headline: { collapse: 'Timber', lost: 'Overboard', time: 'Shift over' }[sim.over] ?? 'Shift over',
      detail: `${tall} pallets high. Longest dead level run: ${sim.maxCombo}.`,
    });
  }
  let peak = ctx.saved?.peak ?? 0;
  const watchPeak = () => { peak = Math.max(peak, sim.blocks.length); };
  const push = sim.events.push.bind(sim.events);
  sim.events.push = (e) => { watchPeak(); return push(e); };

  const onResize = new ResizeObserver(() => { scene.resize(); scene.settle(sim); if (!raf) scene.draw(sim); });
  onResize.observe(canvas);
  return {
    start() {
      hud();
      scene.settle(sim);
      if (sim.over) return finish();
      clock.set(SECONDS, timeUp, ctx.saved?.left ?? SECONDS);
      clock.start();
      run();
      pad.focus({ preventScroll: true });
      say('Tap or press space to drop each pallet.');
    },
    pause: halt,
    resume: run,
    holdClock: () => !!sim.over,
    serialize: () => ({ sim: sim.serialize(), peak, left: clock.left }),
    onKey(e) { if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); if (!e.repeat) drop(); } },
    destroy() { done = true; halt(); onResize.disconnect(); },
    sim, // for the browser tests
  };
}
