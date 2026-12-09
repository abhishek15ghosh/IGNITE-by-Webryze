import { Experience, STATES, clamp, smooth } from "./experience.js";
import { Flame, combustion } from "./flame.js";
import { Airflow } from "./airflow.js";
import { cameraPose } from "./camera.js";
import { Soundscape } from "./sound.js";

const el = (id) => document.getElementById(id);
const body = document.body;
const stage = document.querySelector(".stage");
const camera = el("camera");
const room = document.querySelector(".atmosphere");
const action = el("action");
const candle = el("candle");
const soundButton = el("sound");
const explore = el("explore");
const announcement = el("announcement");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const portrait = matchMedia(
  "(max-width:740px) and (orientation:portrait), (max-width:1000px) and (max-aspect-ratio:3/4)",
);
const coarse = matchMedia("(pointer: coarse)");
const events = new AbortController();
const { signal } = events;
const flame = new Flame(el("fire"));
const sound = new Soundscape();
const machine = new Experience(changeState);
const bars = [...document.querySelectorAll(".state-bars i")];
const verses = [
  ["From nothing,", "a spark."],
  ["From a spark,", "a flame."],
  ["From a flame,", "possibility."],
  ["Light is temporary.", "Its impact is not."],
];
const stops = [0.2, 0.55, 1];
let verse = -1,
  progress = 0,
  cameraProgress = 0,
  exitProgress = 0;
const airField = new Airflow();
const alternate = el("alternate");
let match = null,
  matchTicket = 0,
  loadingMatch = false;
let breath = null,
  breathModule = null,
  micMessage = "";
let micNoteTimer;
const canUseMic = Boolean(
  window.isSecureContext &&
  navigator.mediaDevices?.getUserMedia &&
  sound.supported,
);
function micStatus(message) {
  clearTimeout(micNoteTimer);
  micMessage = message;
  updateAlternate();
  if (machine.state === "BURNING") {
    el("state-name").textContent =
      message || (verse < 0 ? "Living flame" : "In the light");
    if (message) announcement.textContent = message;
    if (message && !breath?.session)
      micNoteTimer = setTimeout(() => micStatus(""), 3500);
  }
  wake();
}
function prepareBreath() {
  if (!canUseMic || breathModule) return;
  breathModule = import("./breath.js")
    .then(({ BreathInput }) => {
      if (!disposed) {
        breath = new BreathInput(micStatus);
        updateAlternate();
      }
    })
    .catch(() => {
      breathModule = null;
    });
}
let wind = 0,
  panY = 0,
  pointerY = 0,
  exitWeakness = 0,
  exitWind = 0,
  exitVertical = 0;
let plateWidth = 0,
  plateHeight = 0;
