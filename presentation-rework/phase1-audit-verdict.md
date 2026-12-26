# PHASE 1C — Independent Presentation Audit Verdict
## Santa Rocks + Chimney Climb vs live Housebets bar

Date: 7 Dec 2026 (WIB). Auditor did not build either game.
Method: `game_presentation_audit` skill — presentation gate judged separately
from the functional gate. Math/conformance PASS is noted and ignored here; it
is not evidence of presentation readiness. Evidence = Phase 1B captures
(390x844 primary, 364x720 spot checks, frame strips, contact sheets, store
copies, audio inventory) judged against `phase1-reference-bar.md` §3 criteria,
plus `user-direction.md` (Chimney tree/chimney/bomb, bigger symbols, smaller
buttons with full text; user checks demos before any submit).

**Gate rule: one FAIL blocks submit. Both games FAIL every area. Neither game
may be uploaded/submitted in current form.** This matches Dion's whole-package
return; it is not a close call in any area.

## Verdict table

| Area | Santa Rocks | Severity | Chimney Climb | Severity |
|---|---|---|---|---|
| ART | **FAIL** | Major | **FAIL** | Critical |
| ANIMATION | **FAIL** | Major | **FAIL** | Critical |
| SOUND | **FAIL** | Major | **FAIL** | Critical |
| OVERALL POLISH / UX | **FAIL** | Critical | **FAIL** | Critical |
| STORE | **FAIL** | Major | **FAIL** | Major |

Severity: Critical = reviewer sees prototype in first 5 seconds / first tap.
Major = clearly below shelf neighbours (Gates of Olympus 2500, Butter,
Barbara Bang, BAD CAT reference frontend, Temple Lanterns) on sustained play.

Shared root cause, both games: decent raw assets (painted snowy-village
backgrounds, a good full-body Santa host asset, glossy Santa Rocks symbols)
are composed into a screen that wastes them — game zone squeezed into the top
~55% of the phone frame, bottom ~40% a flat dark-green field holding the
stock teal SDK bet panel, host shrunk and cropped at the board edge, board a
flat navy/brown rectangle floating over the scene instead of integrated into
it. The demo (Santa Rocks 31-demo-idle) proves the team can compose a
full-frame scene; the submitted bundle does not. Dion judged the bundle.

---

# SANTA ROCKS

## ART — FAIL (Major)
Bar §3.1: one visual system; ≥3 depth planes with board integrated in themed
material; host at Gates-Zeus scale; symbols big/glossy/instant-read, scatter
and orbs most decorated; shipped display type; tile-grade key art.

Evidence:
- `02-idle-390x844.png`: board is a flat navy cell grid with thin gold rim and
  a garland light strip on top edge only. No themed frame material (wood/
  gingerbread/stone), no foreground plane, background village art visible only
  as slivers at edges. Board floats; it is not in the scene.
- Host: full-body Santa asset (`store/asset-santa-host.webp`, 448x864, good
  painted finish, waving, gift sack) is rendered ~1.5 cells tall, cropped by
  the left frame edge, overlapping column-1 symbols (gift/stocking behind him
  in 02, 10, 14). Zeus stands beside the grid at grid height; this Santa is a
  sticker in the corner and actively obscures play information.
- Logo shrunk to a thumbnail squeezed above the HUD plaques (02); at 364px
  (`27-idle-364x720.png`) logo + 3 plaques + garland consume the top strip and
  symbols shrink accordingly. No tile-grade composition exists anywhere
  (store/ holds separate logo/bg/host/scatter assets, no composed key art).
- Mixed systems: glossy semi-3D symbols vs flat vector background vs flat
  solid-green dialogs (`01-intro`: flat green card, large empty areas, small
  host, three plain feature boxes — no scene, no depth) vs stock teal panel.
  Four lighting/outline models on one screen = the Stake Engine review
  failure "symbols/background/interface not one style."
