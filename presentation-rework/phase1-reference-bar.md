# PHASE 1A — Live Reference Bar Study (House Studio polish rework)

Date: 7 Dec 2026 (WIB). Method: `browser.search` + `browser.open` text fetches only.
No login, no deposit, no account, no live browser. Context: Santa Rocks (slot) +
Chimney Climb (Originals mines) returned by reviewer Dion 7 Dec 2026 — whole
package art/animation/sound/polish not close to Housebets quality; math and
conformance PASS. This file defines the bar the rebuild must match, with evidence
and with explicit observation limits.

---

## 1. What the live shelf actually is (evidence)

Three different shelves sit next to each other in the Housebets lobby, and Dion's
"Housebets quality" verdict is made against all of them at once:

1. **Housebets Exclusives** — the dedicated collection page
   (https://www.housebets.com/games/housebets-exclusives). Text fetch returns only
   the heading + "Build your own game / Create slots and originals with House
   Studio" banner; the tile grid itself is JS-rendered and not readable as text.
   A third-party capture of the shelf (housebetcasinos.com, crawled 7 Dec 2026)
   lists **39 titles in shelf order**: 1–8 Farm Raid, Octo Feast, BAD CAT,
   Papis Pizzeria, Abyssal Glow, Pump Junkie, **Secret Santa: Degen Edition**,
   Exit Liquidity; then Fruit Fever, Wolf Street, Chain Reaction, four Hubie
   titles, WiseFellas, Lockpick, BONE WHEEL, Dojo Split, Sweet Fangs, Tied to the
   Mast, Counterweight, Candy Vault, Cases, Blacktide, GRANNY CYCLE, Lighthouse
   No. 13, Hubie's Hash Drop, Surge Core, Stormglass Station, Crossfire, Bear
   Pass, NO SPF, Streak Flip, Snowball Manor, VPN, Hubie Tiki Chop, Hubie's
   Coconut Catch, Overload. "House Studios" is the provider filter on that page.
2. **House Studios / House Engine games** (outside studios, human-reviewed):
   live 5 Nov 2026 with 3 games — Octo Feast (OCTO), BAD CAT (NYYA Studio),
   Pump Junkie (Casper Studio) — sorted by popularity in the menu
   (cryptocasinoreviews.io, updated 7 Dec 2026). Platform opened end of
   Oct 2026; RTP per bet 90–99%; server-drawn provably-fair outcomes; studios
   earn 10% GGR slots / 5% originals. Temple Lanterns is another live House
   Studios title (ladder/tower format — the closest live comparator for
   Chimney Climb's climb-and-cash-out shape).
3. **Engine.io shelf** (Stake Engine catalogue integrated into Housebets,
   launched 27 Oct 2026): ~90 titles from small studios including **Butter**,
   Uppercut, Valkyrie, Xposed; most listed at 96.7% RTP (FairGambling). Plus the
   general slot shelf where **Gates of Olympus 2500** is currently a featured
   "New release" ("Step into Olympus. Zeus awaits."). Lobby total ~3,819 games.

**Implication:** our two games will sit visually beside (a) 39 Exclusives tiles,
(b) Butter-grade Engine slots, and (c) Pragmatic's flagship. That adjacency — not
the House Studio readiness score — is the bar Dion applied.

## 2. Per-reference evidence table

| Reference | What is publicly evidenced | Art / presentation evidence | RTP / features claimed | Source |
|---|---|---|---|---|
| **Secret Santa: Degen Edition** (Christmas, RAKETA per brief) | Shelf position 7 of 39 on Exclusives. No indexed game page, review, video, screenshot description, RTP or feature list found in public search (multiple query variants, 7 Dec 2026). | **Not observable** without login: tile art, in-game scene, symbols, animation, sound all behind the JS lobby/login. Only the title/positioning is proven: a degen-humour Christmas slot is the direct seasonal neighbour Santa Rocks must not look cheap beside. | Unknown publicly. House Engine range 90–99% per bet applies if it is an Engine title. | housebetcasinos.com/exclusives; housebets.com/games/housebets-exclusives |
| **BAD CAT** (NYYA Studio) | Live 5 Nov 2026; House Studio docs name it **the reference custom frontend**: "BAD CAT (four games, a lobby, skins, music) is the reference" and "a full custom frontend ported as a studio would." Store description (public): "A cheeky cat runs four quick games against you: Coin, Rock Paper Scissors, Dice and Triple Trouble. Pick a game, set your bet and try to outplay the cat." | Character-led (cheeky cat host), own lobby, skins, music — i.e. the platform's own example of "finished" is a hosted character + multiple views + cosmetic layer + composed music, not a bare panel. Tile/in-game art not text-observable; no gameplay video found publicly. | Not on public page. Engine range 90–99%. | housestudio.dev/docs §1, §7; housebets.com/games/housebets-engine-bad-cat |
| **Octo Feast** (OCTO) | Live 5 Nov 2026, first-listed of the 3 launch House Studios games (popularity sort); appears in public Live Bets feed (real stakes). No public description/RTP/video found. | Not observable publicly beyond title + popularity position. | Unknown; 90–99% range. | cryptocasinoreviews.io/housebets |
| **Pump Junkie** (Casper Studio) | Live 5 Nov 2026 on Housebets; same title/studio also in Stake Engine public tables: 96.50% RTP, 25,000× max win, ~7.4% of base rounds in profit. | Degen/crypto-pump theme naming matches shelf neighbours (Exit Liquidity, Wolf Street, Hubie's Rug Run) — the shelf's house style is meme-degen character/theme branding. In-game art not text-observable. | 96.50% RTP, 25,000× (Engine table). | breakoutlobby.com demo listings; cryptocasinoreviews.io |
| **Farm Raid** | Shelf position 1 of 39 (top-left, most prominent tile). No public description/RTP/video found. | Not observable publicly. Position alone proves: the first thing a player sees on Exclusives is a fully themed character/world tile, and our tile is auto-made by Housebets from our own art "in the style of every tile on the site" — weak source art = weak tile. | Unknown. | housebetcasinos.com/exclusives; housestudio.dev/docs |
| **Temple Lanterns** (House Studios) | Public store description: "Climb a stone temple at night, one lantern at a time. Each floor, tap a lantern to step up: a lit lantern takes you higher, a dark one ends the round. Cash…" | Scene-first framing (night temple), one clear verb loop, cash-out tension — the ladder/mines comparator for Chimney Climb: environment + per-step reveal + cash-out, sold in two sentences. | Not on public page. | housebets.com/games/housebets-engine-temple-lanterns |
| **House Studio docs — readiness score** | 100 pts: Looks finished 20 (scene/texture background <40% one colour, ≥12 colours; ≥6 own pictures over >40% screen; movement bet→result; shipped font + ≥3 colour families), Clear result 15 (paid amount as text in player currency, ≥24px/6% near centre, ≥1.5s, 4.5:1 contrast, win≠loss screen), Controls part of game 15 (own controls or panel restyled ≥2 ways — stock panel scores 0; palette-matched; Bet ≥44px), Rules screen 10, Intro popup 10, Sound+mute 10 (≥−30 dBFS peak, ≥4 different sounds win+loss, mute holds), Phone layout 10 (364px: text ≥11px, fills ≥75% frame, controls ≥44px, no overlap), Rules+store 10. Review checklist: maths vs rules/screen, rules every language, phone+desktop play, **sound**, error recovery, owned content, nothing aimed at children, honest store page. FAQ: review checks "the game plays as the rules say, **the art and words are fit for the site**, … store page complete." | This is the **floor**, and Santa Rocks v6/Chimney v2 passed conformance/readiness yet were returned — proof the human bar sits **above** the scored floor. A stock-looking panel, flat background or synth-placeholder sound can score points and still fail Dion. | RTP 90–99% per bet; store page shows RTP range, hit rate, largest multiplier, volatility. | housestudio.dev/docs §6.1, §8; housestudio.io/faq |
| **Barbara Bang — Royalty of Olympus / Xmas** | 6×5 pay-anywhere, cascades, multiplier orbs 2×–1,000× on laurel wreaths, persistent global multiplier in free spins, 4+ Zeus scatters; RTP 96% (Xmas 96–96.28%), max win 15,000×. "3D Animation" listed as a feature. Cautionary review: Xmas edition criticised where Greek symbols merely had Santa hats pasted on — "two different asset packs forced together," basic graphics/animation vs premium slots, jingle-vs-orchestral sound that "doesn't work." | Mobile-first studio hallmark: **large symbols, touch-friendly controls, fast load, bonus triggers that communicate through animation+sound without a manual**; generous buttons, one-tap paytable. Lesson both ways: clarity/legibility is the template; reskin-with-hats is exactly what reviewers punish. | 96% RTP; cascades, multipliers, bonus buy, free spins. | slotsmate, vegasslotsonline, slotranker, slottomat (Xmas critique), satoshihero studio profile, timelesstech |
| **Barbara Bang — Wonder Christmas** | 5×4, 20 paylines, RTP 95.94%, high volatility, max ~1,260×; Surprise feature throws wild gift boxes onto reels; Santa scatter on reels 1/3/5 → 15 free spins with 100 extra wilds; turbo/autoplay/bonus buy. | Scene: snow drifting over dark-blue night, holly garland round a **red wooden frame**, gift + bauble tree flanking the reels; warm cartoon symbols (snow globe, stocking, gingerbread, bell) over dressed-down royals; golden light strings top/bottom of frame. Praised: "high-class graphics, smooth and beautiful animations, festive music… attention to detail in technical panel and main menu." Criticised (other review): clean/cheerful but generic symbols, MIDI-style carol loop that repeats, "lacks polish and unique artistic flair of top-tier studios… feels safe." | 95.94% (91.99% via buy). | fruityslots, slotcatalog, slottomat |
| **Butter — Bunana 1K** | 6×5 pay-anywhere (8+), cascades, Bronze/Silver/Gold **bomb meters** that build across free spins/Full Tilt and convert hits to multipliers; 8 feature modes; RTP 96.70%, very high volatility, max 100,000×; intro screen + base-game presentation documented with screenshots on review pages; free demo publicly playable. | **Candy jungle**: monkey host, glossy fruit/lollipops, tropical foliage; glossy bomb icons beside grid; "interface keeps everything clear, named features feel built into the theme rather than pasted on… visual identity matters." Meters are visible progression furniture, not hidden math. | 96.70%, 100,000×, buys to 500×+. | bonustiime.com/slots/all-slots/bunana-1k; whichcasino |
| **Butter — Da Elfs** (Christmas) | 7×7 cluster pays; Northern Lights transform winning-cluster cells into coins/elves; elves act in reading order (double/collect/redistribute); 6 buy modes (100×–1,000×/spin Full Screen); RTP 96.70%, high volatility, max 50,000×; intro screen documented; demo public. | **Snowy village, cartoon elves, wooden cabins**, colourful symbols; the festive art has a mechanical job — board fills with coins+elves after Northern Lights, "practical role instead of background dressing." Direct Christmas-slot comparator for Santa Rocks' feature presentation. | 96.70%, 50,000×. | bonustiime.com/slots/all-slots/da-elfs; circus.fyi |
| **Gates of Olympus / 2500** (Pragmatic) | 6×5 scatter-pays, tumbles, winged multiplier orbs (2×–500×; 2500: to 2,500×), Zeus scatter 4+ → 15 free spins with cumulative global multiplier; RTP 96.50% (2500: 96.52%), max 5,000× (2500: 25,000×). Featured new release on Housebets lobby now. | **The presentation template**: enlarged grid, detailed vibrant symbols with subtle 3D render (crown/hourglass/ring/goblet + 5 gems), palace scene with pillars, flaming torches, constantly moving clouds; **Zeus host standing right of grid, hovering/breathing idle, glowing eyes, reacts to big wins with celebratory gestures/laugh, summons orbs**; bonus changes scene mood (burning red sky, coin piles, multiplier counter on lightning-crowned pillar). Audio: grand orchestral+choral score, satisfying reel-stop clacks, lightning crash per tumble, magical chime on orb landing, brass fanfare into free spins, thunderous voiced exclamations on big wins. Mobile-first: thumb-ergonomic spin, crisp tumbles on mid-range Android, effects optimised for turbo. | 96.50–96.52%. | cryptomaniaks, betfm (demo played 2 Dec 2026), slotrates, igamingtoday, vistagamble |
| **Stake Engine review bar** (the Engine.io shelf's gate; Butter titles passed it) | Three reviewers score art, animation, originality, gameplay depth, bonus features, interface, sound, polish. Published quality risks: **generic/AI-looking art; inconsistent visual design (symbols/background/interface not one style); weak animation (unfinished, doesn't explain what happened); missing engaging features; shallow gameplay.** "Presentation carries most of the weight… a game that is correct but looks rushed is rated as rushed." Approved-game production norm: logo, symbols, characters, backgrounds, win titles; looping character idles + win reactions on transparency; each high symbol its own win animation. | This is the closest published analogue to Dion's whole-package verdict and the standard our Engine-shelf neighbours already meet. | Engine RTP band ~96.0–96.7% typical. | arcabo.games/guides/engine-review; redage.dev; cryptoslotguide; slotwp.com |

## 3. The bar, per area — concrete observable criteria

A criterion is only listed if a reviewer can see/hear it in a capture or a play
session. "Pass" = all criteria in the area demonstrably met in captures/clips at
phone size (364px) and desktop, base game + feature.

### 3.1 Art
- **One visual system:** symbols, background, frame, panels, dialogs, buttons and
  typography all drawn in one style with one outline weight and one lighting
  model. No pasted-on seasonal props on mismatched assets (the Royalty Xmas
  failure), no generic/AI-looking symbols that could belong to any game.
- **Layered scene, not a backdrop:** minimum three depth planes (far environment
  / mid props or architecture / foreground frame or host), with the reel/board
  area integrated into the scene (framed by themed material — wood, stone,
  gingerbread, temple stone), not floating on a flat colour or gradient.
- **Character host present and large:** Santa (slot) and the chimney/rooftop
  world (mines) have a host figure at Gates-Zeus scale relative to the grid —
  readable silhouette, face, costume detail — not a small icon in a corner.
  BAD CAT (cat host + lobby + skins) is the platform's own reference for this.
- **Symbols big, glossy/rendered-or-painted finish, instant read:** each symbol
  identifiable at phone size in <1s, distinct silhouette + colour per symbol,
  premium symbols visibly richer than lows; scatter/wild/multiplier orbs are the
  most decorated objects on screen (Santa face breaking out of its circle;
  orb value firm at top-right, never covering the symbol).
- **Shipped display typography** for title, win tiers, dialogs and numbers —
  themed, outlined/shadowed, never default system font for hero text.
- **Tile-grade key art exists in the bundle:** Housebets builds the lobby tile
  from our art; the source composition (host + title + one feature tease) must
  read at thumbnail size beside Farm Raid / Secret Santa: Degen Edition.

### 3.2 Animation
- **Idle life everywhere:** host breathing/blinking/gesturing loop, ambient
  scene motion (snow, clouds, torch/lantern flicker, lights twinkle) — the
  screen is never a still image while waiting (Gates: moving clouds, hovering
  Zeus).
- **Spin/reveal feel with weight:** controlled travel, staggered landing order,
  firm settle — no excessive bounce, squash, blur or "mental-mental" wobble;
  anticipation state when a scatter/feature is one away (symbol pulse, frame
  glow, host lean-in, audio riser).
- **Win presentation explains itself:** winning symbols pop/glow with their own
  short win animation (high symbols individually), non-winners dim, amount
  counts up as currency text near centre ≥1.5s; cascade/tumble removal and
  refill reads as gravity, in order, every speed mode (Normal/Quick/Turbo).
- **Feature theatre:** scatter landing, bonus intro dialog, scene mood change
  in free spins (palette/sky/host state change like Gates' red sky), multiplier
  orb flight/landing with impact, global multiplier counter visibly growing,
  win-tier celebrations escalate (NICE→BIG→SUPER→EPIC→MAX WIN) with distinct
  animation + particles + host reaction per tier; big-orb moment (≥100×) gets
  its own beat.
- **Mines ladder theatre (Chimney Climb):** each reveal animates (tile flip/
  chimney puff, soot burst on bust, glow + climb motion on survive), next-step
  multiplier/cash-out value updates with a count/pulse, bust and cash-out have
  opposite, unmistakable full-screen beats; cash-out button state changes are
  animated, never ambiguous.
- **No clipping, no pop-in:** badges/numbers never clipped by pop animations;
  dialogs scale/fade in with easing; nothing teleports.

### 3.3 Sound
- **Composed music, not placeholder synth:** a produced loop in-theme (own
  Jingle Bells arrangement for Santa Rocks — public-domain melody, our recording/
  synth production; no third-party recording, no "Jingle Bell Rock"), plus a
  distinct, more intense feature/free-spins loop. MIDI-carol repetitiveness is
  the documented failure mode — arrangement must have instrumentation layers.
- **Full SFX set, ≥4 distinct sounds is the floor, not the bar:** button tap,
  spin start, reel travel/stops (per-reel clacks), symbol landing, win sting
  per tier, cascade crash, scatter anticipation + landing, orb chime/impact
  scaled by value, bonus fanfare, count-up ticks, cash-out cha-ching, bust
  thud/soot, error/refusal. Host voice/character sounds (Santa "Ho ho ho!" on
  3+ scatters) where the character exists.
- **Levels and behaviour:** peak ≥−30 dBFS (docs floor) with music ducked under
  win stings; mute control labelled, holds through rounds and taps, persists;
  sound starts only after first interaction, never blasts on load.

### 3.4 Polish / UX
- **Controls are part of the game:** own themed panel (stock SDK panel
  unstyled = 0/15 and reads as prototype); palette-matched; Bet/Spin/Cash-out
  ≥44px, thumb-reachable, dominant visual weight; balance always visible in
  player currency inside the game; bet amount, win amount, multiplier state
  readable at 364px with no text <11px, no overlap, game fills ≥75% of frame.
- **Dialogs are designed objects:** intro popup (how to play/win in a few lines,
  feature-led, themed frame, one-tap ≥44px close), rules/paytable screen
  (every bet/feature/symbol/button in plain words, max win in correct units,
  opens from both site Rules button and own button, closes by button + Escape),
  bonus-buy confirm, insufficient-balance and error/recovery states — all in
  the same art system, English only.
- **Result clarity:** win vs loss screens differ unmistakably; paid amount as
  currency text (multiplier alone never counts); loss never dressed as a win.
- **Performance:** first paint fast (staged loading, WebP/Opus-class assets),
  60fps-class motion on mid-range phone, turbo mode stays crisp, no freeze on
  tab-return/clock jumps, every press after the first round plays.

### 3.5 Store page
- **Feature-led copy, two-sentence hook first** (BAD CAT / Temple Lanterns
  pattern: character/world + verb loop + tension), then features with exact
  numbers that match the verified math (RTP range, hit rate, largest
  multiplier, volatility are shown by the platform — our text must agree).
- **Accurate tags + description, English only**, screenshots/media showing the
  current version's best moments (host, feature, big multiplier), honest claims
  only — every advertised multiplier/feature exists in the pack.
- **Name/title treatment** consistent with tile art and in-game logo.

## 4. Honest observation limits

- **Cannot be observed without login/live browser:** tile artwork, in-game
  scene/symbols/UI, animation and sound of every Exclusives title — including
  Secret Santa: Degen Edition, Farm Raid, Octo Feast and BAD CAT in play. The
  catalogue and game pages are JS-rendered; text fetch returns headings,
  banners and store descriptions only. One lobby screenshot existed on a review
  site; its image file could not be text-fetched, so only its caption/alt text
  is evidence.
- **No public gameplay video, review or screenshot set was found** for Secret
  Santa: Degen Edition or BAD CAT (searched title, studio and platform
  variants). Their RTP/features/art style are therefore **unknown**, not
  assumed. RAKETA as Secret Santa's studio comes from the brief, not from a
  public source found in this pass.
- **What tiles/store/docs/video-adjacent evidence does prove:** shelf
  composition and ordering (39 titles, seasonal degen neighbour at position 7),
  store-copy structure (two-sentence character+loop hook), the platform's own
  reference frontend (BAD CAT: lobby, skins, music, host), the scored readiness
  floor and review checklist, and — via Butter/Barbara Bang/Gates reviews and
  public demos — the in-game presentation standard of the titles our games
  will sit beside.
- Review-site prose (BonusTiime, fruityslots, betfm, etc.) is secondary
  evidence: useful for scene/symbol/audio description, not a substitute for
  capturing reference play. Before resubmission, capture frames/clips of at
  least one live Exclusives title and one Butter/Gates title at the same
  viewport as our games (needs the user's logged-in browser or a demo) and
  re-audit side by side.

## 5. Sources

- https://www.housebets.com/games/housebets-exclusives (catalogue; JS grid)
- https://housebetcasinos.com/exclusives/ (39-title shelf order capture)
- https://www.housebets.com/games/housebets-engine-bad-cat (store description)
- https://www.housebets.com/games/housebets-engine-temple-lanterns (store description)
- https://housestudio.dev/docs (BAD CAT reference, readiness §6.1, review §8)
- https://housestudio.io/faq (review scope, RTP/store display, asset guidance)
- https://cryptocasinoreviews.io/housebets/ (House Studios launch titles, lobby)
- https://www.fairgambling.com/news/housebets-house-studio-player-built-games
- https://www.fairgambling.com/news/housebets-engine-games-section (Butter et al., 96.7%)
- https://bonustiime.com/slots/all-slots/bunana-1k/
- https://bonustiime.com/slots/all-slots/da-elfs/
- https://www.whichcasino.com/games/slots/butter-slots-goes-bunanas-at-roobet-20261025-0003/
- https://fruityslots.com/slots/reviews/wonder-christmas/
- https://slotcatalog.com/en/slots/Wonder-Christmas
- https://www.slottomat.com/slot/wonder-christmas
- https://www.slottomat.com/slot/royalty-of-olympus-xmas (reskin critique)
- https://www.slotsmate.com/software/barbara-bang/royalty-of-olympus
- https://slotranker.com/barbara-bang/royalty-of-olympus-xmas
- https://old.satoshihero.com/games/providers/barbara-bang?page=3 (mobile-first hallmark)
- https://cryptomaniaks.com/gambling/crypto-casinos/slots/gates-of-olympus
- https://betfm.com/slots/gates-of-olympus-slot/ (demo played 2 Dec 2026)
- https://slotrates.com/slots/57-gods/9-gates-of-olympus
- https://www.igamingtoday.com/gates-of-olympus-2500-slot-review/
- https://vistagamble.com/demo-slot-games/pragmatic-play/gates-of-olympus-2500-pragmatic-play-slot-review-and-demo
- https://arcabo.games/guides/engine-review (Engine quality risks)
- https://redage.dev/devlog/how-to-publish-a-slot-on-stake-engine/ ("looks rushed is rated as rushed")
- https://cryptoslotguide.com/guides/what-is-stake-engine
- https://slotwp.com/products/custom-slot-game-development (approved-game art/animation norm)
