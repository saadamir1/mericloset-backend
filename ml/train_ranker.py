"""Train the personal ranker on taste-cluster implicit feedback."""
from __future__ import annotations

import json
import os
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import roc_auc_score

from engine import ART, FEATURE_NAMES, MlEngine, feature_row, load_json, user_vector

ROOT = Path(__file__).resolve().parent

# Taste clusters. Labels are implicit likes, not future leakage from the ranker.
USERS = {
    "nia": ["Sage embroidered lawn kurta", "Ivory chikankari lawn suit", "Printed lawn 3-piece teal", "Mint lawn dupatta set", "Sky blue cambric suit"],
    "sara": ["Maroon festive angrakha", "Emerald mehndi lehenga kurti", "Gold tissue festive kurta", "Crimson velvet shawl", "Pearl drop earrings", "Gold khussa pair"],
    "omar": ["Navy office cotton kurta", "Beige linen kurta", "Tan leather loafers", "Charcoal waistcoat", "White oversized shirt"],
    "hana": ["Sage embroidered lawn kurta", "Mint lawn dupatta set", "Ivory chikankari lawn suit", "Black lawn with white border"],
    "zain": ["Everyday black tee", "Ink blue denim jacket", "Olive cargo trousers", "Woven tote bag", "Tan leather loafers"],
    "maha": ["Gold tissue festive kurta", "Maroon festive angrakha", "Pearl drop earrings", "Crimson velvet shawl"],
    "bilal": ["Chocolate khaddar kurta", "Navy office cotton kurta", "Charcoal waistcoat", "Beige linen kurta"],
    "iqra": ["Printed lawn 3-piece teal", "Sky blue cambric suit", "Sage embroidered lawn kurta", "Blush formal straight pants"],
    "danish": ["Everyday black tee", "White oversized shirt", "Ink blue denim jacket", "Olive cargo trousers"],
    "laiba": ["Emerald mehndi lehenga kurti", "Gold khussa pair", "Pearl drop earrings", "Gold tissue festive kurta"],
}

HOLD_OUT = {"laiba", "danish", "iqra"}


def title_map(products):
    return {p["title"]: p for p in products}


def interactions_from_users(products):
    by_title = title_map(products)
    rows = []
    for user, titles in USERS.items():
        for i, title in enumerate(titles):
            rows.append({"user": user, "id": by_title[title]["id"], "weight": 3 if i == 0 else 1})
    return rows


def build_xy(engine: MlEngine, users, interactions):
    """Leave-one-out features: a liked item is scored from the user's other likes only."""
    X, y = [], []
    by_user = {}
    for row in interactions:
        by_user.setdefault(row["user"], []).append(row)
    for user in users:
        hist_all = by_user.get(user, [])
        liked = {r["id"] for r in hist_all}
        profile = {}
        for p in engine.index.products:
            if p["id"] in liked:
                hist = [r for r in hist_all if r["id"] != p["id"]]
                label = 1
            else:
                hist = hist_all
                label = 0
            inter = [r for r in interactions if not (r["user"] == user and r["id"] == p["id"] and label == 1)]
            uvec = user_vector(engine.index, hist)
            feats = feature_row(engine.index, p, hist, profile, inter, uvec)
            X.append(feats)
            y.append(label)
    return np.asarray(X, dtype=float), np.asarray(y, dtype=int)


def recall_ndcg(engine, users, interactions, k=5):
    by_user = {}
    for row in interactions:
        by_user.setdefault(row["user"], []).append(row)
    recalls, ndcgs = [], []
    pop_recalls = []
    for user in users:
        hist_all = by_user[user]
        if len(hist_all) < 2:
            continue
        held = hist_all[-1]["id"]
        hist = hist_all[:-1]
        inter = [r for r in interactions if not (r["user"] == user and r["id"] == held)]
        ranked = engine.rank_user(hist, {}, inter, exclude=[], limit=k)
        ids = [row["id"] for row in ranked["items"]]
        hit = 1.0 if held in ids else 0.0
        recalls.append(hit)
        dcg = 0.0
        for i, pid in enumerate(ids):
            if pid == held:
                dcg = 1.0 / np.log2(i + 2)
        ndcgs.append(dcg)
        pop = sorted(engine.index.products, key=lambda p: p.get("popularityIndex") or 0, reverse=True)
        pop_ids = [p["id"] for p in pop if p["id"] not in {h["id"] for h in hist}][:k]
        pop_recalls.append(1.0 if held in pop_ids else 0.0)
    return {
        "users": len(recalls),
        "ranker_recall_at_k": round(float(np.mean(recalls) if recalls else 0), 4),
        "ranker_ndcg_at_k": round(float(np.mean(ndcgs) if ndcgs else 0), 4),
        "popularity_recall_at_k": round(float(np.mean(pop_recalls) if pop_recalls else 0), 4),
        "k": k,
    }


def main():
    os.environ.setdefault("HF_HOME", r"D:\MYAPPS\caches\huggingface")
    os.environ.setdefault("HUGGINGFACE_HUB_CACHE", r"D:\MYAPPS\caches\huggingface\hub")
    products = load_json(ROOT / "catalog.json")
    engine = MlEngine()
    engine.load_models()
    engine.set_catalog(products)
    interactions = interactions_from_users(products)
    train_users = [u for u in USERS if u not in HOLD_OUT]
    X, y = build_xy(engine, train_users, interactions)
    model = GradientBoostingClassifier(random_state=42, max_depth=2, n_estimators=80, learning_rate=0.08)
    model.fit(X, y)
    ART.mkdir(exist_ok=True)
    joblib.dump(model, ART / "ranker.joblib")
    engine.ranker = model

    Xt, yt = build_xy(engine, list(HOLD_OUT), interactions)
    auc = float(roc_auc_score(yt, model.predict_proba(Xt)[:, 1])) if len(set(yt)) > 1 else 0.0
    ranking = recall_ndcg(engine, list(HOLD_OUT), interactions, k=5)
    importance = {name: round(float(v), 4) for name, v in zip(FEATURE_NAMES, model.feature_importances_)}
    report = {
        "train_users": train_users,
        "holdout_users": sorted(HOLD_OUT),
        "train_rows": int(len(y)),
        "holdout_auc": round(auc, 4),
        "feature_importance": importance,
        "ranking": ranking,
        "model": "GradientBoostingClassifier",
        "encoder": "sentence-transformers/all-MiniLM-L6-v2",
    }
    (ART / "ranker-eval.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
