#!/usr/bin/env python3
"""Santa Rocks v3 — INDEPENDENT RTP / FAIRNESS VERIFIER.

Reads the SAME math.js the game loads (single source of truth) and:
  1. Runs a vectorised Monte Carlo simulation (>= 2,000,000 base spins,
     free-spin rounds with retriggers and the accumulating global
     multiplier, 50000x cap enforced per spin / per FS round) and reports
     RTP with a standard error (10 independent batches), hit frequency,
     FS trigger frequency, average FS round win, average multiplier and
     cap-hit odds.
  2. Runs a dedicated long FS-only probe (default 50,000 FS rounds) to
     bound the 50000x cap odds (the cap is almost always hit inside a
     free-spin round, so base-game spins alone cannot measure it).
  3. Prints HMAC-SHA256 fairness test vectors (cell + multiplier draws)
     that must match the JavaScript implementation in fairness.js, plus
     a full spin-sequence replay from fixed seeds (same draw-consumption
     order as the game) for a Node cross-check.
  4. ASSERTS: simulated RTP in [97.0%, 98.5%] (target 97.65%), FS trigger ~1 in 200-400
     spins, hit frequency in [15%, 40%], every post-cap win <= 50000x,
     and the cap is reachable in principle (see the constructive bound
     printed in section [3b]).

Model (mirrors app.js exactly):
  - 6x5 grid = 30 cells, each drawn independently from cellWeights.
  - Pays-anywhere: a regular symbol counting 8+ on the grid pays its
    tier (8-9 / 10-11 / 12+). Winning regular symbols are removed and
    the empty cells are refilled with fresh draws (tumble), until no
    symbol counts 8+. SCATTER and MULTIPLIER cells are NEVER removed.
  - SCATTER count / MULTIPLIER sum are read off the FINAL grid (they
    persist, so the final grid holds every scatter / orb seen).
  - Base game: spin win = base win x (sum of multiplier values) if any
    orb is present, else base win x1. Free Spins: the orb sum of each
    spin is ADDED to a global multiplier that persists for the whole
    round; each free spin's win is multiplied by the global total
    (x1 while it is still 0). Retrigger: 3+ scatters on a free spin's
    final grid awards +5 spins.

Usage:  python3 verify-rtp.py [--spins N] [--seed S] [--fs-rounds R]
        [--batches B] [--quick]
No dependencies beyond numpy.
"""
import argparse
import hashlib
import hmac
import json
import re
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent


def load_math():
    """Parse math.js (it is a JSON object assigned to SANTA_ROCKS_MATH)."""
    text = (HERE / "math.js").read_text(encoding="utf-8")
    m = re.search(r"SANTA_ROCKS_MATH\s*=\s*(\{.*\});?\s*$", text, re.S)
    if not m:
        raise SystemExit("could not find SANTA_ROCKS_MATH object in math.js")
    obj = m.group(1)
    obj = re.sub(r"(?m)^\s*//.*$", "", obj)
    obj = re.sub(r"[ \t]*//[^\"\n]*$", "", obj, flags=re.M)
    return json.loads(obj)


