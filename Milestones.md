# Milestones

1. 2024 — University FYP API (Ammar, Saad, Talha)
2. 2026-09 — Heuristic intelligence engine + Gemini optional
3. 2026-12-24 — Hybrid ranker, eval, demo seed, health/JWT/sort/admin fixes. Seeded eval: hybrid Recall@5 0.67 vs popularity 0.33
4. 2026-12-24 — MiniLM + trained GBDT sidecar on :3010. Search gold hit@5 1.00. Ranker holdout Recall@5 0.67 vs popularity 0.00
5. 2026-12-25 — Atlas host gone. Local MongoDB 7 started on 27017. Backend 3001 + ML 3010 live again.
6. 2026-12-25 — Recsys industry check. ALS/BPR/pairwise tried and rejected. GBDT retrained on 30 demo shoppers. Live seed now has taste-cluster views.
7. 2026-12-25 — README rewritten: sidecar, For You mix, train/seed, honest limits.
8. 2026-12-25 — README expanded: API purpose, catalog theme, store jobs, intelligence jobs.
9. 2026-12-25 — Closet notes PATCH, duplicate-safe add, brand website seed.
10. 2026-12-25 — README matches closet API: closet-item routes, brand store links, no shopper checkout.
11. 2026-12-25 — README names AI jobs: Ask, For You, similar pieces, outfits, Milo.
12. 2026-12-25 — README names the recommendation module: two-stage For You, style quiz, similar, look, dupes, fallback.
13. 2026-12-25 — README check: Complete the look plain wording. Old Heroku API 404.
14. 2026-12-25 — README: Complete the look uses the look list first; old hybrid is backup.
15. 2026-12-26 — Retriever trial on the 24-item catalog. FashionCLIP, CLIP, BGE, and SPLADE did not beat MiniLM + BM25. Live search stays. Catalog count is 24. Resume 500+ scrape is not in this repo.
16. 2026-12-26 — Retest with meaning queries. Live MiniLM + BM25 fails when the query words are not in the product text. No live swap yet. Atlas hostname does not resolve, so 500 is not verified.
17. 2026-12-26 — H&M text sample of 2,000. Old MiniLM + BM25 beat FashionCLIP + SPLADE. Live search stays. This test is not a resume number.
18. 2026-12-26 — H&M 50k text test. Old pair still beat FashionCLIP + SPLADE. Meaning queries missed for both. Live search stays.
19. 2026-12-26 — Other 50k combos tested. BGE-base + SPLADE won keyword. Meaning still almost empty. Live search not swapped.
20. 2026-12-26 — Live 24 retest. Old pair still best on keyword rank. BGE-base + SPLADE wins meaning queries. Live search stays.
21. 2026-12-27 — Live Ask search swapped to BGE-base + SPLADE. Meaning queries much better. For You and similar stay MiniLM.
22. 2026-12-27 — GitHub repo description now names BGE-base + SPLADE search.
23. 2026-12-27 — Roman Urdu swap is still a short hardcoded list. Dynamic path not built. Multilingual test not run.
24. 2026-12-27 — Roman Urdu Ask now translates, then searches. Frozen Roman gold hit@5 1.00. English gold unchanged.
25. 2026-12-27 — Brand Stripe billing: Checkout, confirm, webhook, Featured products. Test mode.
26. 2026-12-27 — Stripe Checkout branded MeriCloset for Featured listing pay.
27. 2026-12-27 — API README now explains the Stripe webhook in one line.
28. 2026-12-27 — API README webhook copy trimmed. Path stays in the billing table.
29. 2026-12-27 — API README names BeautifulSoup for the separate product scrape.
