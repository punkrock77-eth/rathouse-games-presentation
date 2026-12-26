# BUILD LOG — Santa Rocks v3.0.0

Dibangun 1 Des 2026 (subagent) atas perintah parent agent, dari spesifikasi
user yang sudah diputuskan di chat "Building game". Folder BARU
`~/workspace/games/santa-rocks-v3/` — v2 (`../fair-slot/`) dan bundle House
(`../house-engine-draft/`) TIDAK disentuh. Belum di-push ke GitHub.

## Keputusan desain (sesuai spesifikasi user)

1. **Grid 6×5 pays-anywhere** ala Sweet Bonanza / Gates of Olympus /
   Bunana 1K. Menang 8+ simbol sama di mana saja; tier 8–9 / 10–11 / 12+.
2. **Tumble**: simbol menang hilang, sel kosong diisi draw baru, ulang
   sampai tidak ada yang menang. Scatter & multiplier TIDAK pernah
   ikut tumble (persist sepanjang spin sequence).
3. **Scatter = Santa**, 3+ di grid akhir = 10 Free Spin; retrigger 3+ = +5.
4. **Multiplier = bintang (star orb)**, model Gates: nilai random 2x–500x.
   Base game: jumlah orb dalam satu spin mengalikan total menang spin itu.
   Free Spin: jumlah orb tiap spin DITAMBAH ke total multiplier yang
   bertahan sepanjang ronde.
5. **Tanpa wild.** Opsi wild ala Mahjong Ways (simbol emas menang jadi wild
   di tumble berikut) DITUNDA — tidak diimplementasikan.
6. **Max win 50.000x** (hard cap per spin / per ronde FS).
7. **RTP target ~96,8%** (96,5–97,0%). FS target ~1 dari 200–400 spin.
8. **Art**: flat vector dari v2, DISALIN ke `assets/` (bukan referensi
   silang). `wild.png` v2 dipakai ulang sebagai `star.png` (multiplier
   orb, bukan wild).
9. **Provably fair**: pola v2 (HMAC-SHA256, server seed 256-bit, komitmen
   SHA-256), diadaptasi: draw per sel (bukan per reel), urutan draw tetap
   (row-major; sel bintang memakai 1 draw ekstra untuk nilainya).
10. **Audio**: Jingle Bells (public domain 1857) disintesis WebAudio
    sendiri; JANGAN download rekaman; JANGAN "Jingle Bell Rock" (1957).
    Suara "Ho ho ho!" TIDAK dibuat — placeholder jelas di `audio.js`.
11. **UI demo bahasa Inggris** (untuk submit internasional). README/BUILD_LOG
    boleh Indonesia.

## Riwayat kalibrasi math (verify-rtp.py, seed 12345)

Model: tiap sel independen dari bobot (per 10.000). Sim Monte Carlo
vectorised (numpy, chunk 100k), tumble + multiplier + FS + retrigger +
cap 50.000x. Probe FS-only terpisah untuk peluang cap.

| Ronde | Perubahan | RTP | Dekomposisi (base / mult / FS) | Hit | FS |
|---|---|---|---|---|---|
| 1 (quick 200k) | Paytable awal (TREE 10/25/50 dst), orb w=20, EV 6,07x | **145,22%** ±2,9pp | 91,44 / 42,29 / 11,49 | 29,9% | 1/285 |
| 2 (quick 200k) | Paytable ×~0,67 (TREE 7/17/33 dst) | **97,39%** ±2,9pp | 61,40 / 28,26 / 7,73 | 29,9% | 1/285 |
| 2b (full 2M) | (sama, run penuh) | **95,76%** ±0,53pp | 61,95 / 26,96 / 6,85 | 30,0% | 1/279 |
| 3 (full 2M) | Tier 8–9 naik ~1,5% (TREE 7→7,1 dst) | **96,96%** ±0,54pp ✅ | 62,72 / 27,30 / 6,93 | 30,0% | 1/279 |

Pelajaran: tumble chain menyumbang jauh lebih besar dari perkiraan awal
(base EV awal 91% vs perkiraan ~55%) — tiap ronde tumble mengevaluasi
ulang SEMUA simbol, jadi kemenangan berantai sering terjadi. Quick run
(200k) terlalu noisy (SE ~3pp) untuk kalibrasi halus; run penuh 2M
(SE ~0,5pp) yang dipakai untuk keputusan akhir.

**Hasil akhir (2M spin, seed 12345): RTP 96,96% ± 0,54pp.**
RTP sebenarnya diperkirakan 96,96% ± 0,54pp (1 SE). FS: 1/279, rata-rata
ronde 19,37x (median 7,75x), total multiplier akhir rata-rata 4,04x.
Max win terlihat 3.775x (base) / 6.090x (FS probe). Cap 50.000x: 0 kena
dari 2M spin + 50.000 ronde FS → peluang < ~1 dari 14 jt spin
(batas 95% ~1 dari 4,7 jt). Dekomposisi jujur: game ini base-game-heavy
(62,7% base + 27,3% multiplier base, FS 6,9%) — FS-nya seru (rata-rata
~19x, ekor sampai ribuan x) tapi bukan penyumbang RTP utama; itu sifat
alami mekanik Gates-style dengan trigger 1/279.

