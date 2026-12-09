// The state clock advances only while the installation is visible.
export const STATES = Object.freeze({
  DARK: {
    index: 1,
    name: "Darkness",
    action: "ignite",
    announcement: "Darkness. The candle is unlit.",
  },
  IGNITING: {
    index: 2,
    name: "Ignition",
    action: "Igniting",
    announcement: "A spark catches the wick.",
  },
  BURNING: {
    index: 3,
    name: "Living flame",
    action: "Extinguish",
    announcement:
      "The candle is burning. Scroll to explore, or extinguish the flame.",
  },
  EXTINGUISHING: {
    index: 5,
    name: "Extinguishing",
    action: "Extinguishing",
    announcement: "The flame fades. Smoke rises from the wick.",
  },
  EXTINGUISHED: {
    index: 5,
    name: "Afterglow",
    action: "Reignite",
    announcement: "Light is temporary. Its impact is not. Reignite when ready.",
  },
});

export const clamp = (n) => Math.min(1, Math.max(0, n));
export function smooth(a, b, value) {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export class Experience {
  state = "DARK";
  elapsed = 0;
  constructor(onChange) {
    this.onChange = onChange;
  }
  enter(state) {
    this.state = state;
    this.elapsed = 0;
    this.onChange(state);
  }
  interact() {
    if (this.state === "DARK" || this.state === "EXTINGUISHED")
      this.enter("IGNITING");
    else if (this.state === "BURNING") this.enter("EXTINGUISHING");
  }
  update(seconds, reduced) {
    this.elapsed += seconds;
    if (this.state === "IGNITING" && this.elapsed >= (reduced ? 0.18 : 1.95))
      this.enter("BURNING");
    else if (
      this.state === "EXTINGUISHING" &&
      this.elapsed >= (reduced ? 0.2 : 3.95)
    )
      this.enter("EXTINGUISHED");
  }
  sample(reduced) {
    const t = this.elapsed;
    switch (this.state) {
      case "IGNITING":
        return {
          flame: reduced
            ? 0.65
            : smooth(0.21, 0.59, t) * (0.34 + 0.66 * smooth(0.5, 1.64, t)),
          light: reduced ? 0.7 : smooth(0.22, 1.88, t),
          coal: smooth(0, 0.19, t),
          sparks: reduced ? -1 : t,
          smoke: -1,
          gust: 0,
        };
      case "BURNING":
        return { flame: 1, light: 1, coal: 1, sparks: -1, smoke: -1, gust: 0 };
      case "EXTINGUISHING":
        return {
          flame: reduced ? 0 : 1 - smooth(0.09, 0.63, t),
          light: 1 - smooth(0.11, reduced ? 0.19 : 2.2, t),
          coal: 1 - smooth(0.55, 3.15, t),
          sparks: -1,
          smoke: reduced ? -1 : t - 0.43,
          gust: reduced ? 0 : Math.sin(clamp(t / 0.55) * Math.PI) * 0.95,
        };
      default:
        return { flame: 0, light: 0, coal: 0, sparks: -1, smoke: -1, gust: 0 };
    }
  }
}
