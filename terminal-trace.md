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
