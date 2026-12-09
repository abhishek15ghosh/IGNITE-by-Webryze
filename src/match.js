import { clamp, smooth } from "./experience.js";
import { combustion, paintFire } from "./flame.js";

export async function loadWood() {
  const wood = new Image();
  wood.alt = "";
  wood.draggable = false;
  wood.className = "match-wood";
  wood.src = new URL("../public/assets/match.webp", import.meta.url).href;
  await wood.decode();
  return wood;
}

export class Match {
  constructor(stage, camera, wood, locate, onLight, onFinish) {
    this.stage = stage;
    this.camera = camera;
    this.locate = locate;
    this.onLight = onLight;
    this.onFinish = onFinish;
    this.events = new AbortController();
    const { signal } = this.events;
    const node = (this.node = document.createElement("button"));
    node.type = "button";
    node.className = "match-handle";
    node.tabIndex = -1;
    node.setAttribute(
      "aria-label",
      "Lit match. Move with the arrow keys, or drag to the wick. Escape to cancel.",
    );
    this.wood = wood;
    const canvas = document.createElement("canvas");
    canvas.className = "match-fire";
    canvas.width = canvas.height = 160;
    this.ctx = canvas.getContext("2d");
    node.append(wood, canvas);
    this.reflection = camera.querySelector(".plate-dark").cloneNode(false);
    this.reflection.className = "plate match-reflection";
    this.reflection.alt = "";
    this.reflection.setAttribute("aria-hidden", "true");
    camera.insertBefore(this.reflection, camera.querySelector(".fire-field"));
    stage.append(node);
    this.mode = "held";
    this.age = 0;
    this.contact = 0;
    this.exitAge = 0;
    this.drag = null;
    this.tilt = -43;
    const wick = (this.bounds = locate());
    this.x = this.tx = wick.x + Math.min(86, innerWidth * 0.16);
    this.y = this.ty = wick.y + Math.min(44, innerHeight * 0.06);
    node.addEventListener(
      "pointerdown",
      (e) => {
        if (e.button !== 0 || this.drag !== null) return;
        this.drag = e.pointerId;
        node.setPointerCapture(e.pointerId);
        this.offsetX = this.x - e.clientX;
        this.offsetY = this.y - e.clientY;
      },
      { signal },
    );
    stage.addEventListener(
      "pointermove",
      (e) => {
        if (this.mode !== "held") return;
        if (e.pointerType === "touch" && this.drag !== e.pointerId) return;
        if (e.target.closest?.(".copy,.masthead,.ledger") && this.drag === null)
          return;
        this.aim(
          e.clientX + (this.drag === e.pointerId ? this.offsetX : 0),
          e.clientY + (this.drag === e.pointerId ? this.offsetY : 4),
        );
      },
      { signal, passive: true },
    );
    node.addEventListener(
      "lostpointercapture",
      () => {
        this.drag = null;
      },
      { signal },
    );
    node.addEventListener(
      "keydown",
      (e) => {
        const direction = {
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
        }[e.key];
        if (!direction) return;
        e.preventDefault();
        const step = e.shiftKey ? 2 : 9;
        this.aim(this.tx + direction[0] * step, this.ty + direction[1] * step);
      },
      { signal },
    );
    node.focus({ preventScroll: true });
  }
  reframe() {
    this.bounds = this.locate();
    this.aim(this.tx, this.ty);
  }
  aim(x, y) {
    this.tx = Math.max(4, Math.min(innerWidth - 4, x));
    this.ty = Math.max(8, Math.min(innerHeight - 8, y));
  }
  leave() {
    if (this.mode === "held") {
      this.mode = "leaving";
      this.exitAge = 0;
    }
  }
  update(dt, time, reduced) {
    this.age += dt;
    const held = this.mode === "held";
    if (!held) this.exitAge += dt;
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 19);
    const dx = this.tx - this.x;
    this.x += dx * ease;
    this.y += (this.ty - this.y) * ease;
    this.tilt +=
      (-43 + Math.max(-14, Math.min(14, dx * 0.32)) - this.tilt) * ease;
    const wick = this.bounds;
    const fade = held
      ? 1
      : 1 - smooth(0.08, reduced ? 0.18 : 0.62, this.exitAge);
    const strike = reduced ? 1 : smooth(0.035, 0.22, this.age);
    const power = strike * (held ? 1 : 1 - smooth(0, 0.43, this.exitAge));
    const reach = Math.max(13, Math.min(23, wick.width * 0.022));
    const distance = Math.hypot(this.x - wick.x, this.y - 9 - wick.y);
    this.contact =
      held && power > 0.9 && distance < reach ? this.contact + dt : 0;
    if (this.contact >= 0.36) {
      this.leave();
      this.onLight();
    }
    if (this.age > 42) this.leave();
    const nudge = reduced ? 0 : (1 - smooth(0, 0.16, this.age)) * 7;
    this.node.style.transform = `translate3d(${this.x - 24 + nudge}px,${this.y - 18 + this.exitAge * 7}px,0)`;
    this.node.style.opacity = fade;
    this.wood.style.transform = `rotate(${this.tilt}deg)`;
    const ctx = this.ctx;
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, 160, 160);
      ctx.translate(80, 117);
      ctx.scale(0.93, 0.93);
      paintFire(
        ctx,
        combustion(
          { flame: 0.83 * power, light: power, gust: 0 },
          time,
          reduced ? 0 : -Math.min(1, Math.max(-1, dx * 0.04)),
          reduced,
        ),
      );
      if (this.age < 0.36 && !reduced) {
        ctx.fillStyle = "#ffd18d";
        ctx.globalAlpha = (1 - this.age / 0.36) * 0.75;
        for (let i = 0; i < 5; i++) {
          const a = i * 1.94;
          ctx.fillRect(
            Math.cos(a) * this.age * 62,
            -this.age * (36 + 7 * i),
            1.3,
            1.6,
          );
        }
        ctx.globalAlpha = 1;
      }
    }
    this.reflection.style.setProperty(
      "--mx",
      (100 * (this.x - wick.left)) / wick.width + "%",
    );
    this.reflection.style.setProperty(
      "--my",
      (100 * (this.y - wick.top)) / wick.height + "%",
    );
    this.reflection.style.opacity = (power * 0.86).toFixed(3);
    if (!held && fade <= 0.001) this.onFinish();
  }
  dispose() {
    this.events.abort();
    this.node.remove();
    this.reflection.remove();
  }
}