- Symbols themselves are the strongest art element: distinct silhouettes,
  readable at phone size (02). But premium/low hierarchy is weak (all eight
  similar size/finish; snowflake/candy low symbols as decorated as tree/gift),
  and scatter (`14`, `15`) is a small Santa face in a cell with a SCATTER
  ribbon — it does not break out of its circle or dominate; in 14 the incoming
  scatter is clipped by the board top edge. Orbs: star-in-circle with badge
  number covering the orb (`10` 25x badge, `13` 1000x badge over the orb art)
  — violates "value firm at top-right, never covering the symbol."
- Win/tier art (`12-tier-epic`): EPIC WIN word clipped at top by garland/HUD,
  cheap radial rays over the board, host unchanged. Tier words differ only in
  word/colour/particle count across NICE→MAX (contact sheet row 3).

## ANIMATION — FAIL (Major)
Bar §3.2: idle life; weighted spin with staggered landing; anticipation;
self-explaining wins, per-symbol win animation; feature theatre incl. scene
mood change and escalating tiers; no clipping/pop-in.

Evidence:
- Idle life: none evidenced. Host pose identical in every still (02/09/10/14/
  17); no breathing/blink/gesture, no falling snow, twinkling lights or cloud
  motion in any capture. Screen at rest is a still image.
- Spin feel (`frames-spin-strip.png`, 07/08): symbols exit leaving a briefly
  near-empty navy board (frames 01–02), then diagonal entry wave bottom-first.
  This is a cascade refill, not reel travel with weight; empty-board beat reads
  as the game vanishing, the opposite of Gates tumble gravity. No per-column
  landing clack moment is visually staged.
- Anticipation: audio-only by design (SUMMARY). `14-scatter-anticipation`
  shows two landed scatters, empty right columns, clipped third scatter, no
  frame glow, no symbol pulse, no host lean-in. The most tense moment in the
  game looks like a loading error.
- Wins (`10-win-highlight-stamp`): gold cell outlines + centre stamp chip
  obscuring the winning cells it explains; non-winners do not dim; no
  per-symbol win animation evidenced. Stamp + multiplier pill + orb badge
  stack three overlays on the board at once.
