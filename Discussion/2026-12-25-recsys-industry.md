# 25 Dec 2026 — For You vs industry recsys

Saad asked if the recommendation module is professional, and to add real ML if industry practice says so. Not rules.

## What industry shops do

- Two-stage: retrieve candidates, then rank. Lamoda home feed uses ALS + bestsellers, then a CatBoost reranker and MMR. [Lamoda 2025](https://habr.com/ru/companies/lamoda/articles/943272/)
- Fashion hybrids: ASOS / Zalando mix collaborative filtering with content embeddings, then learning-to-rank. Offline score is Recall / NDCG. [ASOS](https://arxiv.org/abs/1803.07679) · [Zalando](https://dl.acm.org/doi/abs/10.1145/3109859.3109897)
- ZOZO two-tower + vector search is for a large catalog. Set aside here.

## What we already had

MiniLM content + item-item CF + trained GradientBoosting ranker + MMR. That is a real small two-stage demo.

## Trials on the same leave-one-out split (30 demo shoppers, 24 items)

Primary: NDCG@5. Full remaining catalog.

| Method | Recall@5 | NDCG@5 |
|---|---|---|
| Popularity | 0.20 | 0.12 |
| ALS | 0.23 | 0.17 |
| MiniLM | 0.70 | 0.49 |
| Item-item CF | 0.97 | 0.67 |
| BPR | 0.97 | 0.69 |
| Pairwise GBDT | 0.77 | 0.48 |
| GBDT + BPR feature | 0.97 | 0.78 |
| Current GBDT ranker | 0.97 | 0.81 |

Keep: current GBDT. Retrain on the 30-shopper log. Seed those taste views into local Mongo so live CF is not only 3 people.

Reject on this catalog: ALS, BPR as the ranker, BPR as an extra GBDT feature, pairwise GBDT, two-tower, CLIP.

Holdout of 3 named users stayed Recall@5 0.67. Do not put these toy scores on the GitHub profile.
