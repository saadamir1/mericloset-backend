# MeriCloset — Backend

API for [MeriCloset](https://github.com/saadamir1/mericloset). Original 2024 work was a BSc Computer Science final year project by **Ammar Bin Yasir**, **Saad Amir**, and **Talha Tanveer**. The later upgrade finishes the recommendation engine the FYP pitched, and tightens auth, health, sort fields, and local demo ops.

## What it does

- JWT auth for shoppers, brands, and admins (admin routes now check the admin role)
- Product catalog, categories, brands, uploads
- **Hybrid ranker** (`services/hybridRanker.js`):
  - retrieve: item-item CF on views/favorites, TF-IDF content, style profile, popularity
  - fuse with Reciprocal Rank Fusion
  - MMR diversity so one brand/category does not crowd the list
  - cold start from quiz/profile + trending
- Offline eval: leave-one-out Recall@K, NDCG@K, coverage, intra-list diversity vs popularity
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
npm test
npm run eval
npm start
```

Health: [http://localhost:3000/health](http://localhost:3000/health) — `ok` is true only when Mongo is connected.

Demo logins: `nia@demo.mericloset.local` / `omar@...` / `sara@...` / `admin@...` with password `Demo123!`

## Intelligence API

`POST /api/v1/intelligence/smart-search`  
`GET /api/v1/intelligence/for-you/:userId`  
`GET /api/v1/intelligence/metrics`  
`GET /api/v1/intelligence/complete-the-look/:productId`  
`GET /api/v1/intelligence/trending`  
`POST /api/v1/intelligence/explain`  
`POST /api/v1/intelligence/outfit-builder`  
`GET /api/v1/intelligence/dupes/:productId`

## Honest limits

- No two-tower / CLIP visual retrieval — catalog photos in the demo are placeholders
- Eval runs on the seeded implicit-feedback set, not a public fashion click log
- Gemini is optional; heuristics still answer if the key is missing

## About this project

University FYP by Ammar Bin Yasir, Saad Amir, and Talha Tanveer. Later upgrade: hybrid ranker, eval, closet wiring, and backend ops fixes.

- GitHub: [github.com/saadamir1](https://github.com/saadamir1)
- LinkedIn: [in/saadamir](https://linkedin.com/in/saadamir)
