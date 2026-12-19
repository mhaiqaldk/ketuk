# Ketuk

Tap a beat. A tiny groovebox in the browser: 16 steps, drums plus a pentatonic melody over a C–G–Am–F pad, three moods from my thesis ([Adaptive MIDI](https://adaptive-midi-home.vercel.app)), and a share link that carries the whole loop. No sign-up, no server.

Run it: `python3 -m http.server 5182` and open http://localhost:5182. Tests: `npm test`.

## Phone checklist
1. Open the site and tap one pad: you hear it. (No sound? Flip the silent switch off.)
2. Press Play: the loop keeps steady time for a minute, and the lit column moves down the screen.
3. Try Calm, Focus and Energetic, then Surprise me a few times.
4. While it plays, switch to another app for 10 seconds: the loop may swell up and down (that's fine), but no single note should hang. Come back: the loop carries on as normal, or one tap on Play restarts it. Locking the phone keeps the loop playing.
5. Press Share and send the link to yourself. Opening it plays the same loop.
