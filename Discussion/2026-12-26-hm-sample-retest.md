# 2026-12-26 — H&M sample search retest

Saad asked to test the new pair quickly on a bigger catalog. Also asked if MeriCloset models were trained, whether we need all 105k, and whether this test belongs on the resume.

## Score lock

- Offline only. Live shop stays on 24 products and MiniLM + BM25.
- Catalog: H&M `articles.csv` text. No images.
- Full file: 105,542 rows. Test sample: 2,000 unique name+colour rows, seed 42.
- Old pair: MiniLM + BM25 + RRF.
- New pair: FashionCLIP + SPLADE + RRF.
- Two sets of 8: keyword queries, and meaning queries with no shared content words.
- Primary: hit@5. Secondary: MRR, then hit@1.
- This test is for us. Do not put H&M counts on the resume.

## Training fact

- MiniLM, FashionCLIP, SPLADE: pretrained. Not trained on MeriCloset.
- BM25: keyword formula. Not a trained model.
- For You GBDT: trained on 30 demo shoppers and the 24-item catalog. 648 train rows.

## Scores on 2,000 H&M items

| Pair | Keyword hit@5 / MRR | Meaning hit@5 / MRR |
|---|---|---|
| Old MiniLM + BM25 | 1.00 / 0.77 | 0.13 / 0.14 |
| New FashionCLIP + SPLADE | 0.88 / 0.74 | 0.00 / 0.03 |

MiniLM title check passed. FashionCLIP title check missed 20 of 40.

Keep live MiniLM + BM25. The new pair did not win on this bigger sample.

## 50,000 follow-up

Saad asked for a bigger set than 2,000, then 50k first because time was short. Same gold queries. MiniLM on CPU and FashionCLIP on GPU ran together. SPLADE ran after. Embeddings cached on D:.

| Pair | Keyword hit@5 / MRR | Meaning hit@5 / MRR |
|---|---|---|
| Old MiniLM + BM25 | 0.50 / 0.46 | 0.00 / 0.00 |
| New FashionCLIP + SPLADE | 0.25 / 0.24 | 0.00 / 0.00 |

On 50k, both pairs miss the meaning queries. Old pair still wins keyword search. Title check also got harder: MiniLM missed 18 of 40, FashionCLIP missed 38 of 40. Keep live MiniLM + BM25. Did not run 100k.