- Feature theatre: congrats card (`16`) is flat green card, small host, text;
  free-spins scene (`17`) is the same board with red rim/darker field — no
  scene mood change, no host state change, no growing global-multiplier
  furniture (a pill that overlaps and truncates the banner text: "Free spins
  1 of 10 · Multiplier x1 · tap to skip" cut by MULTIPLIER x5 pill). Feature
  end (`18`) is a banner line only, no summary card. 1000x orb (`13`) is a
  text chip over a mostly-empty board, not an impact beat; orb does not fly,
  host does not react.
- No speed control in bundle control row (−, +, BUY BONUS, SPIN, ?, ♪);
  Normal/Quick/Turbo behaviour cannot be evidenced and the one-tap speed
  button from user direction is absent in the submitted build.

## SOUND — FAIL (Major)
Bar §3.3: produced in-theme music + distinct feature loop (MIDI-carol
repetitiveness is the documented failure); full SFX set; host voice; ducking;
labelled persistent mute.

Evidence (`audio-inventory.md`): coverage on paper is complete — 36 sounds,
base+FS loops, tier stings, orb tiers, anticipation riser, ducking, limiter,
persisted mute, no sound before gesture. That passes the docs floor. It fails
the bar on production identity:
- Every sound is in-house physical-model synthesis (`produce.py`, NumPy/SciPy);
  no recorded/performed layer. Against Gates orchestral+choral and Butter
  produced audio, synth-model piano/glockenspiel/brass is exactly the
  "placeholder synth" the skill flags as a major gap. Inventory measurements
  (LUFS/peak) prove loudness, not quality; nothing in evidence proves the
  arrangement survives 100 spins without MIDI-carol fatigue.
- Both music loops are the same 29.09s Jingle Bells arrangement at same tempo/
  length; FS is an "intensified arrangement" crossfaded by gains only. A 29s
  loop of the most recognisable carol melody, in base and feature, is a
  repetition liability the bar explicitly names.
- One voice asset total: 1.95s formant-synthesised "ho ho ho" (explicitly not
  a human recording), reused for scatter/epic/max/retrigger. No tier voice
  lines, no host character beyond one synth laugh. Zeus bellows; Santa
  formant-synths.
- Music true peak −9.3 dBTP / −15.2 LUFS vs win stings −10.6 to −12.8 LUFS:
  stings sit ~3–5 LU over music before ducking — workable, but button-click
  at −21 LUFS / −13.3 dBTP will vanish under music on a phone speaker.

## OVERALL POLISH / UX — FAIL (Critical)
Bar §3.4: controls part of the game (stock panel unstyled = prototype);
≥44px dominant controls; balance/bet/win readable at 364px, no overlap, game
fills ≥75% frame; designed dialogs incl. errors; result clarity.

Evidence:
- `02-idle` / every still: bottom ~40% is flat dark green + stock SDK panel
  (Manual/Auto tabs, Spin/Buy-free-spins tabs, Bet Amount field, ½/2x/max,
  full-width teal Bet). Teal appears nowhere else in the art system. This is
  the single most prototype-looking element on screen and it is the largest.
- Duplicate, competing controls: own SPIN + panel Bet; own BUY BONUS + panel
  "Buy free spins (100x)"; own −/+ + panel bet field. First-time player cannot
  tell which button plays. During round SPIN becomes red ■ while panel Bet
  stays bright teal and tappable-looking (`10`, `14`).
- Game fills ~55% of frame, not ≥75%. Idle state shows BET — / €0.00 /
  "Minimum bet amount is €0.10 EUR" — unfinished-looking first impression.
- Overlaps/clipping shipped: FS banner truncated by multiplier pill (17);
  EPIC WIN clipped (12-tier-epic); scatter clipped (14); host over symbols
  (02/10). Rules (`04`/`05`) are dense scrolling text walls; paytable at
  bottom is the only designed part. Buy dialog (`06`) flat card, small art.
  Errors are panel-owned plain text ("Bet exceeds balance", "Something went
  wrong") with own SPIN/BUY still rendered live (`23`/`24`) — error state is
  not a designed object in the art system. No settings menu in bundle (demo
  has one, 32) — music/SFX cannot be controlled separately.
- Result clarity is the one polish strength: win amount as currency + ×,
  near centre, tier words. Keep it; restage it.

## STORE — FAIL (Major)
Bar §3.5: two-sentence character+loop hook first; exact numbers matching
math; screenshots of current version's best moments; honest claims; tile art.

Evidence (`store/store.json`, store/ listing): copy is feature-led and numbers
match stated math (97.41%, 50,000x, orb ranges, buy terms) — that part is
close. But: no screenshots, icon, thumbnail, cover or composed tile key art
exist anywhere in the project. Housebets builds the lobby tile from our art;
uncomposed assets beside Farm Raid / Secret Santa: Degen Edition will read
cheap at thumbnail size. Description opens generic ("Santa is rocking the
North Pole in this festive 6x5 pays-anywhere slot") — no character tension,
no degen/seasonal hook vs the Secret Santa neighbour. Nothing shows host,
feature or 1000x moment.

---

# CHIMNEY CLIMB

## ART — FAIL (Critical)
Evidence:
- `02-idle-390x844.png`: the board is 50 identical small green gift sacks in
  squat wide tiles + multiplier pill column, on a flat brown/red field. It
  reads as wallpaper/texture, not a chimney, rooftop or ladder. There is no
  chimney in play at all — the one chimney in the project is painted in the
  background asset (`store/asset-bg-portrait.webp`, brick chimney centre-
  bottom) and is completely covered by board+panel in game. Temple Lanterns
  sells "climb a stone temple at night"; this sells a spreadsheet of sacks.
- Symbols tiny: each sack ~30px wide at 390px frame, detail (rope, star)
  illegible; user direction "symbols BIGGER" is unmet in current build.
  Reveal art equally small: safe gift (`09`) is a miniature in the cleared
  row; bust coal (`13`) is a small dark lump barely distinguishable from the
  dimmed cosmetic reveals around it — the lose moment does not read.
- Host: Santa tiny at bottom-left, cropped by frame edge (02/09/13), same
  static pose everywhere. COAL HUD plaque icons are dim specks, count
  illegible (02; worse in Hard `16`). ? and ♪ circles at top corners are
  larger than the logo; logo itself thumbnail-sized above crowded HUD plaques
  (BALANCE/NOW/NEXT/COAL + banner + garland stacked in top 15%).
- Intro (`01`): flat navy card, tiny host, text-heavy, mode chips as plain
  pills; no scene. Same mixed-system problem as Santa Rocks, plus sack art
  style matches neither background nor dialogs.
- At 364x720 (`22-idle`) the board is clipped: bottom floors cut off by the
  panel, BALANCE/COAL plaques clipped at frame edges. The ladder does not fit
  the smallest phone frame — automatic fail on the bar's phone criterion.

## ANIMATION — FAIL (Critical)
Evidence:
- `frames-pick-strip.png` (14 frames, ~3.9s): near-identical frames; pick
  reveal has no visible flip/puff/climb motion at capture resolution — a small
  gift swaps in, live-row outline moves up, numbers change. No Santa climb
  motion, no chimney puff, no glow travel. The core verb of the game has no
  theatre.
- Bust (`12`/`13`): red row outline + duplicate text ("Coal! The climb ends on
  floor 2." in banner and below board) + dimming. No soot burst, no shake, no
  full-screen opposite beat vs cash-out. Cash-out stamp (`11` 1.52x, `14`
  12.53x, `15` 95.13x, `16` 9,289.74x rooftop) is the identical centred card
  at every multiplier — a 9,289x rooftop max gets the same presentation as a
  1.52x bank, no tier escalation, no particles/host reaction evidenced.
- Idle life: none. No snow, flicker, host idle, live-row pulse evidenced.
  Mode switch repaints values/accent only (`04-mode-*`).
- User-directed reveal (tree → chimney/bomb with sound) does not exist yet;
  current sack→gift/coal reveal is the thing being replaced.

## SOUND — FAIL (Critical)
Evidence (`audio-inventory.md`): Chimney Climb has no audio identity of its
own. All 23 shipped sounds are byte-identical copies of Santa Rocks files
(md5-matched); music is Santa Rocks' base Jingle Bells loop, aliased for
feature use; pick = slot column-land cycled, safe = tumble-win chain pitch-
shifted, coal bust = generic `error`, cash-out = `buy-confirm` + slot win
tiers, rooftop = slot congrats. `max-win` ships unmapped/unreferenced.
A mines/ladder game whose bust sounds like a UI error and whose music is
another game's loop cannot pass a whole-package review; BAD CAT reference is
"lobby, skins, music" as one identity. Same synth-production and single
formant-voice limits as Santa Rocks apply on top.

## OVERALL POLISH / UX — FAIL (Critical)
Evidence: same stock teal panel / flat green bottom ~40% / game ~55% frame
as Santa Rocks (02), plus Chimney-specific failures: board clipped at
364x720 (22); HUD overcrowding with illegible COAL icons; mode tabs live in
the stock panel (Classic/Easy/Medium/Hard) visually disconnected from intro
mode chips; cash-out — the game's core decision — is a stock teal panel
button ("Cash out 1.22x", 09) with no themed design, pulse or danger state as
multiplier grows; duplicate bust text (13); top multiplier pill clipped in
bust shot (13, 344.06x cut by garland); rules are three screens of scrolling
text incl. ladder tables (`05`–`07`); errors panel-owned plain text with
board still live (`17`–`19`); no settings, mute only. User direction
"buttons SMALLER so full text visible" unmet as a system: panel buttons are
oversized full-width slabs while HUD text (COAL, BALANCE at 364px) truncates.

## STORE — FAIL (Major)
Evidence (`store/store.json`): copy is actually the stronger of the two —
hook first ("CASH OUT ANYTIME. FOUR WAYS TO CLIMB. ONE VERY SOOTY CHIMNEY."),
exact mode maxes, honest RTP/fairness. Fails on: no screenshots/icon/cover/
tile key art (same as Santa Rocks); category "other"; claims the captures
don't back ("Santa watches from beside the chimney, the multiplier column
glows…", feature bullet "garland-lit chimney tower") — in game Santa is a
cropped sticker and there is no chimney tower; and all sack/coal wording
becomes obsolete under user direction (tree/chimney/bomb) — store, rules and
bundle text must be rewritten together, English, byte-identical.

---

# RANKED REBUILD LIST — Phase 2 builds this, in this order
Ranked by reviewer impact (what Dion sees first / what kills the package).

## Shared (both games) — do first, gates everything else
1. **Reclaim the frame.** Game zone ≥85% of phone frame height; SDK panel
   restyled into the art system (deep green/navy + gold, display font, themed
   Bet/Cash-out button) or reduced to a slim themed bar. Verify SDK panel
   theming hooks before designing; if panel height/palette is immutable,
   escalate to user — no art rebuild survives a 40% stock-teal slab.
   Remove duplicate controls: one primary play action, one buy/mode entry.
   Idle state must look finished (default stake shown, no "—"/€0.00).
2. **One art system.** Pick painted flat-illustration with consistent outline
   weight + lighting across scene, symbols/tiles, frame, dialogs, buttons,
   HUD, type. Refinish or replace whichever assets break it (dialogs and
   panel first). No flat solid-colour cards anywhere.
3. **Designed dialogs + errors.** Intro, rules/paytable, buy/mode confirm,
   insufficient balance, play-rejected, load-error all as themed scene cards
   with host art, ≥44px controls, English only. Settings menu in bundle:
   music/SFX separate toggles + mute, persisted.
4. **Idle life.** Falling snow, twinkling garland, moon/aurora drift, host
   breathing/blink loop in both games. Screen never static.
5. **Store pack.** Composed tile key art (host large + logo + one feature
   tease, readable at thumbnail), 4–6 screenshots of rebuilt best moments,
   icon/cover; copy hook rewritten (below). No submit without these files
   existing in the project.

## Santa Rocks
1. **Scene + host restage.** Layered North Pole scene full-frame (far village/
   aurora, mid rooftops/trees, foreground snow/garland); board set into a
   themed frame (carved wood/gingerbread with snow cap + lights); Santa host
   large at board side (≥60% board height, uncropped, never over symbols)
   with rigged poses: idle wave/breathe, spin watch, win celebrate, scatter
   anticipation lean-in, big-win laugh, FS state. Logo at hero size in scene,
   HUD integrated as scene plaques.
2. **Symbol finish + hierarchy.** Keep silhouettes, refinish to one painted
   style; premium (tree/gift/reindeer) visibly richer than lows; scatter =
   big Santa face breaking out of gold circle, most decorated object on
   screen; orbs = glowing star orbs by tier with value badge firm top-right
   outside the orb art, scaled by value (1000x orb physically biggest).
3. **Spin/tumble feel.** No empty-board beat: symbols travel with weight,
   staggered column landing, firm settle (no bounce/squash/blur), tumble
   removal = pop + gravity refill in order; anticipation state visual
   (frame glow, remaining columns lit, scatter pulse, host lean, riser);
   win = winners pop with own short animation, non-winners dim, amount
   counts up centre without covering winners. Speed button one-tap
   Normal→Quick→Turbo, all modes crisp.
4. **Feature theatre.** Congrats = full-scene celebration (host centre,
   fireworks/snow burst); FS = scene mood change (dusk-red sky, lit windows,
   host outfit/state change), global multiplier as growing scene furniture
   (star meter on frame pillar) never overlapping banner; orb flight from
   host/cell to meter with impact + chime scaled by value; 1000x = dedicated
   beat (slow-mo glow, EPIC MULTIPLIER title unclipped, host reaction);
   tier celebrations escalate in staging (not just word/colour): NICE small,
   BIG/SUPER particles+host, EPIC/MAX full-screen + coin/gift rain; feature
   end summary card with total. Fix all clipping (tier word, scatter, banner).
5. **Audio production pass.** Re-arrange Jingle Bells as produced track
   (layered instrumentation, intro/verse variation, ≥60s before exact repeat
   or through-composed loop), distinct FS arrangement (tempo/energy/key
   change, not gain crossfade); recorded or high-quality sampled instrument
   layer over synth models; Santa voice set (ho-ho-ho variants, big-win line,
   FS line) — human-recorded or convincingly produced, not single formant
   laugh; rebalance UI clicks audible on phone speaker; keep ducking/mute.
6. **Store.** Hook: character + tension in two sentences (Santa, orbs to
   1000x, 50,000x) vs Secret Santa neighbour; screenshots: base scene+host,
   anticipation, FS scene with meter, 1000x orb, MAX WIN; tile key art.

## Chimney Climb (includes user direction verbatim)
1. **User direction, exactly:** symbols BIGGER; buttons SMALLER with full
   text visible at 364px (no truncated labels anywhere — HUD, mode tabs,
   cash-out, intro chips); tiles = CHRISTMAS TREE, click reveals CHIMNEY
   (safe/climb) or BOMB (bust, replaces coal); reveal animation tree →
   chimney/bomb with sound; rules/store wording tree/chimney/bomb, English,
   byte-identical bundle↔store; math unchanged.
2. **Make it a chimney.** Vertical rooftop scene full-frame: brick chimney
   tower as the board itself (10 floors = chimney courses/rooftop levels,
   garland + lights, snow cap, warm glow from top), village/aurora behind,
   foreground roof tiles/snow. Trees sit in chimney openings/niches, big
   enough to tap and read (live row largest). Multiplier column integrated
   as thermometer/lights up the chimney side, danger zone glowing. Santa
   large beside chimney, climbs one floor per safe pick (position = progress),
   reacts on bust/cash-out/rooftop. Board fits 364x720 whole — no clipped
   floors, no clipped HUD.
3. **Reveal + ladder theatre.** Tree shake/snow puff → chimney pop with warm
   glow + climb step + multiplier count/pulse; bomb = soot burst, shake,
   Santa recoil, full-screen bust beat unmistakably opposite to cash-out;
   cash-out button themed, grows/pulses with multiplier, danger state near
   top; cash-out celebrations tiered by multiplier (small bank ≠ 95x ≠
   rooftop 9,289x: escalating particles, Santa celebration, rooftop scene
   payoff with sleigh/gifts). One result text, not duplicated. Mode identity
   in scene (accent/lighting per mode), mode select as designed cards.
4. **Own audio identity.** Dedicated music loop (not Santa Rocks'), tree
   rustle/pick, chimney puff/glow chime rising by floor, bomb thud+soot,
   cash-out cha-ching tiered, rooftop fanfare, Santa voice lines; remove
   unmapped files. Bust must never sound like a UI error.
5. **Store.** Rewrite sack/coal → tree/chimney/bomb everywhere; category
   fixed; claims match rebuilt scene; screenshots: tower scene, reveal,
   bust, big cash-out, rooftop; tile key art (Santa + chimney + bomb/tree).

## What flat illustration cannot fix — direction-change flags
- **Host performance:** Gates Zeus is a 3D animated character (hover, glowing
  eyes, gestures, laugh). Flat static Santa, however large, will not match
  that. Within flat direction the ceiling is a rigged 2.5D painted host
  (layered parts: breathe, blink, wave, lean, celebrate, recoil poses +
  particle theatre). That can plausibly pass House Studio review (Barbara
  Bang/BAD CAT are not Gates), but if Dion's bar is literally Gates, the
  direction must change to Spine-style rigged animation or 3D-rendered
  sprite host. Get a still mockup + host rig test approved by user before
  full rebuild (skill alternative), since this is the biggest cost item.
- **Symbol win animation:** per-symbol bespoke win cycles (Engine norm) need
  sprite/rig work per symbol, not CSS pop. Budget it or accept simpler pop+
  glow as a known gap.
- **Music:** synth-model-only production has a ceiling; produced arrangement
  needs sampled/recorded layers and a human Santa voice. No code fix.
- **SDK panel:** if the panel cannot be restyled/shrunk via SDK hooks, the
  40% stock slab caps polish below bar regardless of art. Verify first;
  possible direction change = custom frontend (BAD CAT reference) if SDK
  allows.

## Re-audit criteria (Phase 2 exit)
Recapture same moments (intro, idle 390+364, spin/pick frames, anticipation/
reveal, win tiers, feature/rooftop, bust, errors, store pack) and re-audit
per area; every area PASS required. Then deploy demos and STOP for user check
per submit gate — no upload/store/submit until user approves in chat.
