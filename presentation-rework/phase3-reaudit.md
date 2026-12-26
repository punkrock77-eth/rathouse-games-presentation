# PHASE 3 — Independent Presentation Re-Audit + Functional Regression
## Santa Rocks + Chimney Climb after Phase 2 rebuild

Date: 7 Dec 2026 (WIB). Auditor did not build either game. Method:
`game_presentation_audit` skill — presentation gate separate from functional
gate, per-area PASS/FAIL with captured evidence, one FAIL blocks submit.
Baseline: `phase1-audit-verdict.md` (both games FAIL every area) judged
against `phase1-reference-bar.md` §3. User direction: `user-direction.md`
(Chimney tree/chimney/bomb, bigger symbols, smaller buttons full text;
user checks demos before any submit — NO upload/store/submit done here).

## Independent recapture (builders' captures verified real)

Both Phase 2 harnesses were rerun by the auditor with output redirected to a
separate folder (real bundle + real SDK bet/bet-field components, stub shell
connect only): Santa Rocks 48 PASS / 0 FAIL, 37 captures; Chimney Climb
112 PASS / 0 FAIL, 39 captures; zero console errors both. Recaptured moments
match the Phase 2 captures (idle/intro/win/anticipation/FS/buy/error at
390x844, 364x720, 364x440 spot, plus 1194 sizes in harness fit checks).
Builders' captures are real. Defects below were seen in the auditor's own
recaptures, not only in builder captures.

## Verdict tables

### Presentation gate

| Area | Santa Rocks | Chimney Climb |
|---|---|---|
| ART | **PASS** (gaps ranked below) | **PASS** (gaps ranked below) |
| ANIMATION | **PASS** (mid-spin empty-board gap) | **PASS** (reveal-read gap) |
| SOUND | **PASS** (synth-voice disclosure) | **PASS** (hot SFX balance gap) |
| OVERALL POLISH / UX | **PASS** | **FAIL** |
| STORE | **PASS** | **FAIL** |

### Functional gate

| Check | Santa Rocks | Chimney Climb |
|---|---|---|
| Harness all sizes (364x440/720, 390x844, 1194x582/720) | PASS rerun | PASS rerun |
| hbengine lint | PASS 106 files 4.3MB (warns only) | PASS 60 files 4.6MB (warns only) |
| hbengine verify | Math pack 212MB > 32MB hosted pre-check limit — not a verdict; upload verifies | PASS, RTP 97.4100/97.4099/97.4100/97.4100% all modes |
| English-only grep (bundle+store) | PASS zero Indonesian | PASS zero; "coal" only internal math field name |
| Rules byte-identical bundle↔store | PASS 1515 chars | PASS 3973 chars |
| Math untouched | PASS hashes = phase2-backup (manifest 825f4c06…, model f7edd2f7…) | PASS model fa77df74… untouched since 5 Dec, bundle=model |
| Demo tests | PASS 8/9 files (sweep-mult is a manual sweep script, errors without args — not a test failure) | PASS fairness/flow/math/rtp all |
| Conformance fits/44px/11px | PASS all 5 sizes, fill 100%, cell 42–79px | PASS, board whole, live tile ≥44px, fill 85–87% phone |
| Buy/pick/refusal/error flows | PASS buy 100x, autoplay, designed error, mute persists | PASS advance-refusal restore, pacing retry, play refusal, load faults + retry |
| Live demos | 200 santa-rocks-v3-deploy.vercel.app | 200 chimney-climb-demo.vercel.app |

**Overall: NOT submit-ready. Ready for user demo check** (that is the gate
the user set). Santa Rocks presentation PASSes all areas; Chimney Climb
FAILs Polish and Store, which blocks submit until fixed + re-audited.
Functional gate PASSes both games. No upload/store/submit performed.

---

# SANTA ROCKS — presentation PASS, remaining gaps ranked

Phase 1 → now: stock teal panel and 40% flat-green field gone; game fills
100% of frame at every size; layered village/aurora scene, wood-and-garland
board frame, large uncropped Santa host (112x192 at 390x844) clear of the
symbols, hero logo, themed green/gold controls, one SPIN + one BUY BONUS,
speed button, settings with music/SFX/mute, designed intro/rules/buy/
autoplay/error dialogs, visual anticipation ("ONE MORE SANTA…", lit pending
columns), FS scene tint + multiplier meter, feature-end summary card,
tiered EPIC staging with foreground Santa, tile/cover/icon/screenshots in
store-assets. Idle life in code and captures: two-depth snow, twinkling
garland, aurora drift, host breathe/blink/sway.

Gaps (non-blocking, ranked):
1. Mid-spin still shows a near-empty board (recap 06-midspin: ~6 symbols on
   navy grid). Transient cascade state, but it is the Phase 1 "game
   vanishing" beat not fully eliminated; denser travel/refill would close it.
