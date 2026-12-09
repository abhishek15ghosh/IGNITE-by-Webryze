// All sound is synthesized locally. The first explicit sound-button gesture creates the graph.
export class Soundscape {
  constructor() {
    try {
      this.enabled = localStorage.getItem("ignite.sound") === "on";
    } catch {
      this.enabled = false;
    }
    this.nextCrackle = 0;
    this.mixClock = 0;
    this.matchLit = false;
  }
  unlock() {
    if (!this.enabled || !this.supported) return;
    try {
      if (!this.ctx) this.init();
      this.master.gain.setTargetAtTime(0.62, this.ctx.currentTime, 0.025);
      if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }
  revision = 0;
  state = "DARK";
  voices = new Set();
  get supported() {
    return Boolean(window.AudioContext || window.webkitAudioContext);
  }
  init() {
    const Context = window.AudioContext || window.webkitAudioContext;
    const ctx = (this.ctx = new Context());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    const seconds = 3;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < samples.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * 0.04) / 1.026;
      samples[i] = brown * 1.8 + (Math.random() * 2 - 1) * 0.075;
    }
    const overlap = Math.min(1024, samples.length / 8);
    for (let i = 0; i < overlap; i++) {
      const mix = i / overlap;
      samples[samples.length - overlap + i] =
        samples[samples.length - overlap + i] * (1 - mix) + samples[i] * mix;
    }
    this.bed = ctx.createBufferSource();
    this.bed.buffer = this.noise;
    this.bed.loop = true;
    this.bed.loopStart = overlap / ctx.sampleRate;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 1350;
    this.room = ctx.createGain();
    this.room.gain.value = 0;
    this.bed.connect(this.filter).connect(this.room).connect(this.master);
    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = "bandpass";
    this.airFilter.frequency.value = 650;
    this.airFilter.Q.value = 0.6;
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0;
    this.bed.connect(this.airFilter).connect(this.airGain).connect(this.master);
    this.bed.start();
  }
  async toggle() {
    const revision = ++this.revision;
    clearTimeout(this.muteTimer);
    this.enabled = !this.enabled;
    try {
      localStorage.setItem("ignite.sound", this.enabled ? "on" : "off");
    } catch {}
    try {
      if (!this.ctx) this.init();
      if (this.enabled) await this.ctx.resume();
      if (revision !== this.revision) return;
      this.master.gain.setTargetAtTime(
        this.enabled ? 0.62 : 0,
        this.ctx.currentTime,
        0.025,
      );
      this.setRoom();
      if (!this.enabled)
        this.muteTimer = setTimeout(() => {
          if (revision === this.revision) this.ctx.suspend().catch(() => {});
        }, 110);
    } catch {
      if (revision === this.revision) {
        this.enabled = false;
        try {
          localStorage.setItem("ignite.sound", "off");
        } catch {}
      }
      throw new Error("Audio is unavailable");
    }
  }
  setRoom() {
    if (!this.ctx) return;
    const active =
      this.matchLit || ["IGNITING", "BURNING"].includes(this.state);
    this.room.gain.setTargetAtTime(
      active ? 0.14 : 0,
      this.ctx.currentTime,
      active ? 0.44 : 0.16,
    );
  }
  setMatch(lit) {
    if (this.matchLit === lit) return;
    this.matchLit = lit;
    if (lit && this.enabled && this.ctx) {
      this.burst(0.12, 4600, 0.31);
      this.burst(0.21, 1750, 0.105, 0.075);
    }
    this.setRoom();
  }
  modulate(dt, brightness, wind) {
    if (!this.enabled || this.ctx?.state !== "running") return;
    this.mixClock += dt;
    if (this.mixClock < 0.075) return;
    const elapsed = this.mixClock;
    this.mixClock = 0;
    const burning = this.state === "BURNING",
      target = brightness * 0.105 + (this.matchLit ? 0.035 : 0);
    const now = this.ctx.currentTime;
    this.room.gain.setTargetAtTime(target, now, 0.12);
    this.filter.frequency.setTargetAtTime(650 + brightness * 850, now, 0.14);
    this.airGain.gain.setTargetAtTime(
      burning ? Math.min(0.13, Math.abs(wind) * 0.105) : 0,
      now,
      0.12,
    );
    if (burning) {
      this.nextCrackle -= elapsed;
      if (this.nextCrackle <= 0) {
        this.nextCrackle = 2.8 + Math.random() * 5.5;
        this.burst(
          0.023 + Math.random() * 0.032,
          1900 + Math.random() * 1200,
          0.032,
        );
      }
    }
  }
  setState(state) {
    this.state = state;
    if (state === "BURNING") this.nextCrackle = 1.8 + Math.random() * 3;
    if (state === "DARK" || state === "EXTINGUISHED")
      this.airGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    this.setRoom();
    if (!this.enabled || !this.ctx) return;
    if (state === "IGNITING") this.burst(0.18, 3400, 0.35);
    if (state === "EXTINGUISHING") this.burst(0.52, 900, 0.33);
  }
  burst(duration, cutoff, volume, delay = 0) {
    if (this.voices.size >= 4) return;
    const ctx = this.ctx,
      now = ctx.currentTime + delay;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = this.noise;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(
      cutoff * 0.32,
      now + duration,
    );
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(this.master);
    this.voices.add(source);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      this.voices.delete(source);
    };
    source.start(now, Math.random());
    source.stop(now + duration);
  }
  visibility(hidden) {
    if (this.ctx && this.enabled)
      (hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }
  dispose() {
    this.revision++;
    clearTimeout(this.muteTimer);
    for (const voice of this.voices) {
      try {
        voice.stop();
      } catch {}
    }
    this.bed?.stop();
    this.ctx?.close().catch(() => {});
  }
}
