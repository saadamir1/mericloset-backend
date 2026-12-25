"""Trial: pairwise GBDT ranker (feature diffs) vs current pointwise GBDT."""
from __future__ import annotations

import json
import os
from pathlib import Path

import numpy as np
from sklearn.ensemble import GradientBoostingClassifier

from engine import ART, MlEngine, feature_row, load_json, user_vector
from eval_rank import K, coverage, ndcg_at, recall_at
from taste_log import demo_users

ROOT = Path(__file__).resolve().parent


def pair_rows(engine, users, interactions):
    by_user = {}
    for row in interactions:
        by_user.setdefault(row["user"], []).append(row)
    X, y = [], []
    rng = np.random.default_rng(42)
    catalog = engine.index.products
    for user in users:
        hist_all = by_user.get(user, [])
        liked = {r["id"] for r in hist_all}
        uvec = user_vector(engine.index, hist_all)
        pos, neg = [], []
        for p in catalog:
            feats = feature_row(engine.index, p, hist_all, {}, interactions, uvec)
            (pos if p["id"] in liked else neg).append(feats)
        if not pos or not neg:
            continue
        for pf in pos:
            for _ in range(min(4, len(neg))):
                nf = neg[int(rng.integers(0, len(neg)))]
                diff = (np.asarray(pf) - np.asarray(nf)).tolist()
                X.append(diff)
                y.append(1)
                X.append((-np.asarray(diff)).tolist())
                y.append(0)
    return np.asarray(X, dtype=float), np.asarray(y, dtype=int)


def rank_pairwise(engine, model, history, interactions, seen):
    uvec = user_vector(engine.index, history)
    rows = []
    feats = []
    ids = []
    for p in engine.index.products:
        pid = str(p["id"])
        if pid in seen:
            continue
        ids.append(pid)
        feats.append(feature_row(engine.index, p, history, {}, interactions, uvec))
    # Score each item against a dummy zero vector via pairwise win probability.
    zero = np.zeros(len(feats[0]))
    for pid, f in zip(ids, feats):
        diff = (np.asarray(f) - zero).reshape(1, -1)
        score = float(model.predict_proba(diff)[0][1])
        rows.append((pid, score))
    rows.sort(key=lambda x: x[1], reverse=True)
    return [pid for pid, _ in rows]


def main():
    os.environ.setdefault("HF_HOME", r"D:\MYAPPS\caches\huggingface")
    os.environ.setdefault("HUGGINGFACE_HUB_CACHE", r"D:\MYAPPS\caches\huggingface\hub")
    products = load_json(ROOT / "catalog.json")
    engine = MlEngine()
    engine.load_models()
    engine.set_catalog(products)
    users = demo_users()
    catalog_ids = {str(p["id"]) for p in products}
    recalls, ndcgs, recs = [], [], []

    for user, titles in users.items():
        by_title = {p["title"]: p for p in products}
        held = str(by_title[titles[-1]]["id"])
        history = [{"id": str(by_title[t]["id"]), "weight": 3 if i == 0 else 1} for i, t in enumerate(titles[:-1])]
        seen = {h["id"] for h in history}
        train_inter = []
        for other, otitles in users.items():
            use = otitles[:-1] if other == user else otitles
            for i, t in enumerate(use):
                train_inter.append({"user": other, "id": str(by_title[t]["id"]), "title": t, "weight": 3 if i == 0 else 1})
        train_users = [u for u in users if u != user]
        X, y = pair_rows(engine, train_users, train_inter)
        model = GradientBoostingClassifier(random_state=42, max_depth=2, n_estimators=80, learning_rate=0.08)
        model.fit(X, y)
        ids = rank_pairwise(engine, model, history, train_inter, seen)
        recalls.append(recall_at(ids, held))
        ndcgs.append(ndcg_at(ids, held))
        recs.append(ids)

    report = {
        "trial": "pairwise_gbdt",
        "users": len(users),
        "k": K,
        "recall_at_5": round(float(np.mean(recalls)), 4),
        "ndcg_at_5": round(float(np.mean(ndcgs)), 4),
        "coverage_at_5": round(coverage(recs, catalog_ids), 4),
        "baseline_gbdt_ndcg_at_5": 0.8147,
    }
    (ART / "rank-pairwise.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