2. 1000x orb badge sits at the board's right frame edge and the MULTIPLIER
   pill value is partly obscured by its orb icon (recap 14-orb-1000).
   Bar: value firm, never covering/covered.
3. Host shrinks to 42x50 at 364x440 and 1194x582 — sticker-sized at the
   smallest frame; scene compresses hard. Fits, but host presence is lost.
4. Congrats card is flat green radial-rays; weakest dialog vs the scene.
5. Sound: base music now 58.2s through-composed Jingle Bells arrangement
   (−15.5 LUFS, peak −9.4 dBTP), FS a distinct 29.1s arrangement
   (−14.7 LUFS); 30+ SFX incl. column lands, orb tiers, tier stings,
   anticipation; button click now −15.5 LUFS (audible). Voice is three
   formant-synthesized ho-ho variants, disclosed in code as not human —
   honest, but still the ceiling vs Gates-style voiced host. Mute labelled
   and persisted (harness PASS).

# CHIMNEY CLIMB — presentation FAIL (Polish, Store)

Phase 1 → now: trees replace sacks and are much bigger; board is a brick
chimney tower with snow cap, garland, floor multiplier column heating
green→gold→red; full-frame (85–87% phone), board whole at 364x720 and
364x440 (Phase 1 clipped); mode buttons smaller with full text visible
(Classic/Easy/Medium/Hard + bomb counts, no truncation); tree→chimney/bomb
reveal with BOOM card, soot speech, tiered cash-outs (NICE→EPIC→ROOFTOP
9,289.74x) with escalating cards; Santa climbs beside tower with
cheer/climb/flinch/celebrate poses; own audio identity (below); settings,
rules, designed error + retry. **User direction check: PASS** — symbols
bigger, buttons smaller full text, tree reveals chimney or bomb with sound,
wording tree/chimney/bomb in rules/store/bundle, English, byte-identical.

FAIL evidence (auditor recaptures):
- **POLISH FAIL:** (a) Insufficient-balance message "Bet exceeds balance"
  renders overlapping the Classic/Easy mode buttons — garbled, unreadable
  (recap insufficient-balance-390x844). (b) Logo clipped at left frame edge
  in every idle/round capture ("…IMNEY CLIMB"). (c) Speech bubble glitches:
  empty bubble with stray "o" after reveal, stale "Pick a mode…" bubble
  overlapping the board during round-open. (d) Top HUD cramped — balance/
  Rules/Settings/Sound + banner + NOW/NEXT/BOMBS stacked in top ~15%,
  floor labels tiny. First-seconds read is still dense vs Temple Lanterns.
- **STORE FAIL:** tile key art bottom ~40% is flat dark empty band with
  Santa/chimney/tree/bomb floating on it — reads unfinished at thumbnail
  size beside shelf neighbours (store/tile-key-art.png, thumb-400 same).
  Copy itself is strong and honest (hook, exact maxes, 97.41%); category
  still "other". Screenshots/icon/cover exist and show current version.

Other gaps (non-blocking, ranked):
1. Chimney reveal itself is small in-cell (tiny chimney + green check,
   bottom row) vs the big BOOM card — safe moment under-reads vs bust.
2. Santa still small and partly cropped at left edge; 50 identical trees
   read as dense wallpaper at 364x440 (fits, ≥44px live tile, but busy).
3. Sound: own original rooftop-climb loop 34.3s + phase-locked tension
   layer crossfading by floor — distinct identity, not Santa Rocks' loop,
   zero byte-identical SFX across games. But files are hot: music
   −8.0 LUFS (gain 0.40 in engine → ~−16 effective, OK), reveal-safe
   −1.9 LUFS / peak −0.3 dBTP, bomb-bust −5.8 LUFS (sfxGain 0.50, ducking,
   limiter) — stingers will jump well over music on phone speaker; rebalance
   recommended. Three formant ho-ho variants, disclosed not-human. Mute +
   separate music/SFX toggles present.

## Risks noted (both games)
- SDK bet-field internal chips (½ / 2x / max) are small inside the themed
  field — SDK-owned sizing, below the 44px the games' own controls meet;
  keyboard stake typing verified working in SR harness ("stake typing sets
  amount PASS"); CC stake entry via same component, not separately typed in
  harness — verify on device during user demo check.
- SR math verify cannot complete in hosted pre-check (pack size); full
  verification happens at upload, which is user-gated.

## Fix list before submit (Chimney only; SR optional polish)
1. Fix insufficient-balance overlap; unclip logo; fix speech-bubble
   empty/stale states. Recapture same moments, re-audit Polish.
2. Recompose tile key art (no flat empty band; scene to edges, host large).
   Confirm store category. Re-audit Store.
3. Recommended: enlarge chimney reveal read; rebalance hot SFX.
4. SR optional: denser mid-spin travel, orb badge/pill clearance.

Then: user demo check → user approval in chat → only then upload/store/submit.
