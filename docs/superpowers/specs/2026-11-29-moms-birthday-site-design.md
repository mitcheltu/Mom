# Mom's Birthday Site — Design

Birthday: **Dec 2**. Mom is a pediatrician who loves baking (especially chestnut cake).
Sons: **Mitchel** (author) and **Carter**. Delivered as a link (GitHub Pages / Netlify), played on a laptop.

## Stack
Vite + vanilla Three.js. All low-poly art built procedurally from primitives (no external models).
HTML/CSS overlay for UI. WebAudio-synthesized sound effects (no audio assets).

## Principles
- Intuitive and animated; minimal instructional text. Use glowing targets, bouncing arrows and a
  "ghost hand" gesture demo that appears when she is idle, instead of written instructions.
- Forgiving everywhere: wrong answers get playful reactions, escalating hints, then auto-advance.
- All tunables (tap counts, hold durations, hint delays) and personal content live in `src/config.js`.
- Progress saved to localStorage; `?reset` clears it, `?stage=<name>` jumps to a stage for testing.

## Flow
0. **Countdown gate** — deferred (not implemented during development).
1. **Clinic** — 3D teddy-bear patient in exam room; drag tools from a tray onto the bear.
   - Easy · Fever: thermometer → 102°F, check throat & ears (normal), diagnose viral illness, dose by weight.
   - Medium · Ear infection: otoscope both ears, one bulging red eardrum → acute otitis media.
   - Hard · Kawasaki: find red eyes, strawberry tongue, cracked lips, rash, swollen hands, neck node → diagnose.
   - Forgiving: miss → bear reaction + hint; 2 misses → target glows; 3 → auto-reveal.
2. **Trivia** — favorite food (drag foods onto each son), hospital visit counts (±1 accepted),
   "Who's the better son?" (Carter's button flees the cursor; Mitchel wins).
3. **Chestnut cake from scratch (~5–8 min)** — farm map with stations: chestnut grove, dairy barn,
   wheat field + mill, sugarcane, chicken coop, salt flats, cacao. Then kitchen: purée, batter, whip
   whites, bake, slice, layer, frost, Mont Blanc piping. Recipe-card checklist shows progress.
   Mini-game templates: tap, collect, drag, hold, stir (circular motion), slice (swipe).
4. **Candles** — her finished cake appears, candles lit; blow into mic (click fallback); confetti.
5. **Letter** — envelope opens, letter unfolds (text from config).
6. **Polaroid wall** — photos on strings with fairy lights; click to bring one close with caption.

## Content needed from Mitchel
Letter text, 10–20 photos + captions, each son's favorite food, hospital visit counts, her timezone,
on-screen name for her.