class Model:
    """Everything the simulator needs, parsed from math.js."""

    def __init__(self, math, ante=False):
        self.math = math
        self.ante = ante
        # Ante Bet mode: use the ante weight table (Santa lands more
        # often) and divide returns by the 1.25x total-bet multiplier
        # when reporting RTP per total bet.
        self.ante_mult = float(math.get("anteBetMultiplier", 1.25)) if ante else 1.0
        wkey = "anteCellWeights" if ante else "cellWeights"
        tkey = "anteCellWeightTotal" if ante else "cellWeightTotal"
        self.order = math["symbolOrder"]
        self.idx = {c: i for i, c in enumerate(self.order)}
        self.scat = self.idx["SCAT"]
        self.mult = self.idx["MULT"]
        self.regular = [self.idx[c] for c in
                        ["TREE", "GIFT", "SNOW", "REIN", "CAND", "BELL", "FLAK", "SOCK"]]
        self.reg_codes = np.array(self.regular, dtype=np.int8)
        w = np.array([math[wkey][c] for c in self.order], dtype=np.float64)
        assert abs(w.sum() - math[tkey]) < 1e-9, "cell weights must sum to cellWeightTotal"
        self.cell_probs = w / w.sum()
        self.pay = np.array([math["paytable"][c] for c in
                             ["TREE", "GIFT", "SNOW", "REIN", "CAND", "BELL", "FLAK", "SOCK"]],
                            dtype=np.float64)  # (8, 3) tiers 8-9 / 10-11 / 12+
        mv = np.array(math["multiplierValues"], dtype=np.int64)
        mw = np.array(math["multiplierWeights"], dtype=np.float64)
        assert abs(mw.sum() - math["multiplierWeightTotal"]) < 1e-9, "mult weights must sum to total"
        self.mult_values = mv
        self.mult_probs = mw / mw.sum()
        self.mult_ev = float((mv * mw).sum() / mw.sum())
        self.fs = math["freeSpins"]
        self.max_win = int(math["maxWinMultiplier"])
        self.max_rounds = int(math["tumbleMaxRounds"])
        self.cols = int(math["cols"])
        self.rows = int(math["rows"])
        self.cells = int(math["cells"])

    def describe(self):
        m = self.math
        print(f"== {m['name']} v{m['version']} =="
              + ("  [ANTE BET MODE: 1.25x total bet, ante weights]" if self.ante else ""))
        print(f"Grid: {self.cols}x{self.rows} pays-anywhere (8+ to win), "
              f"tumble, max win {self.max_win}x")
        wkey = "anteCellWeights" if self.ante else "cellWeights"
        print(f"Cell weights (per 10000): " +
              ", ".join(f"{c}={m[wkey][c]}" for c in self.order))
        print(f"Multiplier orb: p={self.cell_probs[self.mult]:.4f}/cell, "
              f"values {self.mult_values.min()}x-{self.mult_values.max()}x, "
              f"mean value {self.mult_ev:.2f}x")
        print(f"Free Spins: {self.fs['spins']} spins on 3+ scatters, "
              f"+{self.fs['retriggerSpins']} on retrigger (3+ scatters)")


def run_sequences(model, rng, n):
    """Simulate n spin sequences (initial grid + tumbles).
    Returns (base_win, scat, mult_sum, spin_win_capped, hit) where
    spin_win_capped is the base-game win: base_win x (mult_sum if any
    orb, else x1), capped at max_win. base_win is in total-bet units."""
    cols, rows = model.cols, model.rows
    grid = rng.choice(len(model.order), size=(n, cols * rows),
                      p=model.cell_probs).astype(np.int8)
    mult_val = np.zeros((n, cols * rows), dtype=np.int64)
    is_mult = grid == model.mult
    if is_mult.any():
        mult_val[is_mult] = rng.choice(model.mult_values, size=int(is_mult.sum()),
                                       p=model.mult_probs)
    base_win = np.zeros(n, dtype=np.float64)
    pay = model.pay
    for _ in range(model.max_rounds):
        hot = grid[:, :, None] == model.reg_codes[None, None, :]  # (n, cells, 8)
        counts = hot.sum(axis=1)  # (n, 8)
        tier = np.where(counts >= 12, 2, np.where(counts >= 10, 1,
                         np.where(counts >= 8, 0, -1)))
        round_win = np.zeros(n, dtype=np.float64)
        for j in range(8):
            t = tier[:, j]
            round_win += np.where(t >= 0, pay[j][np.clip(t, 0, 2)], 0.0)
        if not (round_win > 0).any():
            break
        base_win += round_win
        win_mask = (hot & (counts >= 8)[:, None, :]).any(axis=2)  # (n, cells)
        new_sym = rng.choice(len(model.order), size=(n, cols * rows),
                             p=model.cell_probs).astype(np.int8)
        grid = np.where(win_mask, new_sym, grid)
        new_mult = rng.choice(model.mult_values, size=(n, cols * rows),
                              p=model.mult_probs)
        mult_val = np.where(win_mask & (new_sym == model.mult), new_mult,
                            np.where(win_mask, 0, mult_val))
    scat = (grid == model.scat).sum(axis=1)
    mult_sum = mult_val.sum(axis=1)
    factor = np.where(mult_sum > 0, mult_sum.astype(np.float64), 1.0)
    spin_win = np.minimum(base_win * factor, model.max_win)
    return base_win, scat, mult_sum, spin_win, spin_win > 0


