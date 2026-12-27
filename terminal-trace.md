# Terminal trace

## 2026-12-24

- Cloned backend to `D:\MYAPPS\mericloset-backend`
- `CONNECTION_STRING` is Atlas SRV; `querySrv ENOTFOUND` after public DNS retry
- Plan: memory Mongo binaries under `D:\MYAPPS\caches\mongodb-binaries`
- Downloaded MongoDB 7.0.16 zip to D:, extracted to `D:\MYAPPS\mongodb`
- `npm test` 4 passed; backend on port 3001 with `DEMO_MEMORY_DB=1`
- `/health` ok; catalog 24; login nia; for-you hybrid-rrf; metrics hybrid Recall@5 0.6667 vs popularity 0.3333
- ML sidecar on `127.0.0.1:3010` with uni-portfolio venv. HF cache `D:\MYAPPS\caches\huggingface`.
- `/health` now reports `ml: ready`. Search `footwear for a shaadi` → Gold khussa pair. For You source `trained-ranker`.
- Similar for Gold khussa now starts with Tan leather loafers after same-category lift.
- Gemini invalid key no longer retries 3 models; outfit returns in under 1s with heuristic note.
- `npm test` 4 passed. Backend 3001 + ML 3010 left running.

## 2026-12-25

- Atlas SRV host no longer exists in DNS. Started local mongod on 27017 with data on D:.
- Backend started with local Mongo URI on port 3001. Seeded 24 products. `/health` db connected, ml ready.
- Search shaadi → Gold khussa. For You source trained-ranker. Similar khussa → Tan leather loafers.
- Rank compare: `python ml/eval_rank.py` with uni-portfolio venv. Caches on D:.
- Retrain: `python ml/train_ranker.py`. Search eval unchanged. `npm test` 4 passed.
- Reseed local Mongo. Restart ML 3010. Browser: nia For You first item Black lawn with white border. Ask shaadi → Gold khussa.
- README rewrite only. No new install. API 3001 + ML 3010 left running.
- README pass 2: purpose, theme, store + intelligence jobs. No install.
- Closet PATCH notes live after API restart on 3001. Seed brand websites. No new install.
- README pass 3: closet-item routes, drop checkout from shop route list. API 3001 left running.
- README pass 4: AI-assisted closet wording. No install. API 3001 left running.
- README pass 5: recommendation module wording. No install. API 3001 left running.
- README pass 6: Heroku host 404. Local API 3001 still the working path. No install.
- README: Complete the look now documents look-list first. No API code change. Local 3001 left running.

## 2026-12-26

- Catalog count check: API `count` 24, ML health `products` 24, Mongo 24. Heroku products 404.
- Retriever trial: `python ml/experiments/eval_retrievers.py` with uni-portfolio venv. HF cache on D:. First GPU run OOM on 4 GB with two copies; reran on CPU. Scores in `ml/artifacts/retriever-trial.json`. Live MiniLM+BM25 kept. No new live install. API 3001 + ML 3010 left running.
- Retest: `python ml/experiments/eval_retrievers_v2.py` on CPU. Scores in `ml/artifacts/retriever-trial-v2.json`. Atlas DNS `mericloset.cvzzz.mongodb.net` does not exist. Live search `cold season eastern top` missed Chocolate khaddar in top 5. API 3001 + ML 3010 left running.
- H&M sample: downloaded `articles.csv` to `D:\MYAPPS\caches\hm-fashion\`. Ran `python ml/experiments/eval_hm_sample.py` on GPU. Scores in `ml/artifacts/retriever-trial-hm.json`. Live search unchanged. API 3001 + ML 3010 left running.
- Restarted mongod 27017, ML 3010, API 3001, shop 5174 after they were down.
- 50k H&M: `HM_SAMPLE_N=50000 python ml/experiments/eval_hm_sample.py`. MiniLM CPU + FashionCLIP GPU in parallel, then SPLADE. Cache `D:\MYAPPS\caches\hm-fashion\emb\50000\`. Scores in `ml/artifacts/retriever-trial-hm-50000.json`.
- Overnight combo search: `python ml/experiments/eval_hm_combos.py` with uni-portfolio venv. HF cache on D:. Scores in `ml/artifacts/retriever-trial-hm-50000-combos.json`. Marqo FashionCLIP failed to load. Live search unchanged. API 3001 + ML 3010 + shop 5174 left running.
- Live 24 winner retest: `python ml/experiments/eval_live24_winners.py`. Scores in `ml/artifacts/retriever-trial-live24-winners.json`. Live search unchanged.

## 2026-12-27

- Live search swap: `ml/engine.py` Ask path is BGE-base + SPLADE. MiniLM kept for similar / For You. `/index` skips rebuild when ids match.
- Restarted mongod 27017, ML 3010 with uni-portfolio venv, API 3001, shop 5174. HF cache on D:.
- Health: API ml ready, ML products 24. `bridal feet` → Gold khussa. `footwear for a shaadi` → Gold khussa. Search ~360 ms after cached index.
- Innovo 3000 / 5173 left running. Not committed.
- GitHub description updated with `gh repo edit` as saadamir1. No code push.
- Roman Urdu trials: Marian rejected (`shaadi` → martyr). Open dictionary noisy. hasyarshad translator + concat original won. Weights on `D:\MYAPPS\caches\hf-local\hasyarshad-src\export`. Restarted ML 3010 with uni-portfolio venv. Live Roman hit@5 1.00. Shop `dulhan ke joote` → Gold khussa. English gold unchanged. npm test 4 passed. 5174/3001/3010/27017 and Innovo 5173/3000 left up. Not committed.
- Brand billing: `npm test` 6 passed. Restarted API 3001 after freeing the old listener. Checkout session host `checkout.stripe.com`. Shopper and foreign-piece checkout returned 403. Test pay featured Blush formal straight pants until 2027-01-03. API 3001 left up. Not committed.
- Billing polish: restarted API 3001. Latest Checkout session branding_settings display_name MeriCloset, button #0d9488. Browser Stripe page title MeriCloset sandbox. API 3001 left up. Not committed.
- README: webhook line clarified. Stripe added to stack.
- README trim: dropped webhook teaching sentence. Billing table still lists the webhook path.
- README: BeautifulSoup named for the separate product scrape.
