// Pure loop logic: no browser APIs, so it runs in Node tests too.

export const STEPS = 16; // one bar of sixteenth notes
export const ROWS = [
  // top to bottom on desktop; `note` is semitones above C for melody rows
  { id: "a", label: "A", kind: "melody", note: 9 },
  { id: "g", label: "G", kind: "melody", note: 7 },
  { id: "e", label: "E", kind: "melody", note: 4 },
  { id: "d", label: "D", kind: "melody", note: 2 },
  { id: "c", label: "C", kind: "melody", note: 0 },
  { id: "hat", label: "Hat", kind: "hat" },
  { id: "snare", label: "Snare", kind: "snare" },
  { id: "kick", label: "Kick", kind: "kick" },
];
export const ROW = Object.fromEntries(ROWS.map((r, i) => [r.id, i]));

// The thesis presets, shrunk to three moods.
export const MOODS = {
  calm: { label: "Calm", bpm: 70, volume: 0.65, octave: -1 },
  focus: { label: "Focus", bpm: 110, volume: 0.8, octave: 0 },
  energetic: { label: "Energetic", bpm: 135, volume: 1, octave: 1 },
};
export const MIN_BPM = 60;
export const MAX_BPM = 140;

// Background chords, one per bar: the thesis default C–G–Am–F.
export const CHORDS = [
  { name: "C", notes: [60, 64, 67], root: 36 },
  { name: "G", notes: [59, 62, 67], root: 43 },
  { name: "Am", notes: [57, 60, 64], root: 45 },
  { name: "F", notes: [57, 60, 65], root: 41 },
];

export const emptyGrid = () => ROWS.map(() => Array(STEPS).fill(false));

export const clampBpm = (bpm) =>
  Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(Number(bpm) || MOODS.focus.bpm)));

/** MIDI note for a melody row in a mood (C4 = 60 at Focus). */
export function melodyNote(rowIndex, mood) {
  const row = ROWS[rowIndex];
  if (!row || row.kind !== "melody") return null;
  return 60 + row.note + 12 * (MOODS[mood] ?? MOODS.focus).octave;
}

// ---- Share link: "v1-f110-<22 base64url chars>" ----
const MOOD_CODE = { calm: "c", focus: "f", energetic: "e" };
const CODE_MOOD = { c: "calm", f: "focus", e: "energetic" };
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function encode({ grid, bpm, mood }) {
  // 8 rows x 16 steps = 128 bits; pack 6 bits per character.
  const bits = grid.flat().map((on) => (on ? 1 : 0));
  while (bits.length % 6) bits.push(0);
  let out = "";
  for (let i = 0; i < bits.length; i += 6) {
    out += B64[parseInt(bits.slice(i, i + 6).join(""), 2)];
  }
  return `v1-${MOOD_CODE[mood] ?? "f"}${clampBpm(bpm)}-${out}`;
}

/** Returns {grid, bpm, mood} or null for anything that isn't a valid v1 link. */
export function decode(text) {
  const m = /^#?v1-([cfe])(\d{2,3})-([A-Za-z0-9_-]{22})$/.exec(String(text ?? "").trim());
  if (!m) return null;
  const bits = [...m[3]].flatMap((ch) =>
    B64.indexOf(ch).toString(2).padStart(6, "0").split("").map(Number),
  );
  const grid = ROWS.map((_, r) => bits.slice(r * STEPS, (r + 1) * STEPS).map(Boolean));
  return { grid, bpm: clampBpm(m[2]), mood: CODE_MOOD[m[1]] };
}

// ---- "Surprise me": rule-based, like the thesis generator ----
export function surprise(mood = "focus", rand = Math.random) {
  const g = emptyGrid();
  const chance = (p) => rand() < p;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const k = g[ROW.kick], s = g[ROW.snare], h = g[ROW.hat];

  // Kick always lands on beat 1 and beat 3.
  k[0] = k[8] = true;
  if (mood === "calm") {
    s[12] = true; // one soft backbeat
  } else {
    s[4] = s[12] = true; // backbeat on 2 and 4
    if (chance(0.5)) k[10] = true;
    if (mood === "energetic") {
      k[6] = true;
      if (chance(0.5)) k[14] = true;
      if (chance(0.5)) s[15] = true;
    }
  }

  // Hi-hat density grows with the mood.
  if (mood === "focus") for (let i = 0; i < STEPS; i += 2) h[i] = true;
  if (mood === "energetic") for (let i = 0; i < STEPS; i++) h[i] = i % 2 === 0 || chance(0.6);

  // Melody: a few notes, chord tones (C, E, G) on strong steps.
  const count = { calm: 3, focus: 5, energetic: 7 }[mood] ?? 5;
  const slots = mood === "energetic" ? [...Array(STEPS).keys()] : [0, 2, 4, 6, 8, 10, 12, 14];
  const strongTones = [ROW.c, ROW.e, ROW.g];
  const allTones = [ROW.c, ROW.d, ROW.e, ROW.g, ROW.a];
  const used = new Set();
  while (used.size < count) used.add(pick(slots));
  for (const step of used) g[step % 4 === 0 ? pick(strongTones) : pick(allTones)][step] = true;
  return g;
}

/** A friendly first loop so the very first Play sounds good. */
export function starterLoop() {
  const g = emptyGrid();
  [0, 8, 10].forEach((i) => (g[ROW.kick][i] = true));
  [4, 12].forEach((i) => (g[ROW.snare][i] = true));
  [0, 2, 4, 6, 8, 10, 12, 14].forEach((i) => (g[ROW.hat][i] = true));
  g[ROW.e][0] = g[ROW.g][3] = g[ROW.a][6] = g[ROW.g][10] = g[ROW.e][12] = true;
  return g;
}
