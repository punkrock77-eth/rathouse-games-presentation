> STALE / HISTORICAL (flagged 25 Dec 2026): this v3 README is not the
> submitted Santa Rocks v15 (returned by Dion 24 Dec 2026 for redraw/
> rework) and its math/text differ from submitted (e.g. 10 Free Spin here
> vs BUY BONUS 100x / 15 free spins in memory detail). Do not use for
> upload, store text, or claims. Source of truth:
> ~/memory/topics/house-studio-detail.md

# 🎅 Santa Rocks v3.0.0 — Christmas Pays-Anywhere Slot

Game slot **baru dari nol** (bukan update v2): grid **6×5 pays-anywhere**
ala Sweet Bonanza / Gates of Olympus / Bunana 1K. Menang kalau **8+ simbol
sama di mana saja**, ada **tumble**, **scatter Santa = 10 Free Spin**,
**multiplier bintang ala Gates (2x–500x)**, max win **50.000x**.
Tanpa wild. Art flat vector, musik Jingle Bells (public domain, synth
WebAudio). Demo web statis, bisa dimainkan di browser HP.

> v2 (`../fair-slot/`, 5×3 paylines) dan bundle House
> (`../house-engine-draft/`, sedang di-review) **tidak disentuh** oleh
> build ini. v3 tinggal di foldernya sendiri dan belum di-push ke mana pun.

## Cara main (demo)

Buka `index.html` langsung di browser (double-click), atau serve statis:

```bash
cd santa-rocks-v3
python3 -m http.server 8000
# buka http://localhost:8000 di browser HP/PC
```

- **SPIN** — putar. **Auto** — putar otomatis sampai dimatikan / kredit habis.
- **Bet** — 10 / 25 / 50 / 100. Saldo demo awal 1.000, tombol
  **Reset Demo Credits** isi ulang.
- **Paytable & Rules** — tabel bayar + aturan lengkap.
- **Sound** — musik Jingle Bells (loop) + sting saat scatter. Tombol mute.
- **Fairness panel** — komitmen SHA-256, client seed (bisa diubah), nonce,
  riwayat putaran + tombol Verify per putaran, dan verifikasi manual.

## Aturan main

| | |
|---|---|
| Grid | 6 kolom × 5 baris = 30 sel |
| Menang | 8+ simbol sama di mana saja → bayar per tier **8–9 / 10–11 / 12+** |
| Tumble | Simbol menang hilang, sel kosong diisi simbol baru; ulang sampai tidak ada yang menang. Scatter & bintang **tidak pernah** ikut tumble (tetap di grid). |
| Scatter 🎅 | 3+ Santa di grid akhir = **10 Free Spin**. Di Free Spin, 3+ Santa = **+5 spin** (retrigger). |
| Multiplier ⭐ | Setiap bintang membawa nilai random **2x–500x**. Nilai semua bintang dalam satu spin **dijumlahkan** dan mengalikan total menang spin itu. Di Free Spin, jumlah itu **ditambahkan ke total multiplier yang bertahan sepanjang ronde** — tiap putaran gratis menangnya dikali total multiplier itu. |
| Wild | **Tidak ada.** (Opsi wild ala Mahjong Ways ditunda.) |
| Max Win | **50.000x** taruhan — per spin (base game) dan per ronde (Free Spin). Ronde Free Spin langsung berakhir saat cap tercapai. |

### Paytable (kelipatan taruhan total)

| Simbol | 8–9 | 10–11 | 12+ |
|---|---|---|---|
| 🎄 Tree | 7.1 | 17 | 33 |
| 🎁 Gift | 3.05 | 8 | 17 |
| ⛄ Snowman | 2.03 | 5 | 10 |
| 🦌 Reindeer | 1.52 | 4 | 8 |
| 🍬 Candy Cane | 1.52 | 3.5 | 7 |
| 🔔 Bell | 1.02 | 2.5 | 5 |
| ❄️ Snowflake | 0.71 | 1.7 | 3.5 |
| 🧦 Stocking | 0.31 | 1 | 2 |

Bobot per sel (per 10.000): Santa 90, Bintang 20, Tree 700, Gift 900,
Snowman 1.100, Reindeer 1.250, Candy 1.450, Bell 1.500, Flake 1.500,
Stocking 1.490.

## Hasil simulasi (verify-rtp.py)

```bash
python3 verify-rtp.py            # 2.000.000 spin, 10 batch (default)
python3 verify-rtp.py --quick    # 200.000 spin, kalibrasi cepat
```

Hasil final (seed 12345, 2 jt spin; target desain 97,65% — terukur 97,41%, dalam 1 SE):