function locateWick() {
  const box = camera.getBoundingClientRect();
  return {
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    x: box.left + box.width * 0.488,
    y: box.top + box.height * 0.256,
    radius: Math.max(46, Math.min(105, box.width * 0.11)),
  };
}
function finishMatch() {
  matchTicket++;
  loadingMatch = false;
  if (match) {
    sound.setMatch(false);
    const focused = document.activeElement === match.node;
    match.dispose();
    match = null;
    if (focused) action.focus({ preventScroll: true });
  }
  updateAlternate();
  if (machine.state === "DARK" || machine.state === "EXTINGUISHED")
    indicator(STATES[machine.state].index, STATES[machine.state].name);
}
function updateAlternate() {
  const idle = machine.state === "DARK" || machine.state === "EXTINGUISHED";
  if (machine.state === "BURNING") {
    alternate.hidden = !breath;
    alternate.textContent = breath?.session
      ? "Stop microphone"
      : "Use microphone";
    return;
  }
  alternate.hidden = !idle || !flame.ctx || match?.mode === "leaving";
  alternate.textContent =
    match || loadingMatch ? "Put down match" : "Use a match";
}
function putDownMatch() {
  if (match?.mode === "held") {
    match.leave();
    action.focus({ preventScroll: true });
    updateAlternate();
  } else if (!match) finishMatch();
  announcement.textContent = "Match put down.";
  wake();
}
async function useAlternate() {
  if (machine.state === "BURNING" && breath) {
    if (breath.session) breath.stop("Microphone off.");
    else breath.start();
    return;
  }
  if (match || loadingMatch) {
    putDownMatch();
    return;
  }
  if (!["DARK", "EXTINGUISHED"].includes(machine.state)) return;
  loadingMatch = true;
  const ticket = ++matchTicket;
  updateAlternate();
  try {
    const { Match, loadWood } = await import("./match.js");
    if (ticket !== matchTicket) return;
    const wood = await loadWood();
    if (ticket !== matchTicket || document.hidden) return;
    loadingMatch = false;
    match = new Match(
      stage,
      camera,
      wood,
      locateWick,
      () => machine.interact(),
      finishMatch,
    );
    sound.setMatch(true);
    indicator(2, "Guide the match to the wick");
    announcement.textContent =
      "Match struck. Guide it to the wick, or use the arrow keys. Escape puts it down.";
    updateAlternate();
    wake();
  } catch {
    if (ticket === matchTicket) {
      finishMatch();
      announcement.textContent = "Use the ignite control to light the candle.";
    }
  }
}
let frameId = 0,
  previous = 0,
  time = 0,
  scrollRange = 0,
  disposed = false;
let quietTimer;
let hintOff = 0,
  hintShown = false;
let frozen = false;
const masks = [...document.querySelectorAll(".line > *")];
const textAnimations = new Map();

