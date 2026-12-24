// Synthesised effects. No files, and nothing is created until sound is turned on.
let ac = null;
let enabled = false;
export function setSound(on) {
  enabled = on;
  if (!on) ac?.suspend();
}
const SOUNDS = {
  tap: [['square', 320, 320, 0.03, 0.04]],
  good: [['triangle', 520, 520, 0.09, 0.14], ['triangle', 780, 780, 0.14, 0.14, 0.08]],
  great: [['triangle', 520, 520, 0.08, 0.14], ['triangle', 660, 660, 0.08, 0.14, 0.07], ['triangle', 990, 990, 0.2, 0.15, 0.14]],
  bad: [['sawtooth', 190, 120, 0.2, 0.08]],
  tick: [['square', 900, 900, 0.02, 0.03]],
  thud: [['sine', 130, 45, 0.18, 0.4], ['square', 90, 50, 0.05, 0.08]],
  perfect: [['sine', 130, 50, 0.14, 0.35], ['triangle', 880, 880, 0.12, 0.12], ['triangle', 1320, 1320, 0.2, 0.1, 0.07]],
  crash: [['sawtooth', 160, 30, 0.5, 0.16], ['square', 70, 30, 0.4, 0.12]],
  slide: [['sine', 260, 340, 0.06, 0.06]],
  merge: [['triangle', 330, 500, 0.1, 0.14]],
  vend: [['sine', 90, 60, 0.12, 0.3], ['square', 220, 90, 0.12, 0.06, 0.32]],
  sonar: [['sine', 720, 640, 0.5, 0.1]],
  win: [['triangle', 523, 523, 0.12, 0.14], ['triangle', 659, 659, 0.12, 0.14, 0.11], ['triangle', 784, 784, 0.12, 0.14, 0.22], ['triangle', 1047, 1047, 0.32, 0.15, 0.33]],
};
/** @param {number} [pitch] multiplier, used for rising combos */
export function sfx(name, pitch = 1) {
  if (!enabled || !SOUNDS[name]) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    for (const [type, f0, f1, dur, vol, at = 0] of SOUNDS[name]) {
      const t = ac.currentTime + at;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0 * pitch, t);
      o.frequency.exponentialRampToValueAtTime(f1 * pitch, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  } catch { /* audio is optional */ }
}
