# Ketuk

A tiny groovebox toy for the portfolio's Play section. Tap pads on a 16-step grid to build a loop, pick a mood (Calm / Focus / Energetic, from the Adaptive MIDI thesis presets), and share the loop as a link. Plain HTML/CSS/JS with no build step and no backend.

- **Live:** https://ketuk-brown.vercel.app (Vercel project `ketuk` in taibaik's projects). **Repo:** github.com/mhaiqaldk/ketuk (public). Pushing `main` redeploys automatically.

## Files
- `index.html`, `styles.css`: the page. The look is "rubber pads on a desk" (see `DESIGN.md`; build from its tokens).
- `src/pattern.js`: pure logic (rows, moods, chords, `encode`/`decode` for the link, rule-based `surprise`). No browser APIs, so Node can test it.
- `src/audio.js`: Web Audio engine. All sounds are synthesized. A look-ahead scheduler (wakes every 25 ms, books notes 100 ms ahead) keeps timing steady.
- `src/main.js`: builds the pads, wires the controls, moves the playhead, and keeps the loop in the URL hash (`#v1-f110-<22 chars>`).
- `window.ketuk` exposes `state` and `engine` (`engine.log` = last 64 scheduled steps) for checking in the console.

## Commands
```bash
npm test                                  # node --test, no dependencies
python3 -m http.server 5182               # preview at http://localhost:5182
```
The `ketuk` entry in `~/Documents/Claude/.claude/launch.json` starts the same server for the browser pane.

## Rules
- Sound starts only inside a tap (browsers block audio before that). `engine.unlock()` is called from tap handlers.
- Nothing depends on hover. Phones get the grid turned sideways (time runs down); desktop has time left to right. Same buttons, swapped by CSS grid placement.
- The link format starts with `v1-`. If it ever changes, keep decoding old `v1` links.

## How to verify
Report what was and wasn't checked.
1. `npm test` passes.
2. Preview locally (above). Console shows no errors.
3. Desktop width and 375px: no sideways scroll; every control works by click/tap; on phone the controls stick to the bottom.
4. Press Play, then in the console: `ketuk.engine.ctx.state` is `running`, and `ketuk.engine.log` shows steps 0.136 s apart at 110 BPM with chords C, G, Am, F on step 0 of each bar. The playhead column moves.
5. Change mood (tempo jumps to 70/110/135), drag tempo, Surprise me, Clear: the address bar hash changes each time.
6. Copy the URL into a fresh tab: the same pads, mood and tempo load. A broken hash (`#v1-garbage`) loads the starter loop.
7. The browser pane can't play sound. Real sound, the iPhone silent switch and the share sheet need Haiqal's phone: see the phone checklist in README.
8. After deploying, open the live site on a phone.

## Security
`vercel.json` sends the security headers, including a strict Content-Security-Policy. A new outside script, font or API must be added there or the browser blocks it.

No API keys, database, logins or server. Nothing secret exists, so nothing can leak to the browser. The only outside input is the share link: `decode()` accepts only the strict `v1-` pattern, and the page writes text with `textContent`, never `innerHTML`. If a paid API or key is ever added, run the `security-check` skill first.
