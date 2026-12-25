"""Leave-one-out ranking eval on the demo implicit log. Full-catalog ranking.

GBDT is retrained per held user on the other shoppers only, so the shipped
ranker.joblib is not reused here.
"""
from __future__ import annotations

import json
import os
from collections import defaultdict
from pathlib import Path

import numpy as np
from sklearn.ensemble import GradientBoostingClassifier

from collab import score_item, train_als, train_bpr, user_vector_for
from engine import ART, MlEngine, feature_row, item_item_cf, load_json, user_vector
from taste_log import CLUSTERS, demo_users
from train_ranker import build_xy

ROOT = Path(__file__).resolve().parent
K = 5


def ndcg_at(rank_ids: list[str], held: str, k: int = K) -> float:
    for i, pid in enumerate(rank_ids[:k]):
        if pid == held:
            return 1.0 / np.log2(i + 2)
    return 0.0


def recall_at(rank_ids: list[str], held: str, k: int = K) -> float:
    return 1.0 if held in rank_ids[:k] else 0.0


def coverage(all_recs: list[list[str]], catalog_ids: set[str], k: int = K) -> float:
    seen = set()
    for recs in all_recs:
        seen.update(recs[:k])
    return len(seen & catalog_ids) / max(len(catalog_ids), 1)


def cluster_of(user: str) -> str:
    if user in CLUSTERS:
        return user
    for name in CLUSTERS:
        if user.startswith(name):
            return name
    named = {
        "nia": "lawn", "hana": "lawn", "iqra": "lawn",
        "sara": "festive", "maha": "festive", "laiba": "festive",
        "omar": "office",
        "zain": "western", "danish": "western",
        "bilal": "winter",
    }
    return named.get(user, "other")


def rank_popularity(engine: MlEngine, seen: set[str]) -> list[str]:
    rows = [p for p in engine.index.products if str(p.get("id") or p.get("_id")) not in seen]
    rows.sort(key=lambda p: p.get("popularityIndex") or 0, reverse=True)
    return [str(p.get("id") or p.get("_id")) for p in rows]


def rank_minilm(engine: MlEngine, history: list[dict], seen: set[str]) -> list[str]:
    uvec = user_vector(engine.index, history)
    scored = []
    for i, p in enumerate(engine.index.products):
        pid = str(p.get("id") or p.get("_id"))
        if pid in seen:
            continue
        score = float(uvec @ engine.index.embeddings[i]) if uvec is not None else 0.0
        scored.append((pid, score))
    scored.sort(key=lambda x: x[1], reverse=True)
    return [pid for pid, _ in scored]


def rank_item_cf(engine: MlEngine, history: list[dict], interactions: list[dict], seen: set[str]) -> list[str]:
    scored = []
    for p in engine.index.products:
        pid = str(p.get("id") or p.get("_id"))
        if pid in seen:
            continue
        scored.append((pid, item_item_cf(history, pid, interactions)))
    scored.sort(key=lambda x: x[1], reverse=True)
    return [pid for pid, _ in scored]


def rank_collab(engine: MlEngine, model: dict, user: str, history: list[dict], seen: set[str]) -> list[str]:
    id_to_title = {str(p.get("id") or p.get("_id")): p["title"] for p in engine.index.products}
    titles = [id_to_title.get(str(row["id"]), "") for row in history]
    uvec = user_vector_for(model, user, titles)
    scored = []
    for p in engine.index.products:
        pid = str(p.get("id") or p.get("_id"))
        if pid in seen:
            continue
        scored.append((pid, score_item(model, uvec, p["title"])))
    scored.sort(key=lambda x: x[1], reverse=True)
    return [pid for pid, _ in scored]


