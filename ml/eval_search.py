"""Compare keyword BM25 vs MiniLM vs fused MiniLM+BM25 on gold queries."""
from __future__ import annotations

import json
import os
from pathlib import Path

from engine import MlEngine, load_json, parse_query, rrf

ROOT = Path(__file__).resolve().parent


def hit_at_k(ids, relevant_ids, k):
    return 1.0 if any(i in relevant_ids for i in ids[:k]) else 0.0


def mrr(ids, relevant_ids):
    for i, pid in enumerate(ids):
        if pid in relevant_ids:
            return 1.0 / (i + 1)
    return 0.0


def main():
    os.environ.setdefault("HF_HOME", r"D:\MYAPPS\caches\huggingface")
    os.environ.setdefault("HUGGINGFACE_HUB_CACHE", r"D:\MYAPPS\caches\huggingface\hub")
    products = load_json(ROOT / "catalog.json")
    gold = load_json(ROOT / "gold_queries.json")
    by_title = {p["title"]: p["id"] for p in products}
    engine = MlEngine()
    engine.load_models()
    engine.set_catalog(products)

    rows = {"bm25": [], "minilm": [], "hybrid_ce": []}
    details = []
    for case in gold:
        relevant = {by_title[t] for t in case["relevant"]}
        q = case["query"]
        parsed = parse_query(q)
        bm25_ids = [pid for pid, _ in engine.index.bm25(q)]
        dense_ids = [pid for pid, _ in engine.index.dense(engine.encode([q])[0])]
        fused = engine.search(q, limit=12)
        ce_ids = [row["id"] for row in fused["items"]]
        rec = {
            "query": q,
            "parsed": parsed,
            "bm25_hit5": hit_at_k(bm25_ids, relevant, 5),
            "minilm_hit5": hit_at_k(dense_ids, relevant, 5),
            "hybrid_ce_hit5": hit_at_k(ce_ids, relevant, 5),
            "bm25_mrr": mrr(bm25_ids, relevant),
            "minilm_mrr": mrr(dense_ids, relevant),
            "hybrid_ce_mrr": mrr(ce_ids, relevant),
            "top": [engine.index.by_id[i]["title"] for i in ce_ids[:3]],
        }
        details.append(rec)
        rows["bm25"].append(rec)
        rows["minilm"].append(rec)
        rows["hybrid_ce"].append(rec)

    def avg(key):
        return round(sum(r[key] for r in details) / len(details), 4)

    report = {
        "n": len(details),
        "bm25": {"hit@5": avg("bm25_hit5"), "mrr": avg("bm25_mrr")},
        "minilm": {"hit@5": avg("minilm_hit5"), "mrr": avg("minilm_mrr")},
        "hybrid_rrf": {"hit@5": avg("hybrid_ce_hit5"), "mrr": avg("hybrid_ce_mrr")},
        "details": details,
        "models": {
            "retriever": "sentence-transformers/all-MiniLM-L6-v2",
            "fusion": "BM25 + MiniLM reciprocal rank fusion",
        },
        "note": "ms-marco cross-encoder was tried and set aside: on this 24-item catalog it lowered MRR.",
    }
    out = ROOT / "artifacts" / "search-eval.json"
    out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("n", "bm25", "minilm", "hybrid_rrf")}, indent=2))


if __name__ == "__main__":
    main()