function setVerse(index) {
  if (index === verse) return;
  verse = index;
  body.classList.toggle("has-verse", index >= 0);
  el("narrative").setAttribute("aria-hidden", String(index < 0));
  for (const animation of textAnimations.values()) animation.cancel();
  textAnimations.clear();
  if (index < 0) return;
  masks.forEach((line, i) => {
    line.textContent = verses[index][i];
    if (!reduced.matches && line.animate) {
      const reveal = line.animate(
        [
          { transform: "translateY(110%)", opacity: 0.3 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        {
          duration: 620,
          delay: i * 65,
          easing: "cubic-bezier(.16,.75,.25,1)",
          fill: "backwards",
        },
      );
      textAnimations.set(line, reveal);
    }
  });
  if (index < 3) announcement.textContent = verses[index].join(" ");
}
function indicator(index, name) {
  el("state-name").textContent =
    machine.state === "BURNING" && micMessage
      ? micMessage
      : machine.state === "BURNING" && verse < 0 && time < hintOff
        ? "Move near the flame."
        : name;
  bars.forEach((bar, i) => bar.classList.toggle("active", i < index));
}
function scrollStory() {
  progress = scrollRange ? clamp(window.scrollY / scrollRange) : 0;
  if (machine.state !== "BURNING") return;
  const next =
    progress < 0.075 ? -1 : progress < 0.4 ? 0 : progress < 0.75 ? 1 : 2;
  setVerse(next);
  indicator(next < 0 ? 3 : 4, next < 0 ? "Living flame" : "In the light");
  el("explore-label").textContent =
    next === 2 ? "Return to start" : "Scroll to explore";
  wake();
}
function updateAction() {
  const { state } = machine;
  const label =
    state === "DARK"
      ? coarse.matches
        ? "Tap to ignite"
        : "Click to ignite"
      : STATES[state].action;
  el("action-label").textContent = label;
  candle.setAttribute(
    "aria-label",
    state === "DARK"
      ? "Ignite the candle"
      : label +
          (state === "EXTINGUISHED" || state === "BURNING"
            ? " the candle"
            : ""),
  );
  const busy = state === "IGNITING" || state === "EXTINGUISHING";
  for (const button of [action, candle])
    button.setAttribute("aria-disabled", String(busy));
}
function measure() {
  airField.release();
  match?.reframe();
  plateWidth = camera.clientWidth;
  plateHeight = camera.clientHeight;
  flame.resize(el("fire").clientWidth);
  scrollRange = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
  scrollStory();
  wake();
}
function changeState(state) {
  if (state === "EXTINGUISHING") {
    exitVertical = airField.lift;
    exitWeakness = Math.max(airField.strain, breath?.level || 0);
    exitWind =
      Math.abs(airField.impulse) > Math.abs(wind) ? airField.impulse : wind;
    if (document.activeElement === alternate)
      action.focus({ preventScroll: true });
  }
  body.dataset.state = state;
  if (state !== "BURNING") {
    breath?.stop();
    clearTimeout(micNoteTimer);
    micMessage = "";
  }
  if (state === "BURNING") {
    if (!hintShown) {
      hintShown = true;
      hintOff = time + 4.5;
    }
    prepareBreath();
  }
  if (state === "IGNITING") {
    matchTicket++;
    loadingMatch = false;
    match?.leave();
    airField.reset();
  }
  if (state === "EXTINGUISHED") airField.reset();
  updateAlternate();
  const { index, name, announcement: message } = STATES[state];
  indicator(index, name);
  announcement.textContent = message;
  updateAction();
  sound.setState(state);
  if (state === "BURNING") {
    body.classList.add("scrollable");
    explore.hidden = false;
    measure();
  } else {
    if (document.activeElement === explore)
      action.focus({ preventScroll: true });
    explore.hidden = true;
    if (state === "EXTINGUISHING") {
      exitProgress = cameraProgress;
      pointerY = 0;
    } else {
      body.classList.remove("scrollable");
      if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
      progress = cameraProgress = 0;
      setVerse(state === "EXTINGUISHED" ? 3 : -1);
    }
  }
  wake();
}
function wake() {
  clearTimeout(quietTimer);
  if (!frameId && !document.hidden && !frozen && !disposed)
    frameId = requestAnimationFrame(render);
}
function render(now) {
  frameId = 0;
  const dt = previous ? Math.max(0, (now - previous) / 1000) : 0;
  previous = now;
  time += dt;
  machine.update(dt, reduced.matches);
  const breathBlow = breath?.step(Math.min(dt, 0.1)) || false;
  const windBlow = airField.step(Math.min(dt, 0.1));
  if ((windBlow || breathBlow) && machine.state === "BURNING")
    machine.interact();
  const { state } = machine;
  if (
    hintOff > 0 &&
    (time >= hintOff || Math.abs(airField.velocity) > 0.35 || verse >= 0)
  ) {
    hintOff = 0;
    if (state === "BURNING")
      indicator(verse < 0 ? 3 : 4, verse < 0 ? "Living flame" : "In the light");
  }
  const factor = reduced.matches ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 7);
  const response = reduced.matches ? 0.48 : 1;
  wind = (airField.velocity + (breath?.level || 0) * 0.94) * response;
  let vertical = airField.lift * response;
  let tipWind = wind + response * (airField.tipWind - airField.velocity);
  panY += (pointerY - panY) * factor;
  if (state === "EXTINGUISHING")
    cameraProgress = exitProgress * (1 - smooth(0, 1.65, machine.elapsed));
  else cameraProgress += (progress - cameraProgress) * factor;
  const p = reduced.matches ? 0 : cameraProgress;
  const frame = machine.sample(reduced.matches);
  const alive = state === "BURNING" || state === "IGNITING";
  const moving = !reduced.matches && alive;
  const x = moving ? wind * 0.7 : 0,
    y = moving ? panY * 1.7 : 0;
  const pose = cameraPose(p, portrait.matches);
  camera.style.transform = `translate3d(${(x + pose.x * plateWidth).toFixed(2)}px,${(y + pose.y * plateHeight).toFixed(2)}px,0) scale(${pose.scale.toFixed(4)})`;
  stage.style.setProperty("--story-shade", smooth(0, 0.4, p).toFixed(3));
  let weakness = Math.max(airField.strain, breath?.level || 0);
  if (state === "EXTINGUISHING") {
    const residual = 1 - smooth(0.08, 1.6, machine.elapsed);
    weakness = Math.max(weakness, exitWeakness * residual);
    wind += reduced.matches
      ? 0
      : (exitWind - wind) * (1 - smooth(0.5, 3.8, machine.elapsed));
    vertical +=
      (exitVertical - vertical) * (1 - smooth(0.5, 3.8, machine.elapsed));
    tipWind = wind;
    frame.gust *= exitWind < 0 ? -1 : 1;
  }
  const flow = combustion(
    frame,
    time,
    wind,
    reduced.matches,
    weakness,
    true,
    vertical,
    tipWind,
  );
  flame.draw(frame, flow, wind, vertical);
  sound.modulate(Math.min(dt, 0.1), flow.intensity, Math.hypot(wind, vertical));
  camera.style.setProperty("--downwind", vertical.toFixed(2));
  room.style.setProperty("--wind", flow.drift.toFixed(2));
  room.style.setProperty("--room-light", flow.intensity.toFixed(3));
  camera.style.setProperty("--light", flow.intensity.toFixed(3));
  camera.style.setProperty("--heat", flow.heat.toFixed(2));
  camera.style.setProperty("--wind", flow.drift.toFixed(2));
  match?.update(Math.min(dt, 0.1), time, reduced.matches);
  if (moving) flame.observeCost(dt);
  if (
    match ||
    breath?.session ||
    state === "IGNITING" ||
    state === "EXTINGUISHING" ||
    (state === "BURNING" &&
      reduced.matches &&
      (airField.strain > 0.01 ||
        Math.abs(airField.velocity) +
          Math.abs(airField.lift) +
          Math.abs(airField.impulse) +
          Math.abs(airField.verticalImpulse) >
          0.012)) ||
    (!reduced.matches && state === "BURNING")
  )
    wake();
  else if (reduced.matches && state === "BURNING" && (hintOff > 0 || sound.enabled))
    quietTimer = setTimeout(wake, 1850);
  else previous = 0;
}
let touchStroke = null;
let swipeAt = -Infinity;
function air(event) {
  if (
    machine.state !== "BURNING" ||
    match ||
    !event.isPrimary ||
    event.target.closest?.("button:not(#candle)")
  )
    return;
  const source = flame.airSource();
  if (event.pointerType === "touch") {
    if (event.type === "pointerdown") {
      swipeAt = -Infinity;
      touchStroke = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: event.timeStamp,
        axis: null,
      };
      airField.release();
      return;
    }
    if (!touchStroke || touchStroke.id !== event.pointerId) return;
    if (!touchStroke.axis) {
      const dx = Math.abs(event.clientX - touchStroke.x),
        dy = Math.abs(event.clientY - touchStroke.y);
      if (Math.max(dx, dy) < 7) return;
      touchStroke.axis = dx >= dy * 0.98 ? "x" : "y";
      if (touchStroke.axis === "x")
        airField.move(touchStroke.x, touchStroke.y, touchStroke.time, source);
    }
    if (touchStroke.axis !== "x") return;
    swipeAt = performance.now();
  }
  const samples = event.getCoalescedEvents?.() || [];
  for (const e of samples)
    airField.move(e.clientX, e.clientY, e.timeStamp, source);
  const last = samples.at(-1);
  if (!last || last.clientX !== event.clientX || last.clientY !== event.clientY)
    airField.move(event.clientX, event.clientY, event.timeStamp, source);
  pointerY = airField.verticalImpulse;
  if (reduced.matches) wake();
}
function rest() {
  if (touchStroke?.axis === "x") swipeAt = performance.now();
  touchStroke = null;
  airField.release();
  pointerY = 0;
}
function visibility() {
  if (document.hidden || frozen) {
    clearTimeout(quietTimer);
    breath?.stop();
    finishMatch();
    airField.reset();
    cancelAnimationFrame(frameId);
    frameId = previous = 0;
  } else wake();
  sound.visibility(document.hidden || frozen);
}
async function toggleSound() {
  try {
    const toggling = sound.toggle();
    soundButton.setAttribute("aria-pressed", String(sound.enabled));
    el("sound-label").textContent = sound.enabled ? "Sound on" : "Sound off";
    await toggling;
    if (reduced.matches && machine.state === "BURNING") wake();
  } catch {
    announcement.textContent = "Sound is unavailable on this device.";
  } finally {
    soundButton.setAttribute("aria-pressed", String(sound.enabled));
    el("sound-label").textContent = sound.enabled ? "Sound on" : "Sound off";
  }
}
function unlockSound(e) {
  if (
    e.target.closest?.("#sound") ||
    (e.type === "keydown" && !["Enter", " "].includes(e.key))
  )
    return;
  sound.unlock();
}
stage.addEventListener("pointerdown", unlockSound, { signal, passive: true });
stage.addEventListener("keydown", unlockSound, { signal });
alternate.addEventListener("click", useAlternate, { signal });
window.addEventListener(
  "keydown",
  (e) => {
    if (e.key !== "Escape") return;
    if (match || loadingMatch) putDownMatch();
    else if (breath?.session) breath.stop("Microphone off.");
  },
  { signal },
);
for (const button of [candle, action])
  button.addEventListener(
    "click",
    (event) => {
      if (
        button === candle &&
        event.detail &&
        performance.now() - swipeAt < 450
      )
        return;
      if (button === candle && match?.mode === "held") {
        const wick = locateWick();
        match.aim(wick.x, wick.y + 8);
      } else machine.interact();
    },
    { signal },
  );