## Verifikasi yang dijalankan (semua lolos)

- `verify-rtp.py --spins 2000000 --fs-rounds 50000 --batches 10` →
  **ALL CHECKS PASSED ✅** (RTP 96,96%, FS 1/279, hit 30,0%, max ≤50.000x,
  FS round 19,4x, cap reachable in principle).
- `tests/test-replay.js` (Node) vs Python `[3b]`: HMAC replay IDENTIK —
  2 vektor (cell draws, mult draws, initial grid, drawsUsed, baseWin,
  scat, multSum, spinWin). Sempat terlihat beda baseWin (2,5 vs 1,52)
  karena replay Python lama masih memakai paytable ronde 1; setelah
  paytable final, keduanya 1,52x — cocok.
- `tests/test-app.js`: evaluateGrid (hand grid 12,1x cocok) + 300 sekuens
  (baseWin = jumlah round win; spinWin = baseWin × mult, capped) +
  trigger ~1/300, orb 6% — OK.
- `tests/test-play.js`: end-to-end 5 spin di Node (DOM stub) — saldo
  bergerak benar, nonce + history benar, verify riwayat recompute cocok.
- Screenshot demo (chrome-headless-shell, 480×1500): grid 6×5 tampil
  dengan art flat vector (bukan emoji), panel gelap, background salju,
  hero Santa, stats lengkap — `preview-v3.png`.

## Yang belum selesai / butuh keputusan

1. **Suara "Ho ho ho!"** — placeholder di `audio.js` (`playHoHo()` + TODO).
   Butuh file suara asli `assets/ho-ho-ho.mp3` (rekam / beli lisensi),
   lalu ganti isi fungsi. Jangan generate suara Santa palsu.
2. **Deploy demo web** — belum di-deploy. Opsi gratis: GitHub Pages
   (repo `punkrock77-eth`, perlu push) atau Vercel (drag-and-drop folder
   statis). Butuh keputusan/persetujuan user sebelum publish.
3. **Submit House Studio** — v3 BELUM dalam format bundle House Engine.
   v2 yang sedang di-review jangan diganggu. Kalau v3 mau disubmit, perlu
   convert ke SDK House Engine (bundle math + store) + verify ulang +
   review baru. Juga: semua teks v3 SUDAH bahasa Inggris (aturan House:
   jangan ada bahasa Indonesia di submisi).
4. **Peran bintang di paytable modal** — bintang tidak ada di paytable
   reguler (benar: dia orb multiplier, bukan simbol bayar). Sudah
   dijelaskan di modal sebagai baris terpisah.
5. **RTP adalah estimasi Monte Carlo** (±0,54pp SE), bukan enumerasi eksak
   seperti v2 (yang mustahil: 10^30 grid). Kalau butuh presisi lebih,
   jalankan `--spins 10000000` (SE ~0,24pp, ~15 menit).
6. **Tidak ada animasi tumble "jatuh" sungguhan** — sel yang menang
   mengecil + fade lalu grid baru muncul (CSS transition). Cukup untuk
   demo; animasi jatuh per-sel bisa ditambah nanti.
7. **Auto-play** berhenti saat Free Spin (FS auto-play sendiri) dan saat
   kredit habis. Tidak ada batas stop-loss / stop-win — bisa ditambah
   kalau diminta.

## 1 Des 2026 (malam) — Template Royalty of Olympus + Ante Bet + spin per-reel

User kirim screenshot Royalty of Olympus + kotak merah di konsol lama:
"persis sama templatenya semua", "buang semua yg ga perlu". Lalu protes
kecepatan: "Normal spin dan turbo masih sama aja" — benar: versi lama
grid muncul sekaligus di kedua mode, bedanya cuma timer tersembunyi.

