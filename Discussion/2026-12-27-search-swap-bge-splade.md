# 2026-12-27 — Live Ask search swapped to BGE-base + SPLADE

Saad asked to swap live search.

## What changed

- Ask search: `BAAI/bge-base-en-v1.5` + `naver/splade-cocondenser-ensembledistil` + RRF.
- Same parse, price filter, query expand, and small occasion/colour bonus as before.
- For You and similar pieces stay MiniLM + trained GBDT.
- `/index` skips rebuild when product ids are unchanged, so search does not re-encode the catalog every time.

## Why this pair

- BGE-base reads meaning. Better when the query words are not in the product text.
- SPLADE is a learned keyword matcher. Stronger than BM25 on the 50k keyword test.
- Both models are pretrained. No new training on MeriCloset or H&M.

## Scores used for the swap

Live 24, meaning queries (noleak 8):
- Old MiniLM + BM25: hit@5 0.375, MRR 0.20
- New BGE-base + SPLADE: hit@5 0.875, MRR 0.83

Live 24, keyword queries (primary 12):
- Old: hit@5 1.00, MRR 1.00
- New: hit@5 1.00, MRR 0.92
- Right item still in top 5. First place slipped on 2 queries.

H&M 50k keyword:
- Old: hit@5 0.50, MRR 0.46
- New: hit@5 0.625, MRR 0.56

## Live check after swap

- `bridal feet` → Gold khussa pair first
- `footwear for a shaadi` → Gold khussa pair first
- `cold season eastern top` → Chocolate khaddar kurta first
- Similar for Gold khussa still MiniLM, first Tan leather loafers