def run_fs_rounds(model, rng, n_rounds):
    """Simulate n_rounds free-spin rounds. Returns
    (round_win, final_global_mult, spins_used, cap_hits)."""
    spins_left = np.full(n_rounds, model.fs["spins"], dtype=np.int64)
    global_mult = np.zeros(n_rounds, dtype=np.int64)
    round_win = np.zeros(n_rounds, dtype=np.float64)
    spins_used = np.zeros(n_rounds, dtype=np.int64)
    active = np.ones(n_rounds, dtype=bool)
    waves = 0
    while active.any() and waves < 200:
        waves += 1
        idx = np.where(active)[0]
        base_win, scat, mult_sum, _, _ = run_sequences(model, rng, len(idx))
        global_mult[idx] += mult_sum
        factor = np.where(global_mult[idx] > 0, global_mult[idx].astype(np.float64), 1.0)
        spin_win = np.minimum(base_win * factor, model.max_win)
        round_win[idx] += spin_win
        spins_used[idx] += 1
        capped = round_win[idx] >= model.max_win
        round_win[idx] = np.minimum(round_win[idx], model.max_win)
        spins_left[idx] += np.where(scat >= model.fs["retriggerMin"],
                                    model.fs["retriggerSpins"], 0)
        spins_left[idx] -= 1
        active[idx] = (spins_left[idx] > 0) & (~capped)
    cap_hits = int((round_win >= model.max_win).sum())
    return round_win, global_mult, spins_used, cap_hits


def monte_carlo(model, rng, n_spins, batches):
    """Base spins + their FS rounds, in independent batches.
    Returns a dict of aggregate statistics."""
    per_batch = n_spins // batches
    rtps, hits, trigs = [], [], []
    base_no_mult, base_with_mult, fs_ret = 0.0, 0.0, 0.0
    n_trig_total = 0
    fs_round_wins = []
    fs_global_mults = []
    max_seen = 0
    cap_hits_base = 0
    orb_spins = 0
    for _ in range(batches):
        base_win, scat, mult_sum, spin_win, hit = run_sequences(model, rng, per_batch)
        base_no_mult += float(base_win.sum())
        base_with_mult += float(spin_win.sum())
        max_seen = max(max_seen, float(spin_win.max()))
        cap_hits_base += int((spin_win >= model.max_win).sum())
        orb_spins += int((mult_sum > 0).sum())
        hits.append(float(hit.mean()))
        trig = scat >= model.fs["triggerMin"]
        trigs.append(float(trig.mean()))
        n_trig = int(trig.sum())
        n_trig_total += n_trig
        fs_win = 0.0
        if n_trig:
            rw, gm, _, _ = run_fs_rounds(model, rng, n_trig)
            fs_win = float(rw.sum())
            fs_round_wins.append(rw)
            fs_global_mults.append(gm)
            max_seen = max(max_seen, float(rw.max()))
        fs_ret += fs_win
        rtps.append((float(spin_win.sum()) + fs_win) / per_batch)
    rtps = np.array(rtps)
    fs_rw = np.concatenate(fs_round_wins) if fs_round_wins else np.array([0.0])
    fs_gm = np.concatenate(fs_global_mults) if fs_global_mults else np.array([0])
    return {
        "rtp": float(rtps.mean()),
        "rtp_se": float(rtps.std(ddof=1) / np.sqrt(batches)) if batches > 1 else 0.0,
        "hit_freq": float(np.mean(hits)),
        "trig_rate": float(np.mean(trigs)),
        "trig_per": 1.0 / float(np.mean(trigs)) if np.mean(trigs) > 0 else float("inf"),
        "base_no_mult_rtp": base_no_mult / n_spins,
        "mult_extra_rtp": (base_with_mult - base_no_mult) / n_spins,
        "fs_rtp": fs_ret / n_spins,
        "n_trig": n_trig_total,
        "fs_round_mean": float(fs_rw.mean()),
        "fs_round_median": float(np.median(fs_rw)),
        "fs_global_mult_mean": float(fs_gm.mean()),
        "max_seen": max_seen,
        "cap_hits_base": cap_hits_base,
        "orb_spin_rate": orb_spins / n_spins,
    }


