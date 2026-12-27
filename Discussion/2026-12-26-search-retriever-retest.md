# 2026-12-26 — Search retriever retest

Saad: the first trial looked too weak for the other models. Recheck properly. Also asked if 24 is small and whether to scrape more. Atlas is down; he says the old DB held 500 products.

## Why the first read was incomplete

- BGE + BM25 tied the live hybrid at hit@5 1.00 and MRR 1.00. It was the same level. It did not win.
- SPLADE alone also hit 1.00 on both sets. Hard-set MRR was 1.00.
- BM25 alone also scored 1.00 after the live query expansion.
- FashionCLIP hit@5 was 0.92, not a collapse. MRR was lower.
- CLIP was the weak one.
- 24 products make hit@5 easy. A model can miss rank 1 and still hit@5.

## Recheck plan

1. Confirm CLIP / FashionCLIP vectors. Transformers 5 returns a pooler object. Check that pooler matches the projected text vector, and that a khussa query sits closer to khussa text than to a tee.
2. Title sanity: each dense model must rank a product title back to that same product at rank 1. If this fails, the trial is invalid.
3. Re-score primary 12, hard 12, and a new no-overlap set. No-overlap queries were written so the target text does not share those query words.
4. Report hit@1, hit@5, and MRR. hit@1 is the stricter rank check.
5. Keep MiniLM + BM25 unless another hybrid is strictly better on hit@5, then MRR, and does not lose the title sanity check.

## Recheck scores

Title sanity: MiniLM, BGE, and FashionCLIP passed. CLIP missed one title, so CLIP stays out.

| Stack | Keyword hit@5 / MRR | Meaning hit@5 / MRR |
|---|---|---|
| Live MiniLM + BM25 | 1.00 / 1.00 | 0.38 / 0.20 |
| BGE + BM25 | 1.00 / 1.00 | 0.38 / 0.26 |
| MiniLM alone | 1.00 / 0.90 | 0.88 / 0.64 |
| SPLADE alone | 1.00 / 0.90 | 0.75 / 0.63 |
| FashionCLIP alone | 0.92 / 0.68 | 0.75 / 0.62 |
| FashionCLIP + SPLADE | 1.00 / 0.87 | 0.75 / 0.71 |
| MiniLM + SPLADE | 1.00 / 0.92 | 0.88 / 0.65 |

Live check: `cold season eastern top` put Chocolate khaddar kurta 9th. `bridal feet` put Gold khussa pair 4th.

The first test was too easy. The old queries shared words with the product text, so BM25 looked perfect. On meaning queries, live search is weak. No full swap yet: FashionCLIP + SPLADE wins the meaning set, but loses keyword MRR.

## Atlas

- `.env` still points at `mericloset.cvzzz.mongodb.net`
- DNS name does not exist. Product count on Atlas: **not verified**
- Local Mongo count remains 24
