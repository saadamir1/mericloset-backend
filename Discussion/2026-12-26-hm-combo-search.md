# 2026-12-26 — Other search combos on H&M 50k

Saad asked to search online for pairs other than FashionCLIP + SPLADE, test them, and see if any get close to MiniLM + BM25. He is asleep. Live search stays unchanged.

## Clarify audit

1. Project: `D:\MYAPPS\mericloset-backend`. Experiment only. Live `ml/engine.py` stays MiniLM + BM25 + RRF.
2. Catalog: H&M `articles.csv` text, sample 50,000, seed 42, gold ids pinned. Cache `D:\MYAPPS\caches\hm-fashion\emb\50000\`.
3. Gold: `ml/gold_queries_hm.json`. 8 keyword + 8 meaning. Meaning leaks 0.
4. Champion on this 50k: old MiniLM + BM25. Keyword hit@5 0.50, MRR 0.4606. Meaning hit@5 0.00, MRR 0.004.
5. Failed pair: FashionCLIP + SPLADE. Keyword hit@5 0.25, MRR 0.244. Meaning hit@5 0.00.
6. BM25 alone already matches champion hit@5 0.50, MRR 0.4407. MiniLM alone keyword hit@5 0.50, MRR 0.3107.
7. Live shop catalog is 24. This H&M test is not a resume number.
8. Models stay pretrained. No H&M fine-tune tonight.
9. RAM ~3 GB free. GPU 4 GB, ML sidecar already using some. Encode one model at a time.
10. Out of scope: live swap, 100k, scrape, Mongo reseed, resume edit.

## Score lock

- Same 50k sample, same gold, same RRF as live (`engine.rrf`).
- Primary: keyword hit@5. Secondary: keyword MRR, then meaning hit@5 / MRR.
- Close to champion: keyword hit@5 >= 0.50 and keyword MRR >= 0.41.
- Beat champion: keyword hit@5 > 0.50, or hit@5 tie and MRR > 0.4606, and meaning not worse.
- Guardrail: do not change live search from this overnight run.
- Budget: overnight. One GPU encode at a time. CPU for BM25 / TF-IDF / scoring.

## Industry combos to test

Sources: WANDS hybrid benchmark; Scientific Reports 2026 e-commerce search; MTEB small retrievers; H&M Moda write-up; SPLADE-v3; ESCI hybrid + rerank.

Tried tonight, pretrained only:

- Dense: MiniLM L6, MiniLM L12, multi-qa MiniLM, BGE-small, BGE-base, E5-small-v2, E5-base-v2, GTE-small, GTE-base, mpnet, Arctic-s, FashionCLIP, CLIP ViT-B/32, Marqo FashionCLIP if it loads.
- Sparse: BM25, TF-IDF, SPLADE.
- Hybrid RRF: each dense + BM25; each dense + SPLADE; MiniLM + BM25 + SPLADE.
- Rerank: `cross-encoder/ms-marco-MiniLM-L-6-v2` on top 50 of champion and of the best first-stage hybrid.

Not tried: H&M fine-tune, FashionSigLIP (`open_clip` not installed), 100k.

## Status

Finished. Scores in `ml/artifacts/retriever-trial-hm-50000-combos.json`. Live search unchanged.

## Scores on 50k

Champion MiniLM + BM25 keyword: hit@5 0.50, MRR 0.4606. Meaning hit@5 0.00.

Best keyword pair: **BGE-base + SPLADE**. hit@1 0.50, hit@5 0.625, MRR 0.5567. Meaning still 0.00.

Other keyword hit@5 0.625, weaker MRR than BGE-base + SPLADE:
- MiniLM + SPLADE: MRR 0.4728
- GTE-base + SPLADE: MRR 0.4173
- MultiQA MiniLM + SPLADE: MRR 0.4101
- BGE-base alone: MRR 0.3324
- MiniLM + BM25 + cross-encoder: MRR 0.3374, hit@1 dropped to 0.125

Close, did not beat: BM25, BGE-small + BM25, GTE-small + BM25, Arctic-s + BM25, BGE-base + BM25, GTE-base + BM25.

Meaning: 3 pairs found 1 of 8 (`cold infant footwear`):
- E5-small + BM25: hit@5 0.125, rank 1. Keyword MRR 0.3921, below champion.
- GTE-base + BM25: hit@5 0.125, rank 1. Keyword MRR 0.4365, below champion.
- GTE-small + BM25: hit@5 0.125, rank 2. Keyword MRR 0.4336, below champion.

FashionCLIP + SPLADE stayed weak: keyword hit@5 0.25. Marqo FashionCLIP did not load. Cross-encoder on BGE-base + SPLADE hurt keyword scores.

Gold is only 8 + 8 queries. One extra hit moves hit@5 by 0.125.

## Easy summary

Job: find a search pair that can match or beat MiniLM + BM25 on H&M 50k.
Start score: keyword hit@5 0.50 / MRR 0.46. Meaning 0.
End score: BGE-base + SPLADE keyword hit@5 0.625 / MRR 0.56. Meaning still 0.

Steps done:
1. Locked the 50k gold test.
2. Searched hybrid / fashion / rerank options.
3. Encoded new models on the cached 50k texts.
4. Scored dense, sparse, hybrid, and rerank pairs.

Tried:
- FashionCLIP pairs — rejected — still below MiniLM + BM25
- BGE / GTE / E5 / Arctic + BM25 — close — keyword near champion, not better
- MiniLM + SPLADE — kept as runner-up — keyword hit@5 0.625
- BGE-base + SPLADE — picked on this test — best keyword hit@5 and MRR
- Cross-encoder rerank — rejected — keyword MRR fell

Picked: no live swap yet. Overnight lock was experiment only.
Why: BGE-base + SPLADE won keyword on this 50k gold. Meaning is still almost empty. Gold is small.

Still open: live 24-item retest, then Saad decides swap.
