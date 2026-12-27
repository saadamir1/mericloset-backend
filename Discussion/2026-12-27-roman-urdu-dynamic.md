# 2026-12-27 — Roman Urdu word swap

Saad asked if the Roman Urdu swap can be dynamic instead of a few hardcoded words.

## What the code does now

- `QUERY_SYNONYMS` in `ml/engine.py` is a short list.
- Roman Urdu pair: `shaadi` / `shadi` → `wedding`.
- Other swaps: jewellery, hot weather, campus. Those are English, not Urdu.
- Budget parse also treats `sasta` as cheap.
- Catalog words such as lawn, khussa, mehndi, and khaddar stay as written. English models can match those when they are in the product text.

## Thought

- A bigger hardcoded list is still a list.
- A live translator or a multilingual model can be more open, but Roman Urdu is Latin script. Most models expect Urdu script or English. That path is not tested on this shop yet.
- Do not swap the live search until a test beats the current BGE-base + SPLADE path on the same gold queries.
