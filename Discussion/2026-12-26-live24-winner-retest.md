# 2026-12-26 — Live 24 retest of 50k winners

Saad said continue after the 50k combo search. Next check: same winners on the live 24-item catalog. Live search stays unchanged.

## Lock

- Catalog: `ml/catalog.json`, 24 products.
- Gold: primary 12, hard 12, noleak 8.
- Same live filters and RRF as `eval_retrievers_v2.py`.
- Title sanity required.
- No live swap from this run.

## Scores

Title sanity: MiniLM, BGE-base, E5-small, GTE-base all passed.

| Stack | Primary hit@5 / MRR | Hard hit@5 / MRR | Noleak hit@5 / MRR |
|---|---|---|---|
| Live MiniLM + BM25 | 1.00 / 1.00 | 1.00 / 1.00 | 0.38 / 0.20 |
| BGE-base + SPLADE | 1.00 / 0.92 | 1.00 / 0.96 | 0.88 / 0.83 |
| MiniLM + SPLADE | 1.00 / 0.92 | 1.00 / 0.92 | 0.88 / 0.65 |
| E5-small + BM25 | 1.00 / 1.00 | 1.00 / 1.00 | 0.38 / 0.30 |
| GTE-base + BM25 | 1.00 / 0.96 | 1.00 / 1.00 | 0.50 / 0.31 |

Live engine matched MiniLM + BM25 on all three sets.

BGE-base + SPLADE noleak wins: `cold season eastern top` rank 1, `bridal feet` rank 1, `slip ons` rank 1. Miss: `sleeveless piece`.

Primary rank-1 misses for BGE-base + SPLADE: `casual western jacket` put the tee first; `guest outfit for a shaadi` put khussa first. Both still in top 5.

## Read

50k H&M keyword winner does not stay the keyword winner on the live 24 shop. On 24, old pair is still best for keyword rank. BGE-base + SPLADE is clearly better when the query words are not in the product text.

No live swap yet.