| Metrik | Hasil |
|---|---|
| **RTP** | **97,41% ± 0,38pp** (1 SE) — target desain 97,65% ✅ |
| Dekomposisi RTP | Base game 62,19% + extra multiplier base 27,57% + Free Spin 7,65% |
| Hit frequency | 29,74% |
| Free Spin | ~1 dari 274 spin (7.308 trigger dari 2 jt spin) |
| Rata-rata ronde FS | 20,94x (median 9,12x), rata-rata spins/ronde 10,18 |
| Rata-rata total multiplier akhir FS | 4,81x |
| Spin dengan orb bintang | 10,40% — orb keluar di base game, ~1 dari 10 spin (dulu 6,66%) |
| Max win terlihat | 1.920x (base), 6.859x (FS probe) |
| Cap 50.000x | **0 kena** dari 2.000.000 spin + 50.000 ronde FS → peluang cap < ~1 dari 13,7 jt spin (batas 95% ~1 dari 4,6 jt). Cap bisa tercapai secara prinsip (ekor distribusi multiplier), tapi sangat jarang. |

Catatan jujur: RTP di atas adalah **estimasi Monte Carlo** (2 jt spin,
seed tetap 12345, jadi bisa di-reproduce persis). SE ±0,38pp — RTP
sebenarnya diperkirakan 97,41% ± 0,38pp, jadi target 97,65% ada di dalam
rentang ketidakpastian pengukuran. Verifier juga menjalankan
probe FS-only (50.000 ronde) khusus untuk mengukur peluang cap.

### Ante Bet (verify-rtp.py --ante)

Tarif: total bet 1,25x, bobot Santa naik (SCAT 159 vs 90), kaos kaki
turun (SOCK 1409 vs 1478). Hasil (seed 12345, 2 jt spin):

| Metrik | Hasil |
|---|---|
| **RTP per total bet** | **98,16% ± 0,68pp** (1 SE) — target desain 97,65%; run kedua (seed 999) 98,21%, rata-rata dua seed 98,18% |
| Dekomposisi RTP (per total bet) | Base game 47,24% + extra multiplier base 21,15% + Free Spin 29,76% |
| Hit frequency | 28,47% |
| Free Spin | ~1 dari 61 spin (32.947 trigger dari 2 jt spin) — vs ~1 dari 274 tanpa Ante |
| Rata-rata ronde FS | 22,58x (median 9,64x), rata-rata spins/ronde 10,89 |
| Rata-rata total multiplier akhir FS | 5,14x |
| Spin dengan orb bintang | 10,34% |
| Max win terlihat | 6.764x |
| Cap 50.000x | **0 kena** dari 2.000.000 spin + 50.000 ronde FS → peluang cap < ~1 dari 3,0 jt spin (batas 95% ~1 dari 1,0 jt). |

Catatan kalibrasi: SCAT 158 dirata-rata dua seed cuma 96,80% (lebih
jauh dari target 97,65%), jadi SCAT 159 dipakai meski terukur 0,53pp
di atas target — bobot SCAT harus bilangan bulat, jadi 97,65% persis
tidak bisa dicapai di mode Ante; 159 adalah yang terdekat.

## Provably Fair

Sama prinsipnya seperti v2, diadaptasi ke grid 6×5:

- Server seed 256-bit (WebCrypto), komitmen = SHA-256(server seed)
  ditampilkan **sebelum** spin; seed diungkap setelah spin.
- Setiap sel diambil dari aliran HMAC-SHA256:
  `HMAC-SHA256(serverSeed, "clientSeed:nonce:drawIndex")`,
  32-bit word dengan rejection sampling, `mod 10000` dipetakan lewat
  bobot kumulatif (tanpa bias modulo).
- Urutan draw tetap: grid awal row-major (baris 0–4, kolom 0–5),
  lalu tiap tumble refill row-major atas sel yang menang. Sel bintang
  memakai **satu draw ekstra** tepat setelah draw simbolnya (nilainya).
- `FairSlot.verifySequence(serverSeed, clientSeed, nonce, SANTA_ROCKS_MATH)`
  me-replay satu spin lengkap (grid awal, semua tumble, nilai multiplier,
  scatter, menang). Panel Fairness + riwayat bisa memverifikasi tiap
  putaran; konsol browser juga bisa.

**Test vector** (harus sama di JS dan Python):

```
serverSeed = 0123456789abcdef... (0123456789abcdef x4)
client = "natal2026", nonce = 7
first 6 cell draws : REIN, GIFT, REIN, REIN, REIN, FLAK
first 3 mult draws : 3x, 2x, 3x
commitment         : a8ae6e6ee929abea3afcfc5258c8ccd6f85273e0d4626d26c7279f3250f77c8e
replay             : 39 draws, 1 tumble, base win 1.52x, 0 scatter, mult 0x
```

### Batasan kejujuran demo (audit 6 Des 2026)

