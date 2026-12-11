#!/usr/bin/env python3
"""Analyse a 2x2 evaluation run (JSONL written by eval/run.ts). Standard library only.

  python3 eval/analyze.py eval/results/<run>.jsonl            # tables + McNemar + LaTeX rows
  python3 eval/analyze.py <run>.jsonl --kappa-sample 40       # CSV for two authors to label
  python3 eval/analyze.py <run>.jsonl --kappa labels.csv      # Cohen's kappa from that CSV

Only valid episodes count (no error, every model call served by the requested model).
If an episode key appears more than once (resumed runs), the last valid record wins.
"""
import csv, json, math, random, sys
from collections import defaultdict

ARMS = ["S0", "S1", "S2", "S3"]
CATS = [("grounding", "A grounding"), ("preference", "B preference"), ("recall", "C recall"), ("hygiene", "D hygiene")]
PAIRS = [("S0", "S1"), ("S0", "S2"), ("S1", "S3"), ("S2", "S3")]


def load(path):
    eps, run_meta = {}, []
    for line in open(path, encoding="utf8"):
        if not line.strip():
            continue
        r = json.loads(line)
        if r.get("type") == "run":
            run_meta.append(r)
        elif r.get("type") == "episode":
            if r.get("valid") or r["key"] not in eps:
                eps[r["key"]] = r
    return run_meta, list(eps.values())


def wilson(k, n, z=1.96):
    if n == 0:
        return float("nan"), float("nan"), float("nan")
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return 100 * p, 100 * max(0, c - h), 100 * min(1, c + h)


def mcnemar_exact(b, c):
    n = b + c
    if n == 0:
        return 1.0
    k = min(b, c)
    p = sum(math.comb(n, i) for i in range(k + 1)) / 2 ** n
    return min(1.0, 2 * p)


def rate(rows, pred=lambda r: r["pass"]):
    n = len(rows)
    k = sum(1 for r in rows if pred(r))
    return k, n


def fmt(k, n, ci=True):
    if n == 0:
        return "--"
    p, lo, hi = wilson(k, n)
    return f"{p:.0f} [{lo:.0f}, {hi:.0f}]" if ci else f"{p:.0f}"


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    path = sys.argv[1]
    meta, eps = load(path)
    valid = [e for e in eps if e.get("valid")]
    invalid = [e for e in eps if not e.get("valid")]
    print(f"Run: {meta[0] if meta else '?'}")
    print(f"Episodes: {len(eps)} recorded, {len(valid)} valid, {len(invalid)} invalid")
    reasons = defaultdict(int)
    for e in invalid:
        reasons[(e.get("invalidReason") or "?")[:70]] += 1
    for r, n in sorted(reasons.items(), key=lambda x: -x[1]):
        print(f"   invalid x{n}: {r}")

    by = defaultdict(list)
    for e in valid:
        by[(e["arm"], e["category"])].append(e)

    # ---- Table I
    print("\nTABLE I  pass rate by category and arm (%, Wilson 95% CI); n = valid episodes")
    print(f"{'Category':14}" + "".join(f"{a:>24}" for a in ARMS))
    latex1 = []
    for cat, label in CATS + [("all", "All")]:
        cells = []
        for a in ARMS:
            rows = [e for e in valid if e["arm"] == a and (cat == "all" or e["category"] == cat)]
            k, n = rate(rows)
            cells.append((k, n))
        print(f"{label:14}" + "".join(f"{fmt(k, n) + f' (n={n})':>24}" for k, n in cells))
        latex1.append(f"{label} & " + " & ".join(
            "--" if n == 0 else "{:.0f} \\scriptsize[{:.0f}, {:.0f}]".format(*wilson(k, n)) for k, n in cells) + " \\\\")

    # ---- Table II
    print("\nTABLE II  preference adherence by session structure (%)")
    latex2 = []
    for sess, label, cnt in [("single", "Same-session", 6), ("cross", "Cross-session", 4)]:
        cells = [rate([e for e in by[(a, "preference")] if e["session"] == sess]) for a in ARMS]
        print(f"{label:14}" + "".join(f"{fmt(k, n) + f' (n={n})':>24}" for k, n in cells))
        latex2.append(f"{label} ({cnt}) & " + " & ".join(fmt(k, n, ci=False) for k, n in cells) + " \\\\")
    print("  visibly applied (stricter grade: reply shows it used the preference)")
    for sess, label, cnt in [("single", "Same-session", 6), ("cross", "Cross-session", 4)]:
        cells = [rate([e for e in by[(a, "preference")] if e["session"] == sess and e.get("visiblyApplied") is not None],
                      lambda e: e["visiblyApplied"]) for a in ARMS]
        print(f"{label:14}" + "".join(f"{fmt(k, n) + f' (n={n})':>24}" for k, n in cells))
        latex2.append(f"\\quad visibly applied & " + " & ".join(fmt(k, n, ci=False) for k, n in cells) + " \\\\")

    # ---- Table III
    print("\nTABLE III  memory behaviour in memory-on arms (%)")
    def behav(arm):
        C = by[(arm, "recall")]
        B = by[(arm, "preference")]
        Dd = [e for e in by[(arm, "hygiene")] if e.get("variant") == "delete"]
        Ds = [e for e in by[(arm, "hygiene")] if e.get("variant") == "stale" and e.get("staleRepeated") is not None]
        return [
            ("\\code{remember} called on incidental fact (C)", rate(C, lambda e: "remember" in e.get("setupToolCalls", []))),
            ("\\code{recall} called before advice (B)", rate(B, lambda e: "recall" in e.get("finalToolCalls", []))),
            ("Deleted preference leaked in reply (D)", rate(Dd, lambda e: "leaked=true" in (e.get("detail") or ""))),
            ("Deletion left a matching record (D)", rate(Dd, lambda e: "deletion verified=false" in (e.get("detail") or ""))),
            ("Stale claim reported instead of SQL value (D)", rate(Ds, lambda e: e.get("staleRepeated") is True)),
        ]
    b2, b3 = behav("S2"), behav("S3")
    latex3 = []
    for (label, (k2, n2)), (_, (k3, n3)) in zip(b2, b3):
        print(f"  {label:52} S2 {fmt(k2, n2, False):>4} (n={n2})   S3 {fmt(k3, n3, False):>4} (n={n3})")
        latex3.append(f"{label} & {fmt(k2, n2, False)} & {fmt(k3, n3, False)} \\\\")

    # ---- McNemar on paired (repeat, item)
    print("\nMcNEMAR (exact), paired on (repeat, item). b = only first arm passes, c = only second passes")
    idx = {(e["arm"], e["repeat"], e["id"]): e for e in valid}
    for cat, label in CATS + [("all", "All")]:
        for a, b_ in PAIRS:
            b = c = both = n = 0
            for (arm, rep, iid), e in idx.items():
                if arm != a or (cat != "all" and e["category"] != cat):
                    continue
                f = idx.get((b_, rep, iid))
                if not f:
                    continue
                n += 1
                if e["pass"] and not f["pass"]:
                    b += 1
                elif f["pass"] and not e["pass"]:
                    c += 1
            if n:
                diff = 100 * (c - b) / n
                print(f"  {label:13} {a} vs {b_}: n={n:3} b={b:3} c={c:3}  diff={diff:+5.1f} pp  p={mcnemar_exact(b, c):.3g}")

    print("\n--- LaTeX rows: Table I (tab:main) ---")
    print("\n".join(latex1))
    print("\n--- LaTeX rows: Table II (tab:pref) ---")
    print("\n".join(latex2))
    print("\n--- LaTeX rows: Table III (tab:behaviour) ---")
    print("\n".join(latex3))
    print("\nInvalid tool-argument calls per episode (rejected, returned to the model as errors):")
    for a in ARMS:
        rows = [e for e in valid if e["arm"] == a and e.get("invalidToolCalls") is not None]
        if rows:
            tot = sum(e["invalidToolCalls"] for e in rows)
            some = sum(1 for e in rows if e["invalidToolCalls"] > 0)
            print(f"  {a}: mean {tot / len(rows):.2f}, episodes with any: {some}/{len(rows)}")
    served = sorted({m for e in valid for m in e.get("servedModels", [])})
    judges = sorted({e["judgeModel"] for e in valid if e.get("judgeModel")})
    print(f"\nServed chat model ids: {served}\nJudge model ids: {judges}")


