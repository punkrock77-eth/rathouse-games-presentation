# CHIMNEY CLIMB — Phase 3 Fix Re-Audit (Polish / Store)
## Independent re-audit after Phase 3 fix — auditor did not build or fix

Date: 7 Dec 2026 (WIB). Baseline: `phase3-reaudit.md` — Chimney Climb
FAILed OVERALL POLISH/UX and STORE (Art/Animation/Sound PASSed; functional
gate PASSed). This re-audit covers only the FAIL areas + recommended items
+ functional spot regression. **No upload/store/submit performed (user gate).**

Method: builder fix captures in `phase3-fix-captures/chimney-climb/`
inspected visually (contact sheet + every key moment at full size), then
the Phase 3 harness (`chimney-climb-rework/qa-phase3/harness.mjs`, real
bundle + real SDK bet/bet-field, shell connect stubbed only) rerun
independently by the auditor with output redirected outside the builder
folder: **144 PASS / 0 FAIL, zero console errors, 43 recaptures**. Auditor
recaptures match builder captures (differences are snow/animation timing
only). Defect verdicts below are from the auditor's own recaptures.

## Verdict

| Area | Was | Now |
|---|---|---|
| OVERALL POLISH / UX | FAIL | **PASS** |
| STORE | FAIL | **PASS** (category note below) |
| Functional spot regression | PASS | **PASS** |

**Submit-ready pending user approval.** Remaining gaps are non-blocking
and ranked at the end; none is a Phase 3 FAIL item left unfixed.

## POLISH — PASS, per FAIL item

(a) **Insufficient-balance overlap — FIXED.** "Bet exceeds balance" is now
a designed full-width red alert bar in-flow below the bet row, mode buttons
fully clear and readable (recap `insufficient-balance-390x844`: alert
y789–831 vs mode row y687–731, no overlap; same check PASSes at 364x720,
364x440, 1194x582, 1194x720 with board whole). Bet button held/disabled
state reads correctly.

(b) **Logo clipped at left edge — FIXED.** Backed logo plaque fully inside
safe margins at all five sizes (390x844: x8..174; 364x440: x5..91;
1194x720: x107..285), "CHIMNEY CLIMB" complete in every idle/round/alert
capture. Balance value sits inside its plaque with no overflow.

(c) **Speech-bubble glitches — FIXED.** No empty bubble, no stray "o":
idle shows the full line "Pick a mode, set your stake, and press Bet!" at
all sizes; round-open shows no bubble at all (stale-bubble check PASS,
`shown:false`); reveal shows full line "Safe! Lovely climbing."; bust
shows full soot line. Bubble never shown empty/stray (harness check PASS
at all five sizes).

(d) **Cramped top HUD — IMPROVED TO PASS.** Banner/chips/nav collision
check PASSes at all five sizes; at 390x844 and 364x720 the HUD reads in
clear bands (logo+balance / banner+Rules/Settings/Sound / NOW/NEXT/BOMBS)
with breathing room vs the Phase 3 stack. Floor multiplier labels are
legible at phone-portrait and landscape sizes. At 364x440 the board
compresses hard and floor labels are suppressed except the live row —
dense, but whole, unclipped, live tile ≥44px; accepted as smallest-frame
compromise (see gaps).

Recommended item — **chimney reveal scale: addressed.** Reveal image
scaled 1.46x in-cell (65px image in a 51px tile, harness-verified) with a
green check badge; safe moment now reads at 390x844/364x720, though still
quieter than the BOOM card (gap 2).

Recommended item — **hot SFX: addressed.** Gain-stage report
(`chimney-climb-rework/phase3-audio/gain-stage-report.json`, bundle audio
timestamps match): music −8.0 → −13.0 LUFS, reveal-safe −1.9 → −10.0 LUFS,
bomb-bust −5.8 → −9.0 LUFS, cash-out/rooftop stingers from ~0 LUFS
(true-peak above 0) down to −9…−11 LUFS. Stingers now sit ~3–4 LU above
music instead of jumping ~8–13 LU. (File-level measurement from builder
report; not re-measured sample-by-sample by auditor.)

## STORE — PASS

- **Tile key art recomposed — FIXED.** The flat dark empty bottom band is
  gone: scene runs edge to edge (aurora sky, village, snow roofline, brick
  chimney wall across the bottom), Santa large at left, hero logo top,
  chimney + gift centre, tree + bomb right. At 400px thumbnail
  (`store-tile-thumb-400.png`) logo, Santa, chimney, tree and bomb all
  read instantly beside shelf neighbours. Cover (1920x1080) uses the same
  composed scene; icon (1024) is a clean tree/chimney/bomb close-up, no
  text, reads at small size.
- Store assets in the package (`house-engine-draft/chimney-climb/store/`)
  are byte-identical to the fix captures (md5 match: tile, thumb, cover,
  icon). Six screenshots present and current (tower, chimney reveal, bomb
  bust, big win, rooftop, intro; timestamps after the fix).
- Copy unchanged and still strong/honest: hook, exact mode maxes
  (9.07x / 161.10x / 344.06x / 9,289.74x), 97.41% RTP disclosure,
  tree/chimney/bomb wording throughout, English only.
- **Category note (non-blocking):** `store.json` category is still
  `"other"` (tags include originals/mines/ladder). No evidence in the
  package of a better-fitting House Studio category for a ladder original;
  confirm at submit time in the store UI — if an "originals"-type category
  exists there, switch before submitting. Not held as a FAIL.

## Functional spot regression — PASS

| Check | Result |
|---|---|
| Harness rerun (auditor, redirected output) | 144 PASS / 0 FAIL, zero console errors, 43 captures |
| hbengine lint | PASS 60 files, 4.9MB (warnings only: i18n locales, runtime fetch/clock/timer review notes) |
| English-only grep (bundle JS/CSS/HTML/i18n + store.json) | Zero Indonesian matches |
| Rules byte-identical bundle ↔ store | PASS — `RULES_TEXT` in bundle/game.js decodes to exactly store.json `rules.en`, 3973 chars |
| Demo live | https://chimney-climb-demo.vercel.app/ → HTTP 200, current title/meta |
| Flows in harness | Modes/ladders, bet→pick→reveal→cash-out tiers, bust, refusals, load faults + retry, settings/mute persist — all PASS |

Math/model untouched by this re-audit (not re-verified here; PASSed in
Phase 3 re-audit, RTP 97.41% all modes).

## Remaining gaps (non-blocking, ranked)

1. Speech bubble overlaps the top-left non-live trees in idle/reveal at
   phone sizes. Text is full and live row is never covered, but the bubble
   sits on the board rather than beside Santa.
2. Chimney reveal still under-reads vs the BOOM card at 390x844, and at
   364x440 it is a small sliver under the live row; Santa remains partly
   cropped at the left edge on phone portrait.
3. 364x440 board is heavily squashed (trees become thin strips, floor
   labels suppressed) — fits and playable, weakest frame.
4. Store category `"other"` to confirm in store UI at submit (above).

## Gate

Polish PASS + Store PASS + functional spot regression PASS →
**submit-ready pending user approval.** Next step is the user's demo
check / explicit approval in chat; only then upload/store/submit.
Nothing was uploaded or submitted in this re-audit.
