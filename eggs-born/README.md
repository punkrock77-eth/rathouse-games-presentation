# Eggs Born (demo)
Original mines-style Originals demo, rebuilt 8 Dec 2026 to the correct model:
grid of eggs in nests; nest count 25/36/49/64; trap count adjustable (presets 1/3/5/10);
difficulty presets Easy 4% / Medium 11% / Hard 24% / Extreme 41% risk;
settings panel with live Risk %, Min Win, Max Win + risk bar;
pick eggs one by one — safe egg hatches a chick, trap egg reveals a worm = bust;
cash out any time after the first pick; traps hidden during play, full board reveal at round end.
All text English. All art/code/text original (chick mascot, egg/nest SVG, worm tile, farm scene);
no assets, code, branding or text copied from any existing game — layout/mechanic genre-equivalent only.
Math (ours, synced 24 Dec 2026 to the submitted game): multiplier(k safe picks) = floor(0.9741 * C(N,k)/C(N-T,k) * 10000)/10000 (basis-point flooring); ladder stops before exceeding the 50,000x cap and the final offered pick auto-collects (highest top multiplier 49,188.61x). Theoretical RTP 97.41% every setup (97.4008%-97.4100% after flooring in the submitted setups). Before this sync the demo floored to 0.01x with no cap, so its exact RTP ran as low as 96.47% and its max-win display was uncapped — that mismatch is fixed.
Demo: https://eggs-born-demo.vercel.app — QA: node qa.mjs (all grid sizes, phone + PC, reveal, settings).
8 Dec 2026: chick art replaced with stylized matte 3D chick (mascot assets/chick-mascot.webp,
tile reveal assets/chick-tile.webp) — bold saturated yellow/orange, clean sculpted simple forms,
far from AI-render impression; chroma-keyed own generated art, raw in assets-raw/.
8 Dec 2026: trap is a worm (assets/worm-tile.webp, stylized matte 3D magenta worm in cracked shell,
bold firm colors matching chick, own generated art raw in assets-raw/); bust = wiggle animation + squelch sting,
stamp "WORM ATTACK!", all labels/rules English worm wording. Style follows Potong Bebek model as close as
possible (mines grid, nest/trap counts, difficulty presets, risk panel, frame proportions) with own assets/code.
8 Dec 2026: full Potong Bebek Angsa style model applied with own assets/code only — bamboo-framed splash (sky, pond village, deck, teal Start Game, Ready), scene header band (chick mascot left with bamboo pole, navy bamboo logo sign right, pond/village), teal board with bamboo lattice + lily/reed side deco, big yellow START GAME, navy HUD panel (white BET stepper + difficulty cards, balance + red history strip), navy settings (difficulty 2x2, manual setup rows with big icons, risk panel + segmented bar). Chick animation rig: idle dance-bob/peck/wing-flap, anticipation lean while picking, hatch pop + hop on safe pick, celebrate spin-dance on cashout/big multiplier, scared shake + hide/shrink on worm bust; reduced-motion respected.
8 Dec 2026: board-fit fix — board sized against board band's real height (container units),
entire grid fully visible all nest counts at phone sizes incl. 360x690/720x1600, no clipped rows;
Indonesian flags removed from splash/header logo. Anime animation polish: squash-and-stretch +
anticipation wind-up + impact pops with held poses (mascot idle/hop/celebrate/scared/anticipate),
sparkle celebrate + sweat-drop scared, egg idle sway + hover wiggle + press squash, hatch crack
overlay + star/speed-line burst, worm wiggle-out, reveal flip wave, stamp impact + speed lines,
multiplier/balance ticks, button squash, sheet/splash transitions; reduced-motion respected.
Stamp [hidden] display bug fixed.

## Local development (no upload)
Status: local demo only — uploading/submitting needs tuan demang's explicit say-so per game.
Run: `python3 -m http.server 8000` in this folder, open http://localhost:8000 (phone: same LAN / tunnel of choice).
Lint (syntax): `node --check app.js` (repeat per .js file) or `node ../check-demos.mjs` from `games/`.
QA: `node qa.mjs` (grid sizes, phone + PC, reveal, settings).
SEO/social meta lives in `index.html` head (description, theme-color, Open Graph, Twitter card, favicon);
no canonical URL is set locally — add the real demo URL only when a deploy is approved.
