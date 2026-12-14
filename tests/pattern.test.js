import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ROW, ROWS, STEPS, emptyGrid, encode, decode, surprise, starterLoop, melodyNote, clampBpm,
} from "../src/pattern.js";

// Small seeded random so surprise() results repeat.
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

test("encode/decode round trip keeps grid, tempo and mood", () => {
  for (const mood of ["calm", "focus", "energetic"]) {
    const grid = surprise(mood, seeded(7));
    const link = encode({ grid, bpm: 97, mood });
    assert.match(link, /^v1-[cfe]97-[A-Za-z0-9_-]{22}$/);
    assert.deepEqual(decode(link), { grid, bpm: 97, mood });
    assert.deepEqual(decode("#" + link), { grid, bpm: 97, mood });
  }
});

test("full and empty grids survive the round trip", () => {
  const full = ROWS.map(() => Array(STEPS).fill(true));
  assert.deepEqual(decode(encode({ grid: full, bpm: 140, mood: "energetic" })).grid, full);
  assert.deepEqual(decode(encode({ grid: emptyGrid(), bpm: 60, mood: "calm" })).grid, emptyGrid());
});

test("bad or unknown links decode to null", () => {
  for (const bad of ["", null, "#", "v2-f110-AAAAAAAAAAAAAAAAAAAAAA", "v1-x110-AAAAAAAAAAAAAAAAAAAAAA",
    "v1-f110-short", "v1-f110-AAAAAAAAAAAAAAAAAAAAA!", "<script>"]) {
    assert.equal(decode(bad), null, String(bad));
  }
});

test("tempo is clamped to 60-140", () => {
  assert.equal(decode("v1-f999-AAAAAAAAAAAAAAAAAAAAAA").bpm, 140);
  assert.equal(decode("v1-f20-AAAAAAAAAAAAAAAAAAAAAA").bpm, 60);
  assert.equal(clampBpm("abc"), 110);
});

test("surprise follows the rhythm rules", () => {
  for (let seed = 1; seed < 50; seed++) {
    for (const mood of ["calm", "focus", "energetic"]) {
      const g = surprise(mood, seeded(seed));
      assert.ok(g[ROW.kick][0] && g[ROW.kick][8], "kick on beats 1 and 3");
      assert.ok(g[ROW.snare][12], "backbeat on beat 4");
      if (mood !== "calm") assert.ok(g[ROW.snare][4], "backbeat on beat 2");
      const hats = g[ROW.hat].filter(Boolean).length;
      if (mood === "calm") assert.equal(hats, 0);
      if (mood === "focus") assert.equal(hats, 8);
      if (mood === "energetic") assert.ok(hats >= 8);
      const melody = g.slice(0, 5).flat().filter(Boolean).length;
      assert.equal(melody, { calm: 3, focus: 5, energetic: 7 }[mood]);
      for (const step of [0, 4, 8, 12]) {
        for (const r of [ROW.d, ROW.a]) assert.ok(!g[r][step], "strong steps use chord tones");
      }
    }
  }
});

test("melody notes snap to C pentatonic and move by octave with mood", () => {
  const pc = new Set([0, 2, 4, 7, 9]);
  for (let r = 0; r < 5; r++) {
    assert.ok(pc.has(melodyNote(r, "focus") % 12));
    assert.equal(melodyNote(r, "calm"), melodyNote(r, "focus") - 12);
    assert.equal(melodyNote(r, "energetic"), melodyNote(r, "focus") + 12);
  }
  assert.equal(melodyNote(ROW.c, "focus"), 60);
  assert.equal(melodyNote(ROW.kick, "focus"), null);
});

test("starter loop is not empty", () => {
  assert.ok(starterLoop().flat().some(Boolean));
});
