# Ketuk design

**Idea:** "rubber pads on a desk". A small hardware groovebox (warm grey body, screws, speaker grille, amber display) sitting under a desk lamp. You press dark rubber pads; they light up in their row's colour.

## Colour tokens
- Desk (page): `#1b1916`, lit by a warm radial glow `#3a3226` near the device
- Body (device): `#cfc7ba`, edge `#a69d8f`, highlight `#ece6dc`
- Pad off: `#3b3732` rubber, pressed shadow `#24211d`
- Pad on (one colour per row): kick red `#e5412f`, snare amber `#f2a531`, hat cyan `#46bfd2`, melody ivory `#ffe7b0`
- Display: background `#17120d`, text amber `#ffb547`, dim `#7a5a2c`
- Text on body: `#2a2622`, muted `#4d4740` (8.9:1 and 5.5:1 on `#cfc7ba`)
- Focus ring: 3px, hat cyan on dark areas; ink `#2a2622` on the grey controls (cyan is only 1.3:1 there)
- Main button (Play): kick red `#e5412f` (lighter top) with text `#0d0b0a` (4.8:1); the only red button on screen
- Kick row label uses `#ff6a55` (the pad red is only 3.6:1 on the dark tray)

## Type
- Wordmark: Unbounded 800, tight letter-spacing
- Labels, display, buttons: Chivo Mono 500/700, uppercase, letter-spacing .02–.08em. Printed-label sizes: row labels, mood and tempo 12px; buttons 13px; toast and link box 14px; display 15–16px
- Body copy: Chivo 400. Intro 16px (17px desktop), footer 15px. Phone rule: body text 16–17px

## Spacing and shape
- 4px unit; pad gap 3px on phones (6px desktop), device padding 8px phones (28px desktop); phone pads square (≈39×39px at 375px, 42px pitch with the gap; 8 columns cap the width)
- Safe areas: page padding, sticky controls, toast and link box use `env(safe-area-inset-*)`
- Radius: device 28px, pads 9px, buttons 12px, display 10px
- Depth: device has a long soft drop shadow + top highlight; pads have an inset bevel; lit pads glow (box-shadow in their colour); buttons press down 2px

## Motion
- Pad press: 80ms translateY(2px). Pad light: 120ms ease-out
- Playhead: the current column brightens (pure colour change, kept in reduced motion)
- Played lit pads "flash" brighter for one step; removed in reduced motion
- Nothing else moves

## Signature detail
The amber display strip with the current chord, mood and tempo, and the corner screws + speaker-grille texture that make it read as an object, not a web form.

## Don'ts
- No lilac/indigo (Adaptive MIDI), tangerine/near-black-plus-neon (portfolio), pink (DocuSmart), greens (bumdes, Patungan). No green LCD.
- No glass/backdrop-filter. No hover-only behaviour. No 3D tilt on the pads.
