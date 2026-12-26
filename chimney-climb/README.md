# Chimney Climb — Demo

A Christmas ladder game in the Apple-of-Fortune family: climb Santa's
chimney tower, pick a Christmas tree on each of 10 floors, dodge the bombs, and cash
out whenever you like. Verifiable replay, RTP **97.41%** in every mode.
Free demo credits only — no real money.

## How to play

- The chimney tower has **10 floors**, each with **5 Christmas trees**.
  Some trees hide **bombs**.
- Pick a mode, set your bet, press **Bet**, then pick one tree per
  floor starting at the bottom.
- Revealing a **chimney** clears the floor and banks that floor's
  multiplier. Revealing a **bomb** ends the round and the bet is lost.
- After any cleared floor, **CASH OUT** pays bet × banked multiplier,
  or risk it on the next floor. Clearing floor 10 pays the top prize
  automatically.
- Balance starts at 10,000 demo credits and is stored in your browser.

## Modes and math

Math is generated from the verified model
(`~/workspace/games/house-engine-draft/chimney-climb/model.json`) into
`math.js` — do not hand-edit ladder values.

| Mode    | Bombs per floor         | Max win     |
|---------|-------------------------|-------------|
| Easy    | 1 every floor           | 9.072×      |
| Classic | 1,1,1,1,2,2,2,3,3,4     | 344.0645×   |
| Medium  | 2 every floor           | 161.0983×   |
| Hard    | 3 every floor           | 9,289.7415× |

Each floor's multiplier is `ladderBp[floor] / 10000`, where
`ladderBp[f] = floor(9741 / P(survive floors 1..f))`. So the expected
return is 97.41% whichever floor you cash out on (basis-point flooring
keeps every stop between 97.4070% and 97.4100%). Payouts use exact integer
basis-point math: `cents = round(bet × ladderBp / 100)`.

Example — Classic ladder: 1.2176×, 1.522×, 1.9025×, 2.3781×, 3.9636×,
6.606×, 11.01×, 27.5251×, 68.8129×, 344.0645×.
Full ladders for all modes are in the in-game rules dialog.

## Verifiable replay (demo honesty)

This demo runs entirely in the browser: seeds are generated and held
client-side, so rounds are replay-verifiable, **not** house-vs-player
provably fair. The live House Engine game draws outcomes server-side
from the weighted math pack. Same derivation family as the Santa
Rocks demo (`fairness.js`):

1. Before each round the game shows a **SHA-256 commitment** of a
   fresh 256-bit **seed** (WebCrypto), under the controls and in the
   Fairness panel.
2. Your **client seed** (editable in the Fairness panel) and a round
   **nonce** are mixed in via HMAC-SHA256:
   - `message = clientSeed:nonce:drawIndex`
   - `word` = first unbiased 32-bit word of the HMAC (rejection
     sampling, no modulo bias)
   - Floor *f* outcome (0-based, `drawIndex = f`): `r = word mod 5`,
     **bomb iff `r < bombCount[f]`** (internal field `coalCount`), safe
     otherwise. Your safe chance is therefore exactly
     `(5 − bombs) / 5` per floor, whichever tree you pick.
3. When the round ends, the seed is **revealed** in the round
   history. Anyone can replay the round from
   `(serverSeed, clientSeed, nonce, mode, picks)` — the Fairness panel
   has one-tap verify per history entry plus a manual replay form.

The bomb positions shown in a finished row are **cosmetic**: derived
from the same stream (`drawIndex = 100 + floor`, selecting a combination
of tree positions) after the outcome is already decided, with one
deterministic fix-up so the picture matches your result. They never
affect the outcome or payout. This is disclosed in the in-game rules.

SHA-256/HMAC is a plain-JS FIPS 180-4 implementation (no
`crypto.subtle`, no async), identical in browser and Node, and verified
against Node `crypto` in the tests.

## Files

- `index.html` / `style.css` / `app.js` — UI (phone-first, 390×844
  primary; Barbara Bang template standards: big tiles, thick outlines,
  tier colour zoning green→gold→red, colour-coded mode tabs)
- `math.js` — generated ladders from the verified model
- `fairness.js` — replay derivation + `verifyRound()`
- `game.js` — pure round state machine (no DOM)
- `audio.js` + `audio/` — Chimney Climb's own produced audio
  identity (original rooftop-climb loop + tension layer, distinct
  from Santa Rocks): tree rustle, chimney chime pitch climbs per
  floor, bomb bust, cash-out tiers, rooftop, labelled music/SFX/mute
  settings; no sound before first tap
- `assets/` — final Chimney Climb art (tree, chimney, bomb, logo,
  santa-host, backgrounds) + Santa fonts
- `tests/` — Node tests

## Tests

```sh
node tests/test-math.js      # ladders exact vs model.json, analytic RTP
node tests/test-fairness.js  # primitives vs Node crypto, 2,400-round replay,
                             # cosmetic consistency, draw uniformity
node tests/test-flow.js      # cashout / bust / top flow + money accounting
node tests/test-rtp.js       # 1.5M-round sims per mode/strategy, RTP in CI
```

## Local development (no upload)
Status: local demo only — uploading/submitting needs tuan demang's explicit say-so per game.
Run: `python3 -m http.server 8000` in this folder, open http://localhost:8000 (phone: same LAN / tunnel of choice).
Lint (syntax): `node --check app.js` (repeat per .js file) or `node ../check-demos.mjs` from `games/`.
Tests: `for f in tests/test-*.js; do node "$f"; done`.
SEO/social meta lives in `index.html` head (description, theme-color, Open Graph, Twitter card, favicon);
no canonical URL is set locally — add the real demo URL only when a deploy is approved.
