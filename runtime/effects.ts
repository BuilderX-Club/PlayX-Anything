// PlayX SFX-only adaptation of OpenGame SafeAudioKit (Apache-2.0). See README.md.
type Cue = "press" | "jump" | "stamp" | "miss";
const tones: Record<Cue, [number, number, number]> = {
  press: [310, 440, 0.065],
  jump: [270, 820, 0.14],
  stamp: [950, 510, 0.11],
  miss: [200, 75, 0.18],
};
export class Effects {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private meter?: AnalyserNode;
  private samples = new Float32Array(256);
  private playing = new Set<OscillatorNode>();
  private muted = false;
  private paused = false;
  constructor(
    private readonly button: HTMLButtonElement = document.querySelector<HTMLButtonElement>(
      "#sound",
    )!,
  ) {
    this.button.onclick = () => {
      this.muted = !this.muted;
      this.button.setAttribute("aria-pressed", String(this.muted));
      this.button.textContent = document.documentElement.lang.startsWith("en") ? (this.muted ? "Sound off" : "Sound on") : (this.muted ? "已静音" : "音效开");
      this.sync();
      if (!this.muted) {
        this.unlock();
        this.play("press");
      }
    };
  }
  unlock() {
    // A browser leaving fullscreen can omit the matching focus event.
    // An explicit new gesture in a visible document can safely re-arm the bus.
    if (document.hidden || this.muted) return;
    if (this.paused) this.suspend(false);
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext());
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -8;
        limit.ratio.value = 10;
        this.bus = ctx.createGain();
        this.bus.gain.value = 0.48;
        this.meter = ctx.createAnalyser();
        this.meter.fftSize = this.samples.length;
        this.bus.connect(limit).connect(this.meter).connect(ctx.destination);
        ctx.onstatechange = () => this.sample();
      }
      if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    } catch {
      this.button.dataset.audio = "unavailable";
    }
  }
  private sync() {
    if (!this.ctx || !this.bus) return;
    this.bus.gain.setTargetAtTime(
      this.muted || this.paused ? 0 : 0.48,
      this.ctx.currentTime,
      0.01,
    );
    if (this.muted || this.paused)
      for (const voice of this.playing) voice.stop();
    if (this.paused) void this.ctx.suspend().catch(() => {});
    else if (!this.muted) void this.ctx.resume().catch(() => {});
  }
  suspend(value: boolean) {
    this.paused = value;
    this.sync();
  }
  play(name: Cue) {
    if (
      !this.ctx ||
      !this.bus ||
      this.muted ||
      this.paused ||
      this.playing.size >= 4
    )
      return;
    const ctx = this.ctx,
      now = ctx.currentTime,
      osc = ctx.createOscillator(),
      env = ctx.createGain();
    const [a, b, duration] = tones[name];
    osc.type = "triangle";
    osc.frequency.setValueAtTime(a, now);
    osc.frequency.exponentialRampToValueAtTime(b, now + duration);
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env).connect(this.bus);
    this.playing.add(osc);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
      this.playing.delete(osc);
    };
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
  sample() {
    if (!this.ctx || !this.meter) return;
    this.meter.getFloatTimeDomainData(this.samples);
    let peak = 0;
    for (const s of this.samples) peak = Math.max(peak, Math.abs(s));
    const data = this.button.dataset;
    if (data.audio !== this.ctx.state) data.audio = this.ctx.state;
    const value = peak.toFixed(3);
    if (data.peak !== value) data.peak = value;
  }
}
