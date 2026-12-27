"""MeriCloset ML engine.

Models:
- BAAI/bge-base-en-v1.5                   Ask search dense retrieval
- naver/splade-cocondenser-ensembledistil Ask search sparse retrieval
- hasyarshad/roman-urdu-translator        Roman Urdu Ask queries → English
- sentence-transformers/all-MiniLM-L6-v2  similar pieces + For You
- sklearn GradientBoostingClassifier      trained personal ranker
"""
from __future__ import annotations

import json
import math
import os
import re
from pathlib import Path

import joblib
import numpy as np
import torch
from sklearn.ensemble import GradientBoostingClassifier

from roman_nmt.query import understand_query

ROOT = Path(__file__).resolve().parent
ART = ROOT / "artifacts"
ART.mkdir(exist_ok=True)

MINILM_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
BGE_MODEL = "BAAI/bge-base-en-v1.5"
SPLADE_MODEL = "naver/splade-cocondenser-ensembledistil"
BGE_QUERY_PREFIX = "Represent this sentence for searching relevant passages: "

COLOR_WORDS = {
    "black": ["black", "charcoal"],
    "white": ["white", "ivory", "cream"],
    "green": ["green", "sage", "mint", "emerald", "olive", "teal"],
    "maroon": ["maroon", "crimson", "red"],
    "gold": ["gold", "mustard"],
    "navy": ["navy", "blue", "ink"],
    "beige": ["beige", "tan", "brown", "chocolate"],
    "pink": ["pink", "blush"],
}
OCCASIONS = ["eid", "wedding", "office", "casual", "mehndi", "formal"]
QUERY_SYNONYMS = [
    (r"\bshaadi\b", "wedding"),
    (r"\bshadi\b", "wedding"),
    (r"\bjewellery\b", "earrings accessory"),
    (r"\bjewelry\b", "earrings accessory"),
    (r"\bhot weather\b", "summer lawn"),
    (r"\bcampus\b", "casual"),
]
CATEGORIES = {
    "kurta": ["kurta", "angrakha", "suit"],
    "lawn": ["lawn"],
    "shoes": ["khussa", "loafers", "footwear", "shoes"],
    "tee": ["tee", "tshirt", "t-shirt", "shirt"],
    "accessory": ["earrings", "shawl", "tote", "bag", "jewellery", "jewelry"],
}


def product_text(p: dict) -> str:
    colors = " ".join(p.get("colors") or [])
    tags = " ".join(p.get("tags") or [])
    return " ".join(
        str(x)
        for x in [
            p.get("title"),
            p.get("brand"),
            p.get("category"),
            p.get("material"),
            p.get("occasion"),
            colors,
            tags,
            p.get("description"),
        ]
        if x
    )


def tokenize(text: str) -> list[str]:
    return [t for t in re.split(r"[^a-z0-9]+", str(text).lower()) if len(t) > 1]


def expand_query(query: str) -> str:
    low = str(query or "").strip().lower()
    for pat, repl in QUERY_SYNONYMS:
        low = re.sub(pat, repl, low)
    return low


def parse_query(query: str) -> dict:
    q = str(query or "").strip()
    low = expand_query(q)
    parsed = {"raw": q, "max_price": None, "colors": [], "occasions": [], "hints": []}
    m = re.search(r"(?:under|below|less than|upto|up to)\s*(\d{3,6})", low)
    if m:
        parsed["max_price"] = int(m.group(1))
    if re.search(r"\b(cheap|budget|sasta)\b", low):
        parsed["max_price"] = parsed["max_price"] or 3000
    for fam, words in COLOR_WORDS.items():
        if any(re.search(rf"\b{re.escape(w)}\b", low) for w in words):
            parsed["colors"].append(fam)
    for occ in OCCASIONS:
        if re.search(rf"\b{occ}\b", low):
            parsed["occasions"].append(occ)
    for hint, words in CATEGORIES.items():
        if any(re.search(rf"\b{re.escape(w)}\b", low) for w in words):
            parsed["hints"].append(hint)
    return parsed


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    na = float(np.linalg.norm(a))
    nb = float(np.linalg.norm(b))
    if na == 0 or nb == 0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))


