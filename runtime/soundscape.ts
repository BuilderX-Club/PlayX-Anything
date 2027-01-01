// Non-musical procedural foley. Voices are short shaped noise or a single mechanical transient.
export type Voice = {
  hz: number;
  end: number;
  ms: number;
  gain: number;
  wave?: OscillatorType | "noise";
  delay?: number;
};
export class Soundscape<K extends string> {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private voices?: GainNode;
  private noise?: AudioBuffer;
  private bed?: GainNode;
  private meter?: AnalyserNode;
  private paused = false;
  muted = false;
  constructor(
    private cues: Record<K, Voice[]>,
    private air = 0.02,
  ) {}
  unlock() {
    if (this.muted || this.paused || !window.AudioContext) return;
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.bus = c.createGain();
      this.bus.gain.value = 0.46;
      this.meter = c.createAnalyser();
      this.meter.fftSize = 256;
      this.bus.connect(this.meter).connect(c.destination);
      this.voices = c.createGain();
      this.voices.connect(this.bus);
      this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
      const wind = c.createBufferSource(),
        cut = c.createBiquadFilter();
      wind.buffer = this.noise;
      wind.loop = true;
      cut.type = "lowpass";
      cut.frequency.value = 460;
      this.bed = c.createGain();
      this.bed.gain.value = this.air;
      wind.connect(cut).connect(this.bed).connect(this.bus);
      wind.start();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }
  ambience(level: number) {
    this.air = level;
    if (this.bed && this.ctx)
      this.bed.gain.setTargetAtTime(level, this.ctx.currentTime, 0.35);
  }
  level() {
    if (!this.meter || this.paused || this.muted) return 0;
    const bins = new Uint8Array(128);
    this.meter.getByteFrequencyData(bins);
    return Math.max(...bins);
  }
  mute(value: boolean) {
    this.muted = value;
    this.sync();
  }
  suspend(value: boolean) {
    this.paused = value;
    this.sync();
  }
  private sync() {
    const c = this.ctx;
    if (!c || !this.bus) return;
    this.bus.gain.value = this.muted || this.paused ? 0 : 0.46;
    if (this.paused) void c.suspend().catch(() => {});
    else if (!this.muted) void c.resume().catch(() => {});
  }
  play(key: K, pan = 0) {
    const c = this.ctx;
    if (!c || !this.voices || this.muted || this.paused) return;
    for (const v of this.cues[key]) {
      const gain = c.createGain(),
        t = c.currentTime + (v.delay ?? 0) * 0.001,
        end = t + v.ms * 0.001;
      let src: AudioBufferSourceNode | OscillatorNode, freq: AudioParam;
      if (v.wave === "noise") {
        const s = c.createBufferSource(),
          filter = c.createBiquadFilter();
        s.buffer = this.noise!;
        filter.type = "bandpass";
        filter.Q.value = 1.4;
        freq = filter.frequency;
        s.connect(filter).connect(gain);
        src = s;
      } else {
        const osc = c.createOscillator();
        osc.type = v.wave ?? "sine";
        freq = osc.frequency;
        osc.connect(gain);
        src = osc;
      }
      freq.setValueAtTime(v.hz, t);
      freq.exponentialRampToValueAtTime(v.end, end);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(
        v.gain,
        t + Math.min(0.012, v.ms * 0.00025),
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      const pos = c.createStereoPanner();
      pos.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(pos).connect(this.voices);
      src.start(t);
      src.stop(end);
    }
  }
  // Ends what still rings or waits for its delay, as on a restart. The air goes on.
  hush() {
    const c = this.ctx;
    if (!c || !this.voices) return;
    this.voices.gain.setTargetAtTime(0, c.currentTime, 0.02);
    this.voices = c.createGain();
    this.voices.connect(this.bus!);
  }
  dispose() {
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = undefined;
  }
}
