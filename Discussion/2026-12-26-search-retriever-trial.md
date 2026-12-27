# 2026-12-26 — Search retriever trial

Saad: test FashionCLIP / BGE / SPLADE against MiniLM + BM25. Replace only if they score better. Also asked whether the resume line “500+ scraped products” is real.

## Catalog count (verified this turn)

- Live API `GET /api/v1/products?limit=1` → `count: 24`
- ML health `:3010` → `products: 24`
- Local Mongo `mericloset.products` → 24
- `scripts/seedDemo.js` PRODUCTS → 24 handwritten titles
- `ml/catalog.json` → 24
- Resume 500+ BeautifulSoup line is in `portfolio-django` `populate_data.py`, not in mericloset FE/BE
- GitHub code search: no BeautifulSoup in mericloset-backend
- FE `Product.ts` still has `scrapedAt`
- 2024 backend loaded catalog from Excel upload (`routes/uploadRoutes.js`), not a scrape script in this repo
- Old Heroku API returns 404
- Old 500-row dump: **not found** on this machine
- Do not scrape brand sites to raise a resume number

## Clarify

1. Job: rank catalog products for a shopper query. Output is a ranked id list.
2. Clock: query time. No train split for retrieval.
3. Catalog now: 24 demo pieces. A later larger catalog is possible. This trial uses the live 24.
4. Champion: `parse+bm25+minilm+rrf` in `ml/engine.py`.
5. Saved champion score: gold n=12, hybrid hit@5 1.0, MRR 1.0 (`ml/artifacts/search-eval.json`).
6. Primary gold: frozen `ml/gold_queries.json` (12).
7. Primary set is saturated. Decision metric if champion stays 1.0/1.0: secondary gold `ml/gold_queries_hard.json`.
8. Secondary queries were written before any candidate score.
9. Score: hit@5 first, then MRR. Same `hard_filter` price cut as live search.
10. Replace only if the candidate hybrid is strictly better on the deciding metric and not worse on primary hit@5.
11. Keep a keyword lane. Do not use image search on SVG tiles.
12. One change per trial vs champion.
13. Industry (not this catalog): FashionCLIP dense beat BM25 on H&M; SPLADE beat both as a sparse lane. Must remeasure here.
14. Out of scope: For You ranker, catalog growth, resume rewrite.

## Score contract

- Primary: original 12, hybrid hit@5, then MRR
- Secondary: hard gold, hybrid hit@5, then MRR
- Guardrail: primary hit@5 must not drop
- Budget: 4 candidate families, CPU/GPU local, no live swap until scores land

## Scores (CPU, 24 products)

This trial expands the query and applies the live price filter before ranking. Old `search-eval.json` scored raw BM25, so that BM25 line is not the same path.

| Stack | Primary hit@5 | Primary MRR | Hard hit@5 | Hard MRR |
|---|---|---|---|---|
| Live MiniLM + BM25 | 1.00 | 1.00 | 1.00 | 1.00 |
| BGE + BM25 | 1.00 | 1.00 | 1.00 | 1.00 |
| CLIP + BM25 | 0.92 | 0.76 | 1.00 | 0.90 |
| FashionCLIP + BM25 | 0.92 | 0.83 | 0.92 | 0.88 |
| MiniLM + SPLADE | 1.00 | 0.92 | 1.00 | 0.92 |
| FashionCLIP + SPLADE | 1.00 | 0.87 | 0.92 | 0.88 |

Dense-only BGE MRR was a bit higher than MiniLM (0.96 vs 0.90 primary). Hybrid is the live path. BGE hybrid tied. It did not win.

## Pick

Keep MiniLM + BM25. No candidate beat the live hybrid.

## Limits

- Catalog is 24. Both gold sets are still easy here.
- Old 500-product dump was not found. Resume 500+ is not verified in these repos.
- Do not scrape brand sites to raise that number.
