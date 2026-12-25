# MeriCloset — Backend

API for [MeriCloset](https://github.com/saadamir1/mericloset), a BSc Computer Science final year project by **Ammar Bin Yasir**, **Saad Amir**, and **Talha Tanveer**.

## What it does

- JWT auth for shoppers, brands, and admins (admin routes now check the admin role)
- Product catalog, categories, brands, uploads
- **ML sidecar** (`ml/`, port 3010):
  - `sentence-transformers/all-MiniLM-L6-v2` for meaning search and similar pieces
  - trained `GradientBoostingClassifier` for For You
  - query parse for occasion, colour, budget, and a few Urdu/English synonyms (`shaadi` → wedding)
- Hybrid fallback ranker stays if the sidecar is down
- Outfit builder, complete-the-look, dupes, explain, Milo (Gemini optional)
- Closet, favorites, tracking, Stripe + COD
- Local demo DB: if Atlas/configured Mongo is down, an in-memory Mongo starts and seeds a catalog

## Stack

Node.js · Express · MongoDB (Mongoose) · JWT · bcrypt · Multer · Stripe · Gemini API

## Running it locally

```bash
git clone https://github.com/saadamir1/mericloset-backend.git
cd mericloset-backend
npm install
```

`.env`:

```env
PORT=3000
API_URL=/api/v1
CORS_ORIGIN=http://localhost:5173
CONNECTION_STRING=mongodb://localhost:27017/mericloset
JWT_SECRET=your_jwt_secret
STRIPE_SECRET_KEY=your_stripe_secret_key
GEMINI_API_KEY=your_gemini_api_key
```

If `CONNECTION_STRING` cannot be reached, the server falls back to a local demo database and seeds products when the catalog is empty.

```bash
pip install -r ml/requirements.txt
npm test
npm run ml:train
npm run ml
npm start
```

Keep `npm run ml` running in a second terminal. It loads MiniLM on CPU.

Health: [http://localhost:3000/health](http://localhost:3000/health) — `ok` is true only when Mongo is connected.

Demo logins: `nia@demo.mericloset.local` / `omar@...` / `sara@...` / `admin@...` with password `Demo123!`

## Intelligence API

`POST /api/v1/intelligence/smart-search`  
`GET /api/v1/intelligence/for-you/:userId`  
`GET /api/v1/intelligence/similar/:productId`  
`GET /api/v1/intelligence/metrics`  
`GET /api/v1/intelligence/complete-the-look/:productId`  
`GET /api/v1/intelligence/trending`  
`POST /api/v1/intelligence/explain`  
`POST /api/v1/intelligence/outfit-builder`  
`GET /api/v1/intelligence/dupes/:productId`

## Honest limits

- No CLIP visual retrieval — catalog photos in the demo are colour cards
- Search gold set is 12 queries on this 24-item catalog
- Ranker trains on a 30-shopper demo taste log. Holdout is 3 of those users, not a public click log
- ALS and BPR were tried on the same leave-one-out split and lost to the current GBDT ranker on this 24-item catalog
- Gemini is optional; heuristics still answer if the key is missing

## About this project

University FYP by Ammar Bin Yasir, Saad Amir, and Talha Tanveer.

- GitHub: [github.com/saadamir1](https://github.com/saadamir1)
- LinkedIn: [in/saadamir](https://linkedin.com/in/saadamir)
