# MeriCloset API

This is the Express API for [MeriCloset](https://github.com/saadamir1/mericloset), an AI-assisted closet across brands. It stores the catalog, accounts, closet notes, and brand store links. The recommendation module — Ask search, For You, similar pieces, and outfits — runs as AI jobs in a Python sidecar on port **3010**.

Shop repo: [saadamir1/mericloset](https://github.com/saadamir1/mericloset)

## Purpose

Give the shop one backend for three jobs:

1. Hold a multi-brand catalog: products, brands, brand website links. Product scrape used BeautifulSoup.
2. Remember the shopper: login, wishlist, closet, notes, views, favourites.
3. Help them choose with the recommendation module: ask-search, For You, similar pieces, outfits, and Milo chat.

Purchase stays on the brand store. Brands can pay with Stripe Checkout to feature a piece for 7 days. Shopper checkout stays off.

## Theme of the product

The catalog is occasion and everyday wear: lawn, festive, western, office, footwear, jewellery. Demo shoppers have different tastes, so For You can change from one login to another.

## What the API covers

**Store**
- JWT auth for shoppers, brands, and admins
- Products, categories, brands, image upload, catalog sheet upload
- Favorites, tracking, closet items, closet notes, feedback, reviews
- Adding the same piece twice keeps one closet row
- Brand `website` links so the shop can open the official store
- Brand billing: Stripe Checkout, webhook, and confirm. Paid pieces appear on `GET /products/featured`

**Recommendation module**

This is the live recommender. The shop For You page calls `/api/v1/intelligence/for-you/:userId`.

| Job | How it works |
|---|---|
| Ask search | Reads occasion, colour, and budget. Mixes BGE-base meaning match with SPLADE keyword search. Roman Urdu queries are translated to English, then searched with the original words. `shaadi` still maps to wedding. |
| For You | Two-stage rank: MiniLM content match and collaborative filtering, then a trained Gradient Boosting ranker. Then diversifies the list. Style-quiz fields can steer a cold start. |
| Similar pieces | MiniLM nearest items, with a same-category lift. |
| Outfit / look | Complete the look, outfit builder, cheaper dupes, short explain notes |
| Complete the look | On a product page, this strip uses the look list (words, colour, price). The older related-piece list is used only if that first request fails. |
| Fallback | If the sidecar is down, a hybrid ranker still answers. |

Gemini is optional for Milo and outfit notes. If the key is missing, the API still replies with heuristics.

## Stack

Node.js · Express · MongoDB · JWT · Stripe · Python · BeautifulSoup · sentence-transformers · scikit-learn

## Run locally

Need Node.js, Python 3, and MongoDB. If the configured Mongo URL is down, the API starts a local demo database and seeds the catalog when it is empty.

```bash
git clone https://github.com/saadamir1/mericloset-backend.git
cd mericloset-backend
npm install
pip install -r ml/requirements.txt
```

Create `.env`:

```env
PORT=3000
API_URL=/api/v1
CONNECTION_STRING=mongodb://localhost:27017/mericloset
JWT_SECRET=your_jwt_secret
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
FRONTEND_URL=http://127.0.0.1:5174
GEMINI_API_KEY=your_gemini_api_key
ML_URL=http://127.0.0.1:3010
```

`STRIPE_SECRET_KEY` is for brand Featured billing, in Stripe test mode. Shoppers still buy on the brand store. Point the webhook at `/api/v1/billing/webhook`.

```bash
npm test
npm run ml:train
npm run ml
npm start
```

Keep `npm run ml` in a second terminal. It loads BGE-base + SPLADE for Ask search, and MiniLM for similar pieces and For You, on CPU. `npm run ml:train` writes the local ranker file. `npm run ml:rank-eval` scores that ranker.

Health: [http://localhost:3000/health](http://localhost:3000/health)  
`ok` is true when Mongo is connected. `ml` is `ready` when the sidecar is up.

Reseed demo data: `npm run seed`

Demo logins, password `Demo123!`:

- `nia@demo.mericloset.local` — lawn
- `omar@demo.mericloset.local` — menswear
- `sara@demo.mericloset.local` — festive
- `admin@demo.mericloset.local`
- Brand: `khaadi@demo.mericloset.local` — login as seller

## Recommendation API

| Method | Path |
|---|---|
| `POST` | `/api/v1/intelligence/smart-search` |
| `GET` | `/api/v1/intelligence/for-you/:userId` |
| `GET` | `/api/v1/intelligence/similar/:productId` |
| `GET` | `/api/v1/intelligence/metrics` |
| `GET` | `/api/v1/intelligence/complete-the-look/:productId` |
| `GET` | `/api/v1/intelligence/trending` |
| `POST` | `/api/v1/intelligence/explain` |
| `POST` | `/api/v1/intelligence/outfit-builder` |
| `GET` | `/api/v1/intelligence/dupes/:productId` |

Other shop routes live under `/api/v1/users`, `/products`, `/brands`, `/closets`, `/closet-items`, `/favorites`, and `/chat`.

| Method | Path | Job |
|---|---|---|
| `POST` | `/api/v1/closet-items/:closetId/items` | Add a piece. A duplicate returns the existing row. |
| `PATCH` | `/api/v1/closet-items/:closetId/items/:itemId` | Save a closet note |
| `DELETE` | `/api/v1/closet-items/:closetId/items/:itemId` | Remove a piece |
| `GET` | `/api/v1/closet-items/:closetId/items` | List closet pieces |
| `GET` | `/api/v1/billing/plan` | Featured listing price and days |
| `GET` | `/api/v1/billing/me` | Brand billing summary |
| `POST` | `/api/v1/billing/checkout` | Create a Stripe Checkout session for one owned piece |
| `POST` | `/api/v1/billing/confirm` | Confirm a paid session and feature the piece |
| `POST` | `/api/v1/billing/webhook` | Stripe webhook for `checkout.session.completed` |
| `GET` | `/api/v1/products/featured` | Live Featured pieces |

## Limits

- No visual image search. Demo catalog photos are colour cards.
- Search checks use 12 gold queries.
- The ranker trains on a 30-shopper demo log. Holdout is 3 of those users.
- Gemini stays optional.
- Demo brand `website` values are official store homes. Demo pieces have no product-page URL.
- The old Heroku API host currently returns 404. Local run is the working path.
- Brand billing is Stripe test mode. Live Stripe merchant signup is not available in Pakistan.

## About

University project by Ammar Bin Yasir, Saad Amir, and Talha Tanveer.

- GitHub: [github.com/saadamir1](https://github.com/saadamir1)
- LinkedIn: [in/saadamir](https://linkedin.com/in/saadamir)