def rank_hybrid(engine: MlEngine, model: dict, user: str, history: list[dict], seen: set[str]) -> list[str]:
    als = rank_collab(engine, model, user, history, seen)
    dense = rank_minilm(engine, history, seen)
    scores = {}
    for rank, pid in enumerate(als):
        scores[pid] = scores.get(pid, 0.0) + 1.0 / (60 + rank)
    for rank, pid in enumerate(dense):
        scores[pid] = scores.get(pid, 0.0) + 1.0 / (60 + rank)
    return [pid for pid, _ in sorted(scores.items(), key=lambda x: x[1], reverse=True)]


def rank_gbdt(engine: MlEngine, history: list[dict], interactions: list[dict], seen: set[str]) -> list[str]:
    ranked = engine.rank_user(history, {}, interactions, exclude=list(seen), limit=24)
    return [row["id"] for row in ranked["items"]]


def mean(xs):
    return round(float(np.mean(xs) if xs else 0.0), 4)


def main():
    os.environ.setdefault("HF_HOME", r"D:\MYAPPS\caches\huggingface")
    os.environ.setdefault("HUGGINGFACE_HUB_CACHE", r"D:\MYAPPS\caches\huggingface\hub")
    products = load_json(ROOT / "catalog.json")
    engine = MlEngine()
    engine.load_models()
    engine.set_catalog(products)
    users = demo_users()
    catalog_ids = {str(p["id"]) for p in products}

    methods = ["popularity", "minilm", "item_cf", "gbdt_loo", "als", "bpr", "als_minilm"]
    scores = {m: {"recall": [], "ndcg": [], "recs": [], "by_cluster": defaultdict(list)} for m in methods}

    for user, titles in users.items():
        if len(titles) < 2:
            continue
        held_title = titles[-1]
        hist_titles = titles[:-1]
        by_title = {p["title"]: p for p in products}
        held = str(by_title[held_title]["id"])
        history = [{"id": str(by_title[t]["id"]), "weight": 3 if i == 0 else 1} for i, t in enumerate(hist_titles)]
        seen = {h["id"] for h in history}
        train_inter = []
        for other, otitles in users.items():
            use = otitles[:-1] if other == user else otitles
            for i, t in enumerate(use):
                train_inter.append({"user": other, "id": str(by_title[t]["id"]), "title": t, "weight": 3 if i == 0 else 1})

        train_users = [u for u in users if u != user]
        X, y = build_xy(engine, train_users, train_inter)
        model = GradientBoostingClassifier(random_state=42, max_depth=2, n_estimators=80, learning_rate=0.08)
        model.fit(X, y)
        engine.ranker = model

        als = train_als(train_inter)
        bpr = train_bpr(train_inter)
        ranked = {
            "popularity": rank_popularity(engine, seen),
            "minilm": rank_minilm(engine, history, seen),
            "item_cf": rank_item_cf(engine, history, train_inter, seen),
            "gbdt_loo": rank_gbdt(engine, history, train_inter, seen),
            "als": rank_collab(engine, als, user, history, seen),
            "bpr": rank_collab(engine, bpr, user, history, seen),
            "als_minilm": rank_hybrid(engine, als, user, history, seen),
        }
        slice_name = cluster_of(user)
        for name, ids in ranked.items():
            rec = recall_at(ids, held)
            nd = ndcg_at(ids, held)
            scores[name]["recall"].append(rec)
            scores[name]["ndcg"].append(nd)
            scores[name]["recs"].append(ids)
            scores[name]["by_cluster"][slice_name].append(nd)

    report = {
        "users": len(users),
        "k": K,
        "protocol": "leave-one-out, full remaining catalog, GBDT trained on other users only",
        "methods": {},
    }
    for name in methods:
        slices = {
            sl: {"ndcg_at_5": mean(vals), "n": len(vals)}
            for sl, vals in sorted(scores[name]["by_cluster"].items())
        }
        report["methods"][name] = {
            "recall_at_5": mean(scores[name]["recall"]),
            "ndcg_at_5": mean(scores[name]["ndcg"]),
            "coverage_at_5": round(coverage(scores[name]["recs"], catalog_ids), 4),
            "slices": slices,
        }
    ART.mkdir(exist_ok=True)
    (ART / "rank-compare.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