- **Template baru (index.html + style.css):** hero Santa di atas atap
  kuil + banner judul emas "SANTA ROCKS" di pita biru; grid 6x5 simbol
  medali bundar berbingkai emas di sel biru gelap + label SCATTER di sel
  Santa; scene kuil di bawah grid (pilar batu + ivy, banner merah tengah
  + ⭐, garland); kontrol: baris 1 [👑 ANTE BET] [SPIN bundar besar biru
  gelap + ↻ emas] [💎 BUY BONUS], baris 2 [☰ MENU] [⚙ SETTINGS]
  [⟳ AUTO] [⏩ TURBO], status bar [💳 BALANCE | BET ▾] + footer jam
  live. Konsol hijau lama, top banner, tombol speaker/info, stepper bet,
  strip status lama DIBUANG. Screenshot 420px & 360px (chrome-headless-
  shell, file://): semua muat, tidak ada yang kepotong —
  `preview-template-420.png`.
- **Spin per-reel (app.js `renderGridStaggered` + `renderColumn`):**
  Normal = kolom berhenti satu per satu kiri→kanan (stagger ~110ms/
  kolom), Turbo = hampir bersamaan (~12ms/kolom). Sel yang tidak berubah
  (SCAT/MULT persisten) tidak re-bounce. Skip (tap SPIN saat spin)
  tetap langsung ke grid akhir. Diukur `tests/test-speed.js` (SPEED
  TEST OK): Normal no-win 1715ms, kolom berhenti 357/468/580/682/792/
  904ms; Turbo no-win 424ms, kolom 92/102/113/122/132/142ms; tumble
  3 grid Normal 4819ms vs 7 grid Turbo 2822ms.
- **Ante Bet (beneran, bukan tombol mati):** total bet 1,25x
  (`totalBet()`), `anteCellWeights` SCAT 160 / SOCK 1420 (math.js),
  `fairness.js` + `verify-rtp.py --ante` dukung ante (draw stream sama,
  cuma tabel bobot yang ganti; history mencatat flag ante, verify replay
  pakai tabel ante; checkbox Ante di verify manual). Buy Bonus mati saat
  Ante ON (aturan Gates), toggle dikunci saat spin/FS, FS dibayar pakai
  total bet spin pemicu (`state.fsBet`). Kalibrasi: SCAT 180 → RTP/total
  bet 108,4% (terlalu tinggi); sweep 120/140/160 → 160 dipilih
  (100k spin: 97,84%). Full 2M spin (seed 12345, ALL CHECKS PASSED):
  **RTP per total bet 96,49% ± 0,56pp**, base 47,43% + mult extra
  19,97% + FS 29,09%, hit 28,59%, trigger FS ~1 dari 59 (33.874
  trigger), ronde FS rata-rata 21,47x (median 8,14x), mult akhir FS
  4,42x, max win terlihat 3555x, cap 0 kena. Angka lengkap di
  `math.js` ("verified.ante") + README.
- **Rules tab** diperbarui dengan angka Ante terukur (RTP 96,49%,
  trigger 1 dari 59). Pesan tengah "4X 🎅 WINS FREE SPINS" diperbaiki
  jadi "3X 🎅 WINS FREE SPINS" (trigger kita 3+, bukan 4).
- **Tests:** test-app, test-play, test-replay, test-buy-flow OK +
  `tests/test-ante.js` baru OK + `tests/test-speed.js` baru OK.
- **Deploy:** https://santa-rocks-v3-deploy.vercel.app (20:20 WIB,
  marker live terverifikasi: anteBtn, scene-banner, control-row-1,
  renderGridStaggered, totalBet; elemen lama 0).

## 2 Des 2026 ~01:10 WIB — Multiplier lebih sering di base game + RTP 97,65%
- **Permintaan user:** multiplier (orb bintang) harus bisa keluar di luar
  Free Spin biar lebih seru, dan RTP dinaikin ke 97,65%.
- **Fakta yang diluruskan:** multiplier SUDAH bisa keluar di base game
  sejak awal (bobot MULT 20, kontribusi 27,30% dari RTP, orb di ~1 dari
  15 spin) — tapi jarang + badge ×N-nya kecil (0,62rem) jadi user tidak
  menyadarinya. Di ronde ini badge dibesarkan, sel orb diberi glow
  magenta, dan pesan menang menampilkan baris "⭐ MULTIPLIER ×N".
- **Kecepatan (keluhan 00:29 WIB):** simbol lama "tiba-tiba jadi" karena
  animasi mendarat cuma geser 14px. Sekarang simbol JATUH dari atas sel
  (translateY -120%) ala Gates, kolom demi kolom. Normal ~1,8 dtk/spin,
  Turbo ~0,4 dtk (test-speed.js OK).
- **Kalibrasi RTP:** sweep MULT 25/30/40 (nilai orb lama) → RTP 105,8% /
  112,8% / 126,3% — orb terlalu kuat untuk sekadar digedein bobotnya.
  Solusi: MULT 20→32 (orb ~1 dari 10 spin) + nilai orb dirata-ratakan
  lebih kecil (mean 6,07x→4,29x; bobot nilai baru, 500x tetap mungkin).
  Full 2M spin (seed 12345): **RTP 97,41% ± 0,38pp** (target 97,65%,
  dalam 1 SE), base 62,19% + mult extra 27,57% + FS 7,65%, hit 29,74%,
  FS ~1 dari 274, ronde FS 20,94x, orb 10,40%, max win 1.920x, cap 0.
- **Ante Bet di-rekalibrasi** (SCAT 160→159, SOCK 1409): dua seed
  independen (12345 + 999) → **RTP per total bet 98,16% / 98,21%**
  (rata-rata 98,18%), FS ~1 dari 61, ronde FS 22,58x. SCAT 158
  dirata-rata dua seed cuma 96,80% (lebih jauh dari target), jadi 159
  dipakai meski 0,53pp di atas target — bobot harus bilangan bulat.
- **Dokumen:** `math.js` verified + verified.ante diperbarui, assertion
  verify-rtp.py jadi [97,0%–98,5%] (target 97,65%), README + Rules tab
  diperbarui dengan angka baru. Test baru `tests/test-mult-render.js`
  (badge ×N + baris MULTIPLIER di pesan menang) OK.
- **Deploy:** https://santa-rocks-v3-deploy.vercel.app (marker live
  terverifikasi: mult-cell, win-mult, cellLand -120%).
