import { ROWS, STEPS, MOODS, encode, decode, surprise, starterLoop, emptyGrid, clampBpm } from "./pattern.js";
import { createEngine } from "./audio.js";

const $ = (sel) => document.querySelector(sel);
const gridEl = $("#grid");
const playBtn = $("#play");
const tempoEl = $("#tempo");

// ---- State: start from the link if there is one ----
const fromLink = decode(location.hash);
const state = fromLink ?? { grid: starterLoop(), bpm: MOODS.focus.bpm, mood: "focus" };

const engine = createEngine({ getState: () => state, onStep: queueStep });
window.ketuk = { state, engine }; // handy for checking in the console

// ---- Build the pads ----
const cells = ROWS.map(() => []);
ROWS.forEach((row, r) => {
  const label = document.createElement("span");
  label.className = `label ${row.kind}`;
  label.style.setProperty("--r", r);
  label.textContent = row.label;
  gridEl.append(label);
  for (let s = 0; s < STEPS; s++) {
    const pad = document.createElement("button");
    pad.type = "button";
    pad.className = `pad ${row.kind}${s % 4 === 0 ? " beat" : ""}`;
    pad.style.setProperty("--r", r);
    pad.style.setProperty("--s", s);
    pad.setAttribute("aria-label", `${row.label}, step ${s + 1}`);
    pad.addEventListener("click", () => togglePad(r, s));
    cells[r][s] = pad;
    gridEl.append(pad);
  }
});

function togglePad(r, s) {
  state.grid[r][s] = !state.grid[r][s];
  render();
  // Hearing a pad as you switch it on makes the toy feel alive.
  if (state.grid[r][s]) engine.unlock().then(() => !engine.playing && engine.preview(r));
}

// ---- Render ----
function render() {
  ROWS.forEach((_, r) =>
    cells[r].forEach((pad, s) => {
      pad.classList.toggle("on", state.grid[r][s]);
      pad.setAttribute("aria-pressed", state.grid[r][s]);
    }),
  );
  document.querySelectorAll("[data-mood]").forEach((b) => {
    const on = b.dataset.mood === state.mood;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", on);
  });
  tempoEl.value = state.bpm;
  $("#lcd-bpm").textContent = state.bpm;
  $("#lcd-mood").textContent = MOODS[state.mood].label.toUpperCase();
  history.replaceState(null, "", "#" + encode(state));
}

// ---- Playhead: notes are booked slightly ahead, so show each step when it sounds ----
const pending = [];
let current = -1;
function queueStep(step, time, chord) {
  pending.push({ step, time, chord });
}
function frame() {
  const ctx = engine.ctx;
  while (ctx && pending.length && pending[0].time <= ctx.currentTime) {
    const { step, chord } = pending.shift();
    showStep(step);
    $("#lcd-chord").textContent = chord;
  }
  requestAnimationFrame(frame);
}
function showStep(step) {
  if (current >= 0) ROWS.forEach((_, r) => cells[r][current].classList.remove("now"));
  current = step;
  if (step >= 0) ROWS.forEach((_, r) => cells[r][step].classList.add("now"));
}
requestAnimationFrame(frame);

// ---- Controls ----
// iPhone: let Web Audio play even when the ring/silent switch is on (Safari 17+).
if (navigator.audioSession) navigator.audioSession.type = "playback";

let starting = false; // the first Play waits a moment for audio to wake up; ignore taps until then
playBtn.addEventListener("click", async () => {
  if (starting) return;
  if (engine.playing) return stopLoop();
  starting = true;
  try {
    await engine.start();
  } finally {
    starting = false;
  }
  renderPlay();
});

function stopLoop() {
  engine.stop();
  pending.length = 0;
  showStep(-1);
  $("#lcd-chord").textContent = "C"; // the next Play starts from the first chord
  renderPlay();
}

function renderPlay() {
  playBtn.classList.toggle("on", engine.playing);
  playBtn.setAttribute("aria-pressed", engine.playing);
  playBtn.querySelector(".txt").textContent = engine.playing ? "Stop" : "Play";
}

// Back from another app: wake the sound. If the phone refuses, show Play so one tap restarts it.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !engine.playing) return;
  const awake = await engine.unlock();
  if (!awake && !document.hidden && engine.playing) stopLoop();
});

document.querySelectorAll("[data-mood]").forEach((b) =>
  b.addEventListener("click", () => {
    state.mood = b.dataset.mood;
    state.bpm = MOODS[state.mood].bpm; // each mood brings its own tempo
    render();
  }),
);

tempoEl.addEventListener("input", () => {
  state.bpm = clampBpm(tempoEl.value);
  render();
});

$("#surprise").addEventListener("click", () => {
  state.grid = surprise(state.mood);
  render();
});

$("#clear").addEventListener("click", () => {
  state.grid = emptyGrid();
  render();
});

$("#share").addEventListener("click", async () => {
  const url = location.href;
  // 1. The phone's share sheet (needs https and a real browser).
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: "My Ketuk loop", url });
      return;
    } catch (err) {
      if (err?.name === "AbortError") return; // they closed the sheet: fine
    }
  }
  // 2. Copy the link; 3. if even that is blocked, show it to copy by hand.
  if (await copyText(url)) toast("Link copied. Anyone who opens it hears this loop.");
  else showLink(url);
});

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older way that still works on plain http and in apps' built-in browsers.
    const box = document.createElement("textarea");
    box.value = text;
    box.readOnly = true;
    box.style.cssText = "position:fixed;top:0;opacity:0";
    document.body.append(box);
    box.select();
    box.setSelectionRange(0, text.length);
    const ok = document.execCommand?.("copy") ?? false;
    box.remove();
    return ok;
  }
}

function showLink(url) {
  const box = $("#linkbox");
  box.querySelector("input").value = url;
  box.hidden = false;
  box.querySelector("input").select();
}
$("#linkbox button").addEventListener("click", () => ($("#linkbox").hidden = true));

// Someone pastes a different loop link into this tab.
addEventListener("hashchange", () => {
  const next = decode(location.hash);
  if (next) Object.assign(state, next);
  render(); // a broken link is replaced by the loop that is actually playing, so Share copies a good one
});

let toastTimer;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

render();