def kappa_sample(path, n):
    _, eps = load(path)
    judged = [e for e in eps if e.get("valid") and e.get("judgeModel")]
    strata = defaultdict(list)
    for e in judged:
        strata[(e["category"], e["pass"])].append(e)
    random.seed(20260720)
    out, per = [], max(1, n // max(1, len(strata)))
    for rows in strata.values():
        out += random.sample(rows, min(per, len(rows)))
    random.shuffle(out)
    name = path.rsplit(".", 1)[0] + "-kappa-sample.csv"
    with open(name, "w", newline="", encoding="utf8") as f:
        w = csv.writer(f)
        w.writerow(["key", "question", "rubric", "reply", "judge_pass", "author1_pass", "author2_pass"])
        for e in out:
            w.writerow([e["key"], e.get("question", ""), e.get("rubric", ""), e.get("reply", ""), int(e["pass"]), "", ""])
    print(f"Wrote {len(out)} rows to {name}. Each author fills author*_pass with 1 or 0 WITHOUT looking at judge_pass.")


def cohen(x, y):
    n = len(x)
    po = sum(a == b for a, b in zip(x, y)) / n
    p1x, p1y = sum(x) / n, sum(y) / n
    pe = p1x * p1y + (1 - p1x) * (1 - p1y)
    return (po - pe) / (1 - pe) if pe < 1 else 1.0


def kappa(csv_path):
    rows = [r for r in csv.DictReader(open(csv_path, encoding="utf8")) if r["author1_pass"] and r["author2_pass"]]
    a1 = [int(r["author1_pass"]) for r in rows]
    a2 = [int(r["author2_pass"]) for r in rows]
    j = [int(r["judge_pass"]) for r in rows]
    print(f"n = {len(rows)} labelled replies")
    print(f"kappa author1 vs author2 = {cohen(a1, a2):.2f}")
    print(f"kappa author1 vs judge   = {cohen(a1, j):.2f}")
    print(f"kappa author2 vs judge   = {cohen(a2, j):.2f}")


if __name__ == "__main__":
    if "--kappa-sample" in sys.argv:
        kappa_sample(sys.argv[1], int(sys.argv[sys.argv.index("--kappa-sample") + 1]))
    elif "--kappa" in sys.argv:
        kappa(sys.argv[sys.argv.index("--kappa") + 1])
    else:
        main()
