# 2026-12-27 — Roman Urdu search audit

Saad asked to close this chapter at a high end: dynamic Roman Urdu, tested, not a longer hardcoded list.

## Code facts

- Live Ask path is `parse+splade+bge+rrf` in `ml/engine.py`.
- `expand_query` still rewrites `shaadi` / `shadi` to `wedding` before BGE and SPLADE.
- Other hardcoded swaps: jewellery, hot weather, campus. `sasta` sets a cheap budget in `parse_query`.
- Catalog text is English, with Pakistani product words kept as written: lawn, khussa, mehndi, khaddar.
- Live catalog is 24. Similar and For You stay MiniLM.
- Existing gold: primary 12, hard 12, noleak 8. Those files stay the English guardrail.

## Industry

- E-commerce cross-lingual search often translates the query, then searches the English index (Walmart, AliExpress).
- Multilingual dense models drop hard on Roman Urdu. One 2026 retrieval note: BGE-M3 Recall@5 99% on Urdu script vs 40% on Roman Urdu.
- Small Roman Urdu to English translators exist on Hugging Face. They are not yet scored on this shop.

## Locked job

- Input: shopper Ask query, English or Roman Urdu or mixed.
- Output: same 24-item ranking path after the query is understood.
- Out of scope: fine-tune BGE/SPLADE on 24 items, scrape, fake shoppers, Urdu-script catalog.

## Score contract

- Primary slice: 12 frozen Roman Urdu queries. Metric: hit@5, then MRR.
- Guardrail: English primary hit@5 stays 1.00. Hard hit@5 stays 1.00. Noleak hit@5 does not fall below the live 0.875.
- English queries must not be rewritten.
- Lift bar: Roman hit@5 must beat the live champion. If the live champion already scores high, the new path must still win or tie without an English drop, and it must not depend on adding more fashion word swaps.
- Trial 0 uses the live sidecar. Later trials must not load a second full sidecar on CPU. RAM is tight.

## Roman gold (frozen before translator output)

See `ml/experiments/gold_queries_roman.json`.

## Trial result (same day)

- Trial 0 live: Roman hit@5 0.8333, MRR 0.6875. Misses: `dulhan ke joote`, `daftar ke joote`.
- Marian `Tahir64506/marian-ru-en`: rejected. Rewrote English. `shaadi` became martyr. Roman hit@5 stayed 0.8333.
- Open Roman Urdu dictionary: rejected. Missing `joote` / `dulhan` / `daftar`. `mardon` mapped to a wrong gloss.
- hasyarshad translate-only: Roman hit@5 0.9167, but `garmi ke halkay kapray` missed.
- Winner: detect Roman Urdu, translate, search original + English. Live Roman hit@5 1.00, MRR 0.8125. English primary/hard/noleak unchanged.
- Limit: translator can leave `joote` untranslated. `daftar ke joote` still hits Tan leather loafers in top 5, not first.
