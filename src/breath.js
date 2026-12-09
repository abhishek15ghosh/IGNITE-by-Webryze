import { clamp, smooth } from "./experience.js";

// Acoustic proxy: reject strongly periodic and narrow-band signals, then require
// a sustained broadband rise relative to the measured room floor.
export class BreathDetector {
  constructor() {
    this.baseline = [];
    this.floor = 0.003;
    this.age = 0;
    this.level = 0;
    this.hold = 0;
  }
  sample(wave, bins, rate, dt) {
    this.age += dt;
    let power = 0;
    for (const x of wave) power += x * x;
    const rms = Math.sqrt(power / wave.length);
    if (this.age < 0.95) {
      this.baseline.push(rms);
      return { ready: false, level: 0, blow: false };
    }
    if (this.baseline.length) {
      this.baseline.sort((a, b) => a - b);
      this.floor = Math.max(
        0.002,
        this.baseline[Math.floor(this.baseline.length * 0.5)],
      );
      this.baseline.length = 0;
    }
    const binHz = rate / (2 * bins.length);
    let sum = 0,
      logs = 0,
      peak = 0,
      low = 0,
      n = 0;
    for (
      let i = Math.ceil(90 / binHz);
      i < Math.min(bins.length, 4200 / binHz);
      i++
    ) {
      const p = Math.pow(10, Math.max(-110, bins[i]) * 0.1);
      sum += p;
      logs += Math.log(p);
      peak = Math.max(peak, p);
      if (i * binHz < 1250) low += p;
      n++;
    }
    const flatness = Math.exp(logs / n) / (sum / n);
    const step = Math.max(1, Math.round(rate / 6000));
    let periodic = 0;
    if (rms > this.floor * 1.35) {
      for (
        let lag = Math.floor(rate / (step * 420));
        lag <= rate / (step * 75);
        lag += 2
      ) {
        let cross = 0,
          a = 0,
          b = 0;
        for (let i = 0; i < wave.length / step - lag; i += 2) {
          const x = wave[i * step],
            y = wave[(i + lag) * step];
          cross += x * y;
          a += x * x;
          b += y * y;
        }
        periodic = Math.max(periodic, cross / (Math.sqrt(a * b) + 1e-12));
      }
    }
    const broad =
      smooth(0.055, 0.22, flatness) * (1 - smooth(0.09, 0.24, peak / sum));
    const noiseLike =
      broad * (1 - smooth(0.38, 0.68, periodic)) * smooth(0.1, 0.25, low / sum);
    const snr = rms / Math.max(0.002, this.floor);
    const target =
      noiseLike *
      smooth(1.7, 3.4, snr) *
      smooth(0.006, 0.025, rms - this.floor);
    if (snr < 1.6)
      this.floor +=
        (Math.max(0.002, rms) - this.floor) * (1 - Math.exp(-dt * 0.32));
    this.level +=
      (target - this.level) *
      (1 - Math.exp(-dt * (target > this.level ? 7 : 5)));
    this.hold =
      target > 0.46
        ? this.hold + dt * clamp(target + 0.1)
        : Math.max(0, this.hold - dt * 2.4);
    return { ready: true, level: this.level, blow: this.hold > 1.08 };
  }
}

export class BreathInput {
  constructor(notify) {
    this.notify = notify;
    this.session = null;
    this.level = 0;
  }
  start() {
    if (this.session) return;
    const s = (this.session = {
      age: 0,
      sinceSample: 0,
      phase: "requesting",
      detector: new BreathDetector(),
    });
    this.notify("Waiting for microphone permission");
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      s.ctx = new Context();
      // Resume inside this explicit gesture. The analyser has no speaker connection.
      const resumed = s.ctx.resume();
      resumed.catch(() => {
        if (this.session === s)
          this.stop("Microphone unavailable. Use Extinguish.");
      });
      const pending = navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });
      pending
        .then(async (stream) => {
          if (this.session !== s) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          s.stream = stream;
          await resumed;
          if (this.session !== s) return;
          s.analyser = s.ctx.createAnalyser();
          s.analyser.fftSize = 2048;
          s.analyser.smoothingTimeConstant = 0.18;
          s.source = s.ctx.createMediaStreamSource(stream);
          s.source.connect(s.analyser);
          s.wave = new Float32Array(s.analyser.fftSize);
          s.bins = new Float32Array(s.analyser.frequencyBinCount);
          s.phase = "calibrating";
          s.age = 0;
          for (const t of stream.getTracks())
            t.onended = () => {
              if (this.session === s) this.stop("Microphone disconnected.");
            };
          this.notify("Listening to the room…");
        })
        .catch((error) => {
          if (this.session === s)
            this.stop(
              error.name === "NotAllowedError"
                ? "Microphone access declined."
                : "Microphone unavailable.",
            );
        });
    } catch {
      this.stop("Microphone unavailable.");
    }
  }
  step(dt) {
    const s = this.session;
    if (!s) return false;
    s.age += dt;
    if (s.age > 20) {
      this.stop("Microphone session ended.");
      return false;
    }
    if (!s.wave) return false;
    s.sinceSample += dt;
    if (s.sinceSample < 0.045) return false;
    s.analyser.getFloatTimeDomainData(s.wave);
    s.analyser.getFloatFrequencyData(s.bins);
    const result = s.detector.sample(
      s.wave,
      s.bins,
      s.ctx.sampleRate,
      Math.min(s.sinceSample, 0.12),
    );
    s.sinceSample = 0;
    this.level = result.level;
    if (result.ready && s.phase === "calibrating") {
      s.phase = "listening";
      this.notify("Blow gently toward the microphone");
    }
    return result.blow;
  }
  stop(message = "") {
    const s = this.session;
    if (!s) return;
    this.session = null;
    this.level = 0;
    for (const track of s.stream?.getTracks() || []) {
      track.onended = null;
      track.stop();
    }
    s.source?.disconnect();
    s.analyser?.disconnect();
    s.ctx?.close().catch(() => {});
    this.notify(message);
  }
}