class SpladeEncoder:
    def __init__(self, model_id: str):
        from transformers import AutoModelForMaskedLM, AutoTokenizer

        self.tokenizer = AutoTokenizer.from_pretrained(model_id)
        self.model = AutoModelForMaskedLM.from_pretrained(model_id)
        self.model.eval()

    def encode(self, texts: list[str]) -> np.ndarray:
        rows = []
        with torch.no_grad():
            for i in range(0, len(texts), 8):
                batch = texts[i : i + 8]
                tokens = self.tokenizer(
                    batch, return_tensors="pt", truncation=True, max_length=128, padding=True
                )
                logits = self.model(**tokens).logits
                weights = torch.log1p(torch.relu(logits))
                mask = tokens["attention_mask"].unsqueeze(-1)
                vec = torch.max(weights * mask, dim=1).values
                rows.append(vec.cpu().numpy())
        return np.vstack(rows).astype(np.float32)


class CatalogIndex:
    def __init__(self):
        self.products: list[dict] = []
        self.by_id: dict[str, dict] = {}
        self.texts: list[str] = []
        self.embeddings: np.ndarray | None = None
        self.search_embeddings: np.ndarray | None = None
        self.splade_docs: np.ndarray | None = None
        self.df: dict[str, int] = {}
        self.doc_tokens: list[list[str]] = []

    def build(self, products: list[dict], encode_fn, encode_search_fn, encode_splade_fn):
        self.products = products
        self.by_id = {str(p.get("id") or p.get("_id")): p for p in products}
        self.texts = [product_text(p) for p in products]
        self.embeddings = np.asarray(encode_fn(self.texts), dtype=np.float32)
        self.search_embeddings = np.asarray(encode_search_fn(self.texts), dtype=np.float32)
        self.splade_docs = np.asarray(encode_splade_fn(self.texts), dtype=np.float32)
        self.doc_tokens = [tokenize(t) for t in self.texts]
        df: dict[str, int] = {}
        for toks in self.doc_tokens:
            for t in set(toks):
                df[t] = df.get(t, 0) + 1
        self.df = df

    def bm25(self, query: str, k1: float = 1.4, b: float = 0.75) -> list[tuple[str, float]]:
        q_toks = tokenize(query)
        n = len(self.products) or 1
        avgdl = sum(len(t) for t in self.doc_tokens) / n
        scores = []
        for i, p in enumerate(self.products):
            toks = self.doc_tokens[i]
            tf: dict[str, int] = {}
            for t in toks:
                tf[t] = tf.get(t, 0) + 1
            score = 0.0
            dl = len(toks) or 1
            for qt in q_toks:
                if qt not in tf:
                    continue
                df = self.df.get(qt, 0)
                idf = math.log((n - df + 0.5) / (df + 0.5) + 1)
                freq = tf[qt]
                score += idf * (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * dl / avgdl))
            scores.append((str(p.get("id") or p.get("_id")), score))
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores

    def dense(self, query_vec: np.ndarray) -> list[tuple[str, float]]:
        scores = []
        for i, p in enumerate(self.products):
            scores.append((str(p.get("id") or p.get("_id")), cosine(query_vec, self.embeddings[i])))
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores

    def dense_search(self, query_vec: np.ndarray) -> list[tuple[str, float]]:
        scores = []
        for i, p in enumerate(self.products):
            scores.append((str(p.get("id") or p.get("_id")), cosine(query_vec, self.search_embeddings[i])))
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores

    def splade(self, query_vec: np.ndarray) -> list[tuple[str, float]]:
        scores = self.splade_docs @ query_vec
        order = np.argsort(-scores)
        return [(str(self.products[i].get("id") or self.products[i].get("_id")), float(scores[i])) for i in order]


def rrf(lists: list[list[str]], k: int = 60) -> list[tuple[str, float]]:
    scores: dict[str, float] = {}
    for lst in lists:
        for rank, pid in enumerate(lst):
            scores[pid] = scores.get(pid, 0.0) + 1.0 / (k + rank + 1)
    return sorted(scores.items(), key=lambda x: x[1], reverse=True)


def hard_filter(products: list[dict], parsed: dict) -> list[dict]:
    out = []
    for p in products:
        if parsed.get("max_price") and float(p.get("price") or 0) > parsed["max_price"]:
            continue
        out.append(p)
    return out or products


FEATURE_NAMES = [
    "minilm_user",
    "cf",
    "tfidf_user",
    "price_affinity",
    "occasion_match",
    "color_match",
    "log_pop",
    "same_category",
]


def _history_ids(history: list[dict]) -> list[tuple[str, float]]:
    rows = []
    for row in history or []:
        pid = str(row.get("id") or row.get("product") or "")
        if pid:
            rows.append((pid, float(row.get("weight") or 1)))
    return rows


