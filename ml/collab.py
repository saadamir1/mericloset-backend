"""Implicit collaborative filtering: ALS (Hu et al. 2008) and BPR."""
from __future__ import annotations

import numpy as np


def _index_maps(interactions: list[dict]):
    users = sorted({str(r["user"]) for r in interactions})
    items = sorted({str(r.get("title") or r.get("id")) for r in interactions})
    uix = {u: i for i, u in enumerate(users)}
    iix = {t: i for i, t in enumerate(items)}
    return users, items, uix, iix


def train_als(interactions: list[dict], factors: int = 16, reg: float = 0.08, alpha: float = 20.0, iters: int = 14, seed: int = 42):
    users, items, uix, iix = _index_maps(interactions)
    n_users, n_items = len(users), len(items)
    rng = np.random.default_rng(seed)
    X = 0.01 * rng.normal(size=(n_users, factors))
    Y = 0.01 * rng.normal(size=(n_items, factors))
    pref = [[] for _ in range(n_users)]
    conf = [[] for _ in range(n_users)]
    item_users = [[] for _ in range(n_items)]
    item_conf = [[] for _ in range(n_items)]
    for row in interactions:
        u = uix[str(row["user"])]
        i = iix[str(row.get("title") or row.get("id"))]
        c = 1.0 + alpha * float(row.get("weight") or 1)
        pref[u].append(i)
        conf[u].append(c)
        item_users[i].append(u)
        item_conf[i].append(c)

    def solve(factors_fixed, pairs, confs, n_out):
        out = np.zeros((n_out, factors))
        eye = reg * np.eye(factors)
        yt_y = factors_fixed.T @ factors_fixed
        for idx in range(n_out):
            if not pairs[idx]:
                out[idx] = rng.normal(scale=0.01, size=factors)
                continue
            A = yt_y + eye
            b = np.zeros(factors)
            for j, c in zip(pairs[idx], confs[idx]):
                y = factors_fixed[j]
                A = A + (c - 1.0) * np.outer(y, y)
                b = b + c * y
            out[idx] = np.linalg.solve(A, b)
        return out

    for _ in range(iters):
        X = solve(Y, pref, conf, n_users)
        Y = solve(X, item_users, item_conf, n_items)
    return {"users": users, "items": items, "user_f": X, "item_f": Y, "kind": "als"}


def train_bpr(interactions: list[dict], factors: int = 16, iters: int = 80, lr: float = 0.05, reg: float = 0.01, seed: int = 42):
    users, items, uix, iix = _index_maps(interactions)
    rng = np.random.default_rng(seed)
    X = 0.01 * rng.normal(size=(len(users), factors))
    Y = 0.01 * rng.normal(size=(len(items), factors))
    liked = {u: set() for u in users}
    pairs = []
    for row in interactions:
        u = str(row["user"])
        t = str(row.get("title") or row.get("id"))
        liked[u].add(t)
        pairs.append((uix[u], iix[t]))
    all_items = list(range(len(items)))
    for _ in range(iters):
        rng.shuffle(pairs)
        for u, i in pairs:
            neg = int(rng.choice(all_items))
            tries = 0
            while items[neg] in liked[users[u]] and tries < 8:
                neg = int(rng.choice(all_items))
                tries += 1
            xu, yi, yj = X[u], Y[i], Y[neg]
            x_uij = float(xu @ (yi - yj))
            sig = 1.0 / (1.0 + np.exp(np.clip(x_uij, -20, 20)))
            g_u = (1 - sig) * (yi - yj) - reg * xu
            g_i = (1 - sig) * xu - reg * yi
            g_j = -(1 - sig) * xu - reg * yj
            X[u] += lr * np.clip(g_u, -1.0, 1.0)
            Y[i] += lr * np.clip(g_i, -1.0, 1.0)
            Y[neg] += lr * np.clip(g_j, -1.0, 1.0)
            X[u] = np.clip(X[u], -5.0, 5.0)
            Y[i] = np.clip(Y[i], -5.0, 5.0)
            Y[neg] = np.clip(Y[neg], -5.0, 5.0)
    return {"users": users, "items": items, "user_f": X, "item_f": Y, "kind": "bpr"}


def fold_in_user(model: dict, history_titles: list[str], reg: float = 0.08, alpha: float = 20.0) -> np.ndarray | None:
    """Build a user vector from history when the shopper was not in the train matrix."""
    items = model["items"]
    iix = {t: i for i, t in enumerate(items)}
    Y = model["item_f"]
    idxs = [iix[t] for t in history_titles if t in iix]
    if not idxs:
        return None
    factors = Y.shape[1]
    A = reg * np.eye(factors) + Y.T @ Y
    b = np.zeros(factors)
    for i in idxs:
        y = Y[i]
        c = 1.0 + alpha
        A = A + (c - 1.0) * np.outer(y, y)
        b = b + c * y
    return np.linalg.solve(A, b)


def score_item(model: dict, user_vec: np.ndarray | None, title: str) -> float:
    if user_vec is None:
        return 0.0
    iix = {t: i for i, t in enumerate(model["items"])}
    i = iix.get(title)
    if i is None:
        return 0.0
    return float(user_vec @ model["item_f"][i])


def user_vector_for(model: dict, user: str | None, history_titles: list[str]) -> np.ndarray | None:
    if user and user in model["users"]:
        return model["user_f"][model["users"].index(user)]
    return fold_in_user(model, history_titles)
