// Web Audio engine: synthesized sounds plus a look-ahead scheduler.
// Nothing here runs until start() is called from a tap (browsers require that).
import { ROWS, STEPS, CHORDS, MOODS, MIN_BPM, melodyNote } from "./pattern.js";

const LOOKAHEAD_MS = 25; // how often the scheduler wakes up
const AHEAD_S = 0.1; // how far ahead it books notes
const HOLD_S = 0.4; // if the scheduler goes quiet this long, the loop fades itself out
const WAKE_MS = 2000; // give up waiting for a phone that won't wake its audio

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function createEngine({ getState, onStep }) {
  let ctx, master, noise, timer;
  // Where new sounds go: the current loop's own bus while playing, `master` for previews.
  // Stop fades and unplugs the loop bus, which silences notes already booked ahead
  // (like the chord that lasts a whole bar), so Stop is instant and Play never overlaps.
  let out, bus;
  let lastChord; // the chord pad that is sounding, faded out when the next one starts
  let nextTime = 0;
  let step = 0;
  let bar = 0;
  const log = []; // last scheduled notes, for checking in the console

  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.connect(comp).connect(ctx.destination);
    // One second of white noise, reused by the snare and hat.
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  // A gain that falls from `peak` to silence over `decay` seconds.
  function env(t, peak, decay, attack = 0.002) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(out);
    return g;
  }

  function kick(t) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    o.connect(env(t, 1, 0.35));
    o.start(t);
    o.stop(t + 0.4);
  }

  function noiseHit(t, type, freq, peak, decay) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    src.connect(f).connect(env(t, peak, decay));
    src.start(t);
    src.stop(t + decay + 0.05);
  }

  function snare(t) {
    noiseHit(t, "highpass", 1200, 0.5, 0.16);
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = 190;
    o.connect(env(t, 0.35, 0.08));
    o.start(t);
    o.stop(t + 0.12);
  }

  const hat = (t) => noiseHit(t, "highpass", 7000, 0.18, 0.05);

  function pluck(t, midi) {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = hz(midi);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 2400;
    o.connect(f).connect(env(t, 0.32, 0.45, 0.005));
    o.start(t);
    o.stop(t + 0.5);
  }

  // Soft pad that holds until the next chord starts (so a tempo change mid-bar
  // never leaves two chords or a gap), plus a round bass note on beat 1.
  function chord(t, barLen, c) {
    if (lastChord) {
      const prev = lastChord.gain;
      prev.cancelScheduledValues(t - 0.15);
      prev.setValueAtTime(0.06, t - 0.15);
      prev.exponentialRampToValueAtTime(0.0001, t + 0.02);
    }
    const longest = (60 / MIN_BPM) * 4 + 0.3; // oscillators stop by themselves after the slowest bar
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.25);
    g.gain.setValueAtTime(0.06, t + longest - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + longest);
    f.connect(g).connect(out);
    lastChord = g;
    for (const n of c.notes) {
      for (const detune of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = hz(n);
        o.detune.value = detune;
        o.connect(f);
        o.start(t);
        o.stop(t + longest + 0.05);
      }
    }
    const b = ctx.createOscillator();
    b.frequency.value = hz(c.root);
    b.connect(env(t, 0.45, barLen * 0.5, 0.01));
    b.start(t);
    b.stop(t + barLen * 0.5 + 0.05);
  }

  function scheduleStep(s, t) {
    out = bus;
    const { grid, bpm, mood } = getState();
    master.gain.setValueAtTime((MOODS[mood] ?? MOODS.focus).volume, t);
    const stepLen = 60 / bpm / 4;
    const played = [];
    if (s === 0) {
      const c = CHORDS[bar % CHORDS.length];
      chord(t, stepLen * STEPS, c);
      played.push(c.name);
    }
    ROWS.forEach((row, r) => {
      if (!grid[r][s]) return;
      if (row.kind === "kick") kick(t);
      else if (row.kind === "snare") snare(t);
      else if (row.kind === "hat") hat(t);
      else pluck(t, melodyNote(r, mood));
      played.push(row.id);
    });
    log.push({ bar, step: s, time: +t.toFixed(3), played });
    if (log.length > 64) log.shift();
    onStep?.(s, t, CHORDS[bar % CHORDS.length].name);
  }

  // iPhone freezes this scheduler when you switch apps but keeps the audio running, which
  // left the last chord droning. So every tick books a fade-out a moment ahead, and the next
  // tick cancels it. If the ticks stop, the fade happens; when they return, so does the sound.
  function keepAlive() {
    const now = ctx.currentTime;
    const g = bus.gain;
    const level = g.value;
    g.cancelScheduledValues(now);
    g.setValueAtTime(level, now);
    g.linearRampToValueAtTime(1, now + 0.02);
    g.setValueAtTime(1, now + HOLD_S);
    g.linearRampToValueAtTime(0, now + HOLD_S + 0.2);
  }

  function tick() {
    keepAlive();
    // If the page stalled (phone busy or in the background), skip the steps whose time
    // has passed instead of playing them all at once.
    while (nextTime < ctx.currentTime - 0.02) advance();
    while (nextTime < ctx.currentTime + AHEAD_S) {
      scheduleStep(step, nextTime);
      advance();
    }
  }

  function advance() {
    nextTime += 60 / getState().bpm / 4;
    step = (step + 1) % STEPS;
    if (step === 0) bar++;
  }

  return {
    get ctx() {
      return ctx;
    },
    log,
    get playing() {
      return Boolean(timer);
    },
    /** Wake the audio; true if it is running. The first call must come from a tap. */
    async unlock() {
      if (!ctx) setup();
      if (ctx.state !== "running") {
        // After a call or app switch, resume() can fail or never answer, so don't wait forever.
        await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, WAKE_MS))]);
      }
      return ctx.state === "running";
    },
    async start() {
      if (!(await this.unlock()) || timer) return;
      bus = ctx.createGain();
      bus.connect(master);
      lastChord = null;
      step = 0;
      bar = 0;
      nextTime = ctx.currentTime + 0.06;
      tick();
      timer = setInterval(tick, LOOKAHEAD_MS);
    },
    stop() {
      clearInterval(timer);
      timer = null;
      if (!bus) return;
      const old = bus;
      bus = null;
      const now = ctx.currentTime;
      old.gain.cancelScheduledValues(now);
      old.gain.setValueAtTime(old.gain.value, now);
      old.gain.linearRampToValueAtTime(0, now + 0.03); // a 30 ms fade, so it doesn't click
      setTimeout(() => old.disconnect(), 100);
    },
    /** Short preview when a pad is switched on while stopped. */
    preview(rowIndex) {
      if (!ctx || ctx.state !== "running") return;
      out = master;
      const t = ctx.currentTime + 0.01;
      const kind = ROWS[rowIndex].kind;
      if (kind === "kick") kick(t);
      else if (kind === "snare") snare(t);
      else if (kind === "hat") hat(t);
      else pluck(t, melodyNote(rowIndex, getState().mood));
    },
  };
}