def user_vector(index: CatalogIndex, history: list[dict]) -> np.ndarray | None:
    if index.embeddings is None:
        return None
    acc = None
    wsum = 0.0
    id_to_i = {str(p.get("id") or p.get("_id")): i for i, p in enumerate(index.products)}
    for pid, w in _history_ids(history):
        i = id_to_i.get(pid)
        if i is None:
            continue
        vec = index.embeddings[i] * w
        acc = vec if acc is None else acc + vec
        wsum += w
    if acc is None or wsum == 0:
        return None
    return acc / wsum


def item_item_cf(history: list[dict], candidate: str, interactions: list[dict]) -> float:
    hist = {pid for pid, _ in _history_ids(history)}
    if not hist:
        return 0.0
    users_by_item: dict[str, set[str]] = {}
    for row in interactions or []:
        uid = str(row.get("user") or "")
        pid = str(row.get("id") or row.get("product") or "")
        if uid and pid:
            users_by_item.setdefault(pid, set()).add(uid)
    cand_users = users_by_item.get(candidate, set())
    if not cand_users:
        return 0.0
    score = 0.0
    for seen in hist:
        seen_users = users_by_item.get(seen, set())
        if not seen_users:
            continue
        inter = len(cand_users & seen_users)
        denom = math.sqrt(len(cand_users) * len(seen_users)) or 1
        score += inter / denom
    return score


def tfidf_user_score(index: CatalogIndex, history: list[dict], cand_i: int) -> float:
    hist = _history_ids(history)
    if not hist:
        return 0.0
    id_to_i = {str(p.get("id") or p.get("_id")): i for i, p in enumerate(index.products)}
    bags = []
    for pid, w in hist:
        i = id_to_i.get(pid)
        if i is None:
            continue
        bags.append((set(index.doc_tokens[i]), w))
    cand = set(index.doc_tokens[cand_i])
    if not bags or not cand:
        return 0.0
    score = 0.0
    wsum = 0.0
    for bag, w in bags:
        inter = len(bag & cand)
        denom = math.sqrt(len(bag) * len(cand)) or 1
        score += w * inter / denom
        wsum += w
    return score / (wsum or 1)


def feature_row(index: CatalogIndex, product: dict, history: list[dict], profile: dict, interactions: list[dict], uvec) -> list[float]:
    pid = str(product.get("id") or product.get("_id"))
    id_to_i = {str(p.get("id") or p.get("_id")): i for i, p in enumerate(index.products)}
    i = id_to_i[pid]
    minilm_user = cosine(uvec, index.embeddings[i]) if uvec is not None else 0.0
    hist_prices = []
    hist_cats = []
    for hid, _ in _history_ids(history):
        hp = index.by_id.get(hid)
        if hp:
            hist_prices.append(float(hp.get("price") or 0))
            hist_cats.append(str(hp.get("category") or ""))
    avg_price = sum(hist_prices) / len(hist_prices) if hist_prices else float(product.get("price") or 1)
    price = float(product.get("price") or 0)
    ratio = price / (avg_price or 1)
    if 0.7 <= ratio <= 1.3:
        price_aff = 1.0
    elif 0.5 <= ratio <= 1.6:
        price_aff = 0.7
    else:
        price_aff = 0.35
    occasions = [str(x).lower() for x in (profile or {}).get("occasions") or []]
    colors = [str(x).lower() for x in (profile or {}).get("colors") or []]
    occ_match = 1.0 if str(product.get("occasion") or "").lower() in occasions else 0.0
    pcolors = " ".join(product.get("colors") or []).lower()
    color_match = 1.0 if any(c in pcolors for c in colors) else 0.0
    same_cat = 1.0 if hist_cats and str(product.get("category") or "") == max(set(hist_cats), key=hist_cats.count) else 0.0
    return [
        minilm_user,
        item_item_cf(history, pid, interactions),
        tfidf_user_score(index, history, i),
        price_aff,
        occ_match,
        color_match,
        math.log1p(float(product.get("popularityIndex") or 0)),
        same_cat,
    ]