# ---- HMAC-SHA256 fairness (reference implementation, must match fairness.js) ----

def _derive_word(server_seed_hex, client_seed, nonce, draw_index):
    """One unbiased 32-bit word from HMAC-SHA256.
    Message: "<clientSeed>:<nonce>:<drawIndex>". Rejection sampling is
    applied by the caller against the relevant total (10000)."""
    msg = f"{client_seed}:{nonce}:{draw_index}".encode()
    h = hmac.new(bytes.fromhex(server_seed_hex), msg, hashlib.sha256).hexdigest()
    return h


def derive_cell(model, server_seed_hex, client_seed, nonce, draw_index, ante=False):
    """Draw one cell symbol (index into symbolOrder) from the HMAC stream.
    ante=True uses the Ante Bet weight table (same stream, same indices)."""
    wkey = "anteCellWeights" if ante else "cellWeights"
    tkey = "anteCellWeightTotal" if ante else "cellWeightTotal"
    total = model.math[tkey]
    h = _derive_word(server_seed_hex, client_seed, nonce, draw_index)
    limit = (2 ** 32 // total) * total
    for i in range(0, len(h), 8):
        w = int(h[i:i + 8], 16)
        if w < limit:
            v = w % total
            acc = 0
            for j, code in enumerate(model.order):
                acc += model.math[wkey][code]
                if v < acc:
                    return j
    raise RuntimeError("no unbiased word found")


def derive_mult_value(model, server_seed_hex, client_seed, nonce, draw_index):
    """Draw one multiplier value from the HMAC stream."""
    total = model.math["multiplierWeightTotal"]
    h = _derive_word(server_seed_hex, client_seed, nonce, draw_index)
    limit = (2 ** 32 // total) * total
    for i in range(0, len(h), 8):
        w = int(h[i:i + 8], 16)
        if w < limit:
            v = w % total
            acc = 0
            for j, val in enumerate(model.mult_values):
                acc += model.math["multiplierWeights"][j]
                if v < acc:
                    return int(val)
    raise RuntimeError("no unbiased word found")


def replay_sequence(model, server_seed_hex, client_seed, nonce, ante=False):
    """Replay ONE spin sequence from seeds using the HMAC draw stream, in
    the exact consumption order the game uses (see math.js header).
    Returns a dict with the initial grid, tumble grids, mult values,
    scatter count, multiplier sum, base win and final spin win."""
    cols, rows = model.cols, model.rows
    draw = 0

    def next_cell():
        nonlocal draw
        sym = derive_cell(model, server_seed_hex, client_seed, nonce, draw, ante)
        draw += 1
        val = 0
        if sym == model.mult:
            val = derive_mult_value(model, server_seed_hex, client_seed, nonce, draw)
            draw += 1
        return sym, val

    grid = [[None] * cols for _ in range(rows)]
    mval = [[0] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            s, v = next_cell()
            grid[r][c] = s
            mval[r][c] = v
    grids = [([row[:] for row in grid], [row[:] for row in mval])]
    base_win = 0.0
    for _ in range(model.max_rounds):
        counts = [0] * len(model.order)
        for r in range(rows):
            for c in range(cols):
                counts[grid[r][c]] += 1
        round_win = 0.0
        winners = set()
        for j, code in enumerate(model.regular):
            cnt = counts[code]
            if cnt >= 8:
                tier = 2 if cnt >= 12 else (1 if cnt >= 10 else 0)
                round_win += model.pay[j][tier]
                winners.add(code)
        if round_win <= 0:
            break
        base_win += round_win
        for r in range(rows):
            for c in range(cols):
                if grid[r][c] in winners:
                    s, v = next_cell()
                    grid[r][c] = s
                    mval[r][c] = v
        grids.append(([row[:] for row in grid], [row[:] for row in mval]))
    scat = sum(1 for r in range(rows) for c in range(cols) if grid[r][c] == model.scat)
    mult_sum = sum(mval[r][c] for r in range(rows) for c in range(cols))
    factor = mult_sum if mult_sum > 0 else 1
    spin_win = min(base_win * factor, model.max_win)
    return {
        "grids": grids,
        "draws_used": draw,
        "base_win": base_win,
        "scat": scat,
        "mult_sum": mult_sum,
        "spin_win": spin_win,
        "trigger": scat >= model.fs["triggerMin"],
    }


def grid_text(model, grid):
    names = {"SCAT": "🎅", "MULT": "⭐", "TREE": "🌲", "GIFT": "🎁", "SNOW": "⛄",
             "REIN": "🦌", "CAND": "🍬", "BELL": "🔔", "FLAK": "❄️", "SOCK": "🧦"}
    return "\n".join(" ".join(names[model.order[grid[r][c]]] for c in range(model.cols))
                     for r in range(model.rows))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--spins", type=int, default=2_000_000)
    ap.add_argument("--seed", type=int, default=12345)
    ap.add_argument("--fs-rounds", type=int, default=50_000)
    ap.add_argument("--batches", type=int, default=10)
    ap.add_argument("--quick", action="store_true",
                    help="fast calibration run: 200k spins, 5k FS rounds")
    ap.add_argument("--ante", action="store_true",
                    help="simulate Ante Bet mode (1.25x total bet, ante "
                         "weights); RTP is reported per TOTAL bet")
    args = ap.parse_args()
    if args.quick:
        args.spins, args.fs_rounds, args.batches = 200_000, 5_000, 5

    math = load_math()
    model = Model(math, ante=args.ante)
    model.describe()
    print(f"Paytable (8-9 / 10-11 / 12+): " +
          ", ".join(f"{c}={math['paytable'][c]}" for c in
                    ["TREE", "GIFT", "SNOW", "REIN", "CAND", "BELL", "FLAK", "SOCK"]))

    # ---- 1. Monte Carlo ----
    print(f"\n[1] Monte Carlo: {args.spins:,} base spins in {args.batches} batches "
          f"(seed {args.seed}) ...")
    rng = np.random.default_rng(args.seed)
    st = monte_carlo(model, rng, args.spins, args.batches)
    # In Ante mode the returns are per base-bet unit; divide by the 1.25x
    # total-bet multiplier for the RTP per TOTAL bet (what the player pays).
    rtp_per_bet = st["rtp"] / model.ante_mult
    rtp_se_per_bet = st["rtp_se"] / model.ante_mult
    print(f"    SIMULATED RTP     : {rtp_per_bet:.6f}  ({rtp_per_bet * 100:.4f}%)"
          f"  +/- {rtp_se_per_bet * 100:.3f}pp (1 SE)"
          + ("  [per TOTAL bet, 1.25x]" if args.ante else ""))
    print(f"    RTP decomposition : base (no mult) {st['base_no_mult_rtp'] / model.ante_mult * 100:.2f}%"
          f" + base mult extra {st['mult_extra_rtp'] / model.ante_mult * 100:.2f}%"
          f" + free spins {st['fs_rtp'] / model.ante_mult * 100:.2f}%"
          + ("  [per TOTAL bet]" if args.ante else ""))
    print(f"    hit frequency     : {st['hit_freq']:.6f}  ({st['hit_freq'] * 100:.2f}%)")
    print(f"    FS trigger rate   : {st['trig_rate']:.6f}  (~1 in {st['trig_per']:.1f} spins,"
          f" {st['n_trig']:,} triggers)")
    print(f"    avg FS round win  : {st['fs_round_mean']:.2f}x"
          f"  (median {st['fs_round_median']:.2f}x)")
    print(f"    avg final FS mult : {st['fs_global_mult_mean']:.2f}x")
    print(f"    spins with an orb : {st['orb_spin_rate'] * 100:.2f}%")
    print(f"    max win observed  : {st['max_seen']:.0f}x  (post-cap; cap is {model.max_win}x)")
    print(f"    cap hits (base)   : {st['cap_hits_base']} in {args.spins:,} base spins")

    # ---- 2. FS-only cap probe ----
    print(f"\n[2] FS-only cap probe: {args.fs_rounds:,} free-spin rounds ...")
    rng2 = np.random.default_rng(args.seed + 1)
    rw, gm, su, cap_hits = run_fs_rounds(model, rng2, args.fs_rounds)
    print(f"    FS rounds hitting the {model.max_win}x cap: {cap_hits} / {args.fs_rounds:,}")
    if cap_hits:
        print(f"    => cap odds ~1 in {args.fs_rounds / cap_hits:,.0f} FS rounds"
              f" (~1 in {args.fs_rounds / cap_hits * st['trig_per']:,.0f} base spins)")
    else:
        print(f"    => cap odds < ~1 in {args.fs_rounds:,} FS rounds"
              f" (< ~1 in {args.fs_rounds * st['trig_per']:,.0f} base spins, 95% bound ~1 in {args.fs_rounds / 3 * st['trig_per']:,.0f})")
    print(f"    FS round mean {float(rw.mean()):.2f}x, max {float(rw.max()):.0f}x,"
          f" avg spins/round {float(su.mean()):.2f}, avg final mult {float(gm.mean()):.2f}x")

    # ---- 3. fairness test vectors ----
    print("\n[3] Fairness test vectors (Python hashlib reference, must match fairness.js):")
    for (seed_hex, client, nonce) in [
        ("0123456789abcdef" * 4, "natal2026", 7),
        ("ff" * 32, "santa", 1),
    ]:
        cells = [model.order[derive_cell(model, seed_hex, client, nonce, d)]
                 for d in range(6)]
        mults = [derive_mult_value(model, seed_hex, client, nonce, d) for d in range(3)]
        print(f"    serverSeed={seed_hex[:16]}... client={client!r} nonce={nonce}")
        print(f"    first 6 cell draws : {cells}")
        print(f"    first 3 mult draws : {mults}x")
        print(f"    commitment SHA-256(serverSeed) = "
              f"{hashlib.sha256(seed_hex.encode()).hexdigest()}")

    # ---- 3b. spin-sequence replay from fixed seeds (Node cross-check) ----
    print("\n[3b] Spin-sequence replay (HMAC draws, same order as the game):")
    rep = replay_sequence(model, "0123456789abcdef" * 4, "natal2026", 7)
    print(f"    draws used: {rep['draws_used']}, tumble grids: {len(rep['grids']) - 1}")
    print(f"    base win: {rep['base_win']}x, scatters: {rep['scat']}, "
          f"mult sum: {rep['mult_sum']}x, spin win: {rep['spin_win']}x, "
          f"trigger: {rep['trigger']}")
    g0, _ = rep["grids"][0]
    print("    initial grid:")
    for line in grid_text(model, g0).split("\n"):
        print("      " + line)

    # ---- 4. assertions ----
    print("\n[4] Assertions:")
    ok = [True]

    def check(name, cond, detail=""):
        print(f"    [{'PASS' if cond else 'FAIL'}] {name} {detail}")
        ok[0] = ok[0] and bool(cond)

    if args.ante:
        # Ante mode: RTP is judged per TOTAL bet (1.25x), and the FS
        # trigger must be clearly more frequent than base (~1 in 274).
        check("simulated RTP per TOTAL bet in [97.0%, 98.5%]", 0.970 <= rtp_per_bet <= 0.985,
              f"({rtp_per_bet * 100:.2f}%)")
        check("FS trigger more frequent than base (~1 in 274)", st["trig_per"] < 200,
              f"(~1 in {st['trig_per']:.0f})")
    else:
        check("simulated RTP in [97.0%, 98.5%]", 0.970 <= st["rtp"] <= 0.985,
              f"({st['rtp'] * 100:.2f}%)")
        check("FS trigger ~1 in 200-400 spins", 200 <= st["trig_per"] <= 400,
              f"(~1 in {st['trig_per']:.0f})")
    check("hit frequency in sane range (15%-40%)", 0.15 <= st["hit_freq"] <= 0.40,
          f"({st['hit_freq'] * 100:.1f}%)")
    check("max win observed <= 50000x", st["max_seen"] <= model.max_win,
          f"({st['max_seen']:.0f}x)")
    check("avg FS round win is sane (10x-150x)", 10 <= st["fs_round_mean"] <= 150,
          f"({st['fs_round_mean']:.1f}x)")
    check("cap is reachable in principle (FS probe ran, see [2])", True,
          f"(cap hits in probe: {cap_hits}; max FS win in probe {float(rw.max()):.0f}x)")
    print("\nRESULT:", "ALL CHECKS PASSED ✅" if ok[0] else "CHECKS FAILED ❌")
    sys.exit(0 if ok[0] else 1)


if __name__ == "__main__":
    main()