soundButton.hidden = !sound.supported;
soundButton.setAttribute("aria-pressed", String(sound.enabled));
el("sound-label").textContent = sound.enabled ? "Sound on" : "Sound off";
soundButton.addEventListener("click", toggleSound, { signal });
explore.addEventListener(
  "click",
  () => {
    const next = verse === 2 ? 0 : stops[verse + 1];
    window.scrollTo({
      top: scrollRange * next,
      behavior: reduced.matches ? "instant" : "smooth",
    });
  },
  { signal },
);
stage.addEventListener("pointermove", air, { passive: true, signal });
stage.addEventListener("pointerdown", air, { passive: true, signal });
stage.addEventListener("pointerleave", rest, { signal });
stage.addEventListener("pointercancel", rest, { signal });
stage.addEventListener(
  "pointerup",
  (e) => {
    if (e.pointerType !== "mouse") rest();
  },
  { signal },
);
window.addEventListener("scroll", scrollStory, { passive: true, signal });
window.addEventListener("resize", measure, { passive: true, signal });
document.addEventListener("visibilitychange", visibility, { signal });
document.addEventListener(
  "freeze",
  () => {
    frozen = true;
    visibility();
  },
  { signal },
);
document.addEventListener(
  "resume",
  () => {
    frozen = false;
    visibility();
  },
  { signal },
);
reduced.addEventListener(
  "change",
  () => {
    airField.reset();
    wind = panY = 0;
    rest();
    wake();
  },
  { signal },
);
coarse.addEventListener("change", updateAction, { signal });
const observer = new ResizeObserver(measure);
observer.observe(stage);
observer.observe(document.querySelector(".field"));
window.addEventListener(
  "pagehide",
  (event) => {
    frozen = true;
    clearTimeout(quietTimer);
    clearTimeout(micNoteTimer);
    cancelAnimationFrame(frameId);
    frameId = previous = 0;
    breath?.stop();
    finishMatch();
    airField.reset();
    sound.visibility(true);
    if (event.persisted) return;
    disposed = true;
    events.abort();
    observer.disconnect();
    sound.dispose();
    for (const animation of textAnimations.values()) animation.cancel();
  },
  { signal },
);
window.addEventListener(
  "pageshow",
  () => {
    frozen = false;
    visibility();
    measure();
  },
  { signal },
);
changeState("DARK");
measure();