class MlEngine:
    def __init__(self):
        self.bi = None
        self.search_bi = None
        self.splade = None
        self.ce = None
        self.ranker = None
        self.index = CatalogIndex()
        self.ready = False

    def load_models(self):
        os.environ.setdefault("HF_HOME", r"D:\MYAPPS\caches\huggingface")
        os.environ.setdefault("HUGGINGFACE_HUB_CACHE", r"D:\MYAPPS\caches\huggingface\hub")
        from sentence_transformers import SentenceTransformer

        self.bi = SentenceTransformer(MINILM_MODEL, device="cpu")
        self.search_bi = SentenceTransformer(BGE_MODEL, device="cpu")
        self.splade = SpladeEncoder(SPLADE_MODEL)
        ranker_path = ART / "ranker.joblib"
        if ranker_path.exists():
            self.ranker = joblib.load(ranker_path)
        self.ready = True

    def encode(self, texts: list[str]) -> np.ndarray:
        return np.asarray(self.bi.encode(texts, normalize_embeddings=True, show_progress_bar=False))

    def encode_search_docs(self, texts: list[str]) -> np.ndarray:
        return np.asarray(self.search_bi.encode(texts, normalize_embeddings=True, show_progress_bar=False))

    def encode_search_query(self, texts: list[str]) -> np.ndarray:
        payload = [BGE_QUERY_PREFIX + t for t in texts]
        return np.asarray(self.search_bi.encode(payload, normalize_embeddings=True, show_progress_bar=False))

    def encode_splade(self, texts: list[str]) -> np.ndarray:
        return self.splade.encode(texts)

    def set_catalog(self, products: list[dict]):
        clean = []
        for p in products:
            row = dict(p)
            row["id"] = str(p.get("id") or p.get("_id"))
            if hasattr(p.get("category"), "get"):
                row["category"] = p["category"].get("name") or str(p["category"])
            elif not isinstance(p.get("category"), str):
                row["category"] = str(p.get("category") or "")
            clean.append(row)
        self.index.build(clean, self.encode, self.encode_search_docs, self.encode_splade)

    def search(self, query: str, limit: int = 12, profile: dict | None = None) -> dict:
        understood, roman_meta = understand_query(query)
        parsed = parse_query(understood)
        expanded = expand_query(understood)
        pool = hard_filter(self.index.products, parsed)
        pool_ids = {str(p.get("id") or p.get("_id")) for p in pool}
        q_vec = self.encode_search_query([expanded])[0]
        dense = [(i, s) for i, s in self.index.dense_search(q_vec) if i in pool_ids]
        q_splade = self.encode_splade([expanded])[0]
        sparse = [(i, s) for i, s in self.index.splade(q_splade) if i in pool_ids]
        fused = rrf([[i for i, _ in dense], [i for i, _ in sparse]])
        reranked = []
        hint_cats = {
            "shoes": "footwear",
            "accessory": "accessories",
            "tee": "ready to wear",
            "lawn": "unstitched",
        }
        for pid, rrf_score in fused:
            p = self.index.by_id[pid]
            bonus = 0.0
            text = product_text(p).lower()
            if parsed["occasions"] and str(p.get("occasion") or "").lower() in parsed["occasions"]:
                bonus += 0.02
            if parsed["colors"] and any(c in text for fam in parsed["colors"] for c in COLOR_WORDS[fam]):
                bonus += 0.015
            for hint in parsed["hints"]:
                want = hint_cats.get(hint)
                if want and want in str(p.get("category") or "").lower():
                    bonus += 0.02
                if hint in text:
                    bonus += 0.01
            if profile:
                for occ in profile.get("occasions") or []:
                    if str(occ).lower() == str(p.get("occasion") or "").lower():
                        bonus += 0.008
            reranked.append((pid, float(rrf_score) + bonus))
        reranked.sort(key=lambda x: x[1], reverse=True)
        items = []
        for pid, score in reranked[:limit]:
            items.append({"id": pid, "score": round(score, 4), "product": self.index.by_id[pid]})
        return {
            "algorithm": "roman-nmt+parse+splade+bge+rrf",
            "models": {
                "retriever": BGE_MODEL,
                "sparse": SPLADE_MODEL,
                "roman_urdu": "hasyarshad/roman-urdu-translator",
                "ranker": "sklearn.GradientBoostingClassifier",
            },
            "parsed": parsed,
            "expanded_query": expanded,
            "roman_urdu": roman_meta.get("roman_urdu"),
            "translated_query": roman_meta.get("translated_query"),
            "items": items,
        }

    def similar(self, product_id: str, limit: int = 8) -> dict:
        pid = str(product_id)
        if pid not in self.index.by_id:
            # try match mongo ids stored as id
            for p in self.index.products:
                if str(p.get("_id") or "") == pid or str(p.get("id")) == pid:
                    pid = str(p.get("id") or p.get("_id"))
                    break
        if pid not in self.index.by_id:
            return {"algorithm": "minilm-similar", "items": []}
        i = next(n for n, p in enumerate(self.index.products) if str(p.get("id") or p.get("_id")) == pid)
        base = self.index.by_id[pid]
        scored = []
        for j, p in enumerate(self.index.products):
            oid = str(p.get("id") or p.get("_id"))
            if oid == pid:
                continue
            score = cosine(self.index.embeddings[i], self.index.embeddings[j])
            if str(p.get("category") or "") == str(base.get("category") or ""):
                score += 0.12
            scored.append((oid, score))
        scored.sort(key=lambda x: x[1], reverse=True)
        items = [{"id": oid, "score": round(s, 4), "product": self.index.by_id[oid]} for oid, s in scored[:limit]]
        return {
            "algorithm": "minilm-cosine+category",
            "model": "sentence-transformers/all-MiniLM-L6-v2",
            "items": items,
        }

    def rank_user(self, history: list[dict], profile: dict, interactions: list[dict], exclude: list[str], limit: int = 12) -> dict:
        seen = {pid for pid, _ in _history_ids(history)} | {str(x) for x in exclude or []}
        uvec = user_vector(self.index, history)
        rows = []
        for p in self.index.products:
            pid = str(p.get("id") or p.get("_id"))
            if pid in seen:
                continue
            feats = feature_row(self.index, p, history, profile or {}, interactions or [], uvec)
            cf_n = min(float(feats[1]), 1.0)
            if self.ranker is not None:
                model_p = float(self.ranker.predict_proba([feats])[0][1])
                proba = 0.50 * model_p + 0.35 * float(feats[0]) + 0.15 * cf_n
            else:
                proba = 0.45 * feats[0] + 0.25 * cf_n + 0.15 * feats[2] + 0.15 * feats[6] / 4
            reasons = []
            if feats[0] > 0.25:
                reasons.append("matches pieces you viewed")
            if feats[1] > 0:
                reasons.append("similar shoppers")
            if feats[4] or feats[5]:
                reasons.append("fits your style quiz")
            if not reasons:
                reasons.append("popular right now")
            rows.append((pid, proba, reasons, feats))
        rows.sort(key=lambda x: x[1], reverse=True)
        # light MMR on brand/category
        selected = []
        rest = rows[:]
        while rest and len(selected) < limit:
            best_i = 0
            best = -1e9
            for i, (pid, score, reasons, feats) in enumerate(rest):
                crowd = 0.0
                p = self.index.by_id[pid]
                for spid, *_ in selected:
                    sp = self.index.by_id[spid]
                    if p.get("brand") == sp.get("brand"):
                        crowd = max(crowd, 0.55)
                    if p.get("category") == sp.get("category"):
                        crowd = max(crowd, 0.45)
                mmr = 0.72 * score - 0.28 * crowd
                if mmr > best:
                    best = mmr
                    best_i = i
            selected.append(rest.pop(best_i))
        source = "trained-ranker" if history else ("cold-start-profile" if (profile or {}).get("occasions") or (profile or {}).get("colors") else "trending")
        return {
            "source": source,
            "algorithm": "minilm+cf+trained-gbdt+mmr",
            "models": {
                "encoder": "sentence-transformers/all-MiniLM-L6-v2",
                "ranker": "sklearn.GradientBoostingClassifier" if self.ranker is not None else "feature-blend-fallback",
            },
            "items": [
                {
                    "id": pid,
                    "score": round(score, 4),
                    "reasons": reasons,
                    "product": self.index.by_id[pid],
                }
                for pid, score, reasons, _ in selected
            ],
        }

    def outfit(self, occasion: str, seed_id: str | None, profile: dict | None, limit: int = 4) -> dict:
        seed = None
        if seed_id and str(seed_id) in self.index.by_id:
            seed = self.index.by_id[str(seed_id)]
        if seed is None:
            occ = (occasion or "casual").lower()
            cands = [p for p in self.index.products if occ in product_text(p).lower()]
            seed = (cands or self.index.products)[0]
        query = f"{occasion} outfit with {seed.get('title')} {seed.get('colors')}"
        searched = self.search(query, limit=16, profile=profile)
        look = [seed]
        used_cats = {str(seed.get("category"))}
        for row in searched["items"]:
            p = row["product"]
            pid = str(p.get("id") or p.get("_id"))
            if pid == str(seed.get("id") or seed.get("_id")):
                continue
            cat = str(p.get("category") or "")
            if cat in used_cats and len(look) < 3:
                continue
            look.append(p)
            used_cats.add(cat)
            if len(look) >= limit + 1:
                break
        return {
            "algorithm": "bge-splade+category-spread",
            "occasion": occasion,
            "products": look,
            "anchor": seed.get("title"),
        }


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))
