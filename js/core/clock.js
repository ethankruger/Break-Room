/** Countdown that only runs while it is told to. Pausing never loses time. */
export class Clock {
  constructor({ onTick = () => {}, now = () => performance.now() } = {}) {
    this.now = now;
    this.onTick = onTick;
    this.total = 0;
    this.left = 0;
    this.running = false;
    this.onEnd = null;
  }
  set(seconds, onEnd, left = seconds) {
    this.stop();
    this.total = seconds;
    this.left = Math.min(seconds, Math.max(0, left));
    this.onEnd = onEnd;
    this.onTick(this.left, this.total);
  }
  start() {
    if (this.running || !this.onEnd) return;
    this.running = true;
    this.last = this.now();
    this.timer = setInterval(() => this.tick(), 100);
  }
  tick() {
    if (!this.running) return;
    const t = this.now();
    this.left = Math.max(0, this.left - (t - this.last) / 1000);
    this.last = t;
    this.onTick(this.left, this.total);
    if (this.left <= 0) {
      const end = this.onEnd;
      this.stop();
      this.onEnd = null;
      end?.();
    }
  }
  /** Bank the time since the last tick, then hold. */
  pause() {
    if (!this.running) return;
    this.left = Math.max(0, this.left - (this.now() - this.last) / 1000);
    this.stop();
  }
  stop() {
    this.running = false;
    clearInterval(this.timer);
  }
}
