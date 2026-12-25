"""Trial: add BPR score as one extra GBDT feature. Same leave-one-out split."""
from __future__ import annotations

import json
import os
from pathlib import Path

import numpy as np
from sklearn.ensemble import GradientBoostingClassifier

from collab import score_item, train_bpr, user_vector_for
from engine import ART, MlEngine, feature_row, load_json, user_vector
from eval_rank import K, coverage, ndcg_at, recall_at
from taste_log import demo_users
from train_ranker import build_xy

ROOT = Path(__file__).resolve().parent


def feats_with_bpr(engine, product, history, interactions, uvec, bpr, user, titles):
    base = feature_row(engine.index, product, history, {}, interactions, uvec)
    bvec = user_vector_for(bpr, user, titles)
    return base + [score_item(bpr, bvec, product["title"])]


def build_xy_bpr(engine, users, interactions, bpr):
    X, y = [], []
    by_user = {}
    for row in interactions:
        by_user.setdefault(row["user"], []).append(row)
    id_to_title = {str(p["id"]): p["title"] for p in engine.index.products}
    for user in users:
        hist_all = by_user.get(user, [])
        liked = {r["id"] for r in hist_all}
        for p in engine.index.products:
            if p["id"] in liked:
                hist = [r for r in hist_all if r["id"] != p["id"]]
                label = 1
            else:
                hist = hist_all
                label = 0
            inter = [r for r in interactions if not (r["user"] == user and r["id"] == p["id"] and label == 1)]
            uvec = user_vector(engine.index, hist)
            titles = [id_to_title.get(str(r["id"]), "") for r in hist]
            X.append(feats_with_bpr(engine, p, hist, inter, uvec, bpr, user, titles))
            y.append(label)
    return np.asarray(X, dtype=float), np.asarray(y, dtype=int)


def rank_gbdt_bpr(engine, model, history, interactions, seen, bpr, user):
    uvec = user_vector(engine.index, history)
    id_to_title = {str(p["id"]): p["title"] for p in engine.index.products}
    titles = [id_to_title.get(str(h["id"]), "") for h in history]
    rows = []
    for p in engine.index.products:
        pid = str(p["id"])
        if pid in seen:
            continue
        feats = feats_with_bpr(engine, p, history, interactions, uvec, bpr, user, titles)
        proba = float(model.predict_proba([feats])[0][1])
        score = 0.50 * proba + 0.35 * float(feats[0]) + 0.15 * min(float(feats[1]), 1.0)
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
        bpr = train_bpr(train_inter)
        train_users = [u for u in users if u != user]
        X, y = build_xy_bpr(engine, train_users, train_inter, bpr)
        model = GradientBoostingClassifier(random_state=42, max_depth=2, n_estimators=80, learning_rate=0.08)
        model.fit(X, y)
        ids = rank_gbdt_bpr(engine, model, history, train_inter, seen, bpr, user)
        recalls.append(recall_at(ids, held))
        ndcgs.append(ndcg_at(ids, held))
        recs.append(ids)

    report = {
        "trial": "gbdt_plus_bpr_feature",
        "users": len(users),
        "k": K,
        "recall_at_5": round(float(np.mean(recalls)), 4),
        "ndcg_at_5": round(float(np.mean(ndcgs)), 4),
        "coverage_at_5": round(coverage(recs, catalog_ids), 4),
        "baseline_gbdt_ndcg_at_5": 0.8147,
    }
    (ART / "rank-bpr-feature.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