Demo ini **replay-verifiable**, bukan house-vs-player provably fair:
seed dibuat dan dipegang di sisi client (browser pemain), jadi tidak
ada pihak lawan yang terikat komitmen. Buy Bonus mencari nonce berikutnya
yang memicu scatter (nonce-walking) — hasil yang dimainkan memang spin
asli dari seed itu, tapi pemilihannya outcome-conditional dan nonce yang
dilewati tidak dicatat. Cap 50.000x kumulatif di dalam ronde free spins;
kemenangan spin pemicu dibayar sebelum ronde mulai dan tidak dihitung ke
cap ronde. Game live di House Engine menarik outcome di server dari math
pack; klaim fairness live mengikuti platform, bukan demo ini.

## Audio

- Musik: **"Jingle Bells"** (James Lord Pierpont, terbit 1857) —
  **public domain**. Melodi ditulis sendiri sebagai urutan not dan
  disintesis dengan WebAudio (oscillator triangle + bass). **Tidak ada
  rekaman yang di-download** — rekaman punya hak cipta sendiri.
  Jangan pakai "Jingle Bell Rock" (1957, masih copyright).
- Loop lembut saat main, sting saat scatter, arpeggio koin saat menang,
  tombol mute (preferensi tersimpan di localStorage).
- Suara Santa **"Ho ho ho!" BELUM dibuat** — sengaja. Ada placeholder
  jelas di `audio.js` (`playHoHo()` + TODO): nanti tinggal taruh file
  `assets/ho-ho-ho.mp3` dan ganti isi fungsinya.

## File

```
santa-rocks-v3/
├── index.html          # demo (UI bahasa Inggris)
├── style.css           # tema Natal, grid gelap, background salju
├── math.js             # SINGLE SOURCE OF TRUTH (bobot, paytable, multiplier, FS)
├── fairness.js         # SHA-256/HMAC + verifySequence (provably fair)
├── audio.js            # Jingle Bells synth + SFX + placeholder Ho ho ho
├── app.js              # logika game + UI (tumble, multiplier, FS, auto)
├── verify-rtp.py       # Monte Carlo + probe cap + test vector HMAC
├── assets/             # art flat vector (disalin dari v2, bukan referensi silang)
│   ├── scat.png tree.png gift.png snow.png rein.png cand.png
│   ├── bell.png flak.png sock.png star.png (bintang = MULTIPLIER)
│   ├── santa-hero.png background.jpg
├── tests/              # test Node: replay HMAC, logika app, end-to-end main
│   ├── test-replay.js test-app.js test-play.js
├── preview-v3.png      # screenshot demo
├── README.md           # file ini
├── BUILD_LOG.md        # keputusan + riwayat kalibrasi + yang belum selesai
└── LICENSE             # MIT
```

## Test yang dijalankan

```bash
python3 verify-rtp.py --spins 2000000 --fs-rounds 50000 --batches 10
# RESULT: ALL CHECKS PASSED ✅

node tests/test-replay.js   # HMAC replay JS vs Python: IDENTIK (2 vektor)
node tests/test-app.js       # evaluateGrid + 300 sekuens: OK (trigger ~1/300, orb ~10%)
node tests/test-play.js      # end-to-end 5 spin di Node (DOM stub): PLAY TEST OK
```

## Beda dengan v2 (fair-slot)

| | v2 | v3 (ini) |
|---|---|---|
| Grid | 5×3, 10 paylines | 6×5, pays-anywhere 8+ |
| Menang | payline kiri→kanan | 8+ di mana saja + tumble |
| Wild | ⭐ Bintang (Expanding di FS) | **tidak ada** — ⭐ jadi multiplier orb |
| Multiplier | 2x tetap di FS | Gates: 2x–500x random, akumulasi di FS |
| Free Spin | 10 spin, retrigger 3+ | 10 spin, retrigger 3+ = +5 |
| RTP | 96,87% (enumerasi eksak) | 97,41% (Monte Carlo 2 jt spin; target desain 97,65%) |
| Max win | 50.000x | 50.000x |

## Local development (no upload)
Status: local demo only — uploading/submitting needs tuan demang's explicit say-so per game.
Run: `python3 -m http.server 8000` in this folder, open http://localhost:8000 (phone: same LAN / tunnel of choice).
Lint (syntax): `node --check app.js` (repeat per .js file) or `node ../check-demos.mjs` from `games/`.
Tests: `for f in tests/test-*.js; do node "$f"; done` (some are long simulations; see tests/). RTP check: `python3 verify-rtp.py`.
SEO/social meta lives in `index.html` head (description, theme-color, Open Graph, Twitter card, favicon);
no canonical URL is set locally — add the real demo URL only when a deploy is approved.
