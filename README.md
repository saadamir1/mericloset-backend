# MeriCloset — Backend

The API behind [MeriCloset](https://github.com/saadamir1/mericloset), a personalized fashion shopping platform I built for my BSc Computer Science final year project. This is the part that actually does the interesting work — product catalog, orders, and an intelligence layer that ranks/recommends products per user instead of just serving a flat list.

Live: `https://mericloset-backend-66892c258cf6.herokuapp.com` (Heroku)

## What it does

- Auth (JWT), users, brand accounts, admin accounts with different permission levels
- Product catalog + categories, with brand-owned CRUD
- **Intelligence engine** (`services/intelligenceEngine.js`) — this is the core of the project:
  - collaborative filtering (finds users with similar behavior via `Tracking` data)
  - content-based scoring (shared tags/colors/material/occasion)
  - color-family harmony matching, price-affinity scoring
  - smart search, "complete the look", outfit builder, trending, and a "why was this recommended" explain endpoint
- **Milo** — a Gemini-backed chatbot that answers styling questions using the live product catalog
- Orders: Stripe checkout + cash-on-delivery, including a separate flow for multi-item wishlist checkout
- Wishlist/favorites, product feedback & reviews
- User behavior tracking (feeds the recommendation engine)
- Image uploads (Multer), Excel product-sheet upload for bulk catalog import

## Stack

Node.js · Express · MongoDB (Mongoose) · JWT · bcrypt · Multer · Stripe · Gemini API · Morgan

## Running it locally

```bash
git clone https://github.com/saadamir1/mericloset-backend.git
cd mericloset-backend
npm install
```

Create a `.env` file:

```env
PORT=3000
API_URL=/api/v1
CORS_ORIGIN=http://localhost:5173

CONNECTION_STRING=mongodb://localhost:27017/mericloset
JWT_SECRET=your_jwt_secret

STRIPE_SECRET_KEY=your_stripe_secret_key
GEMINI_API_KEY=your_gemini_api_key
```

```bash
npm run dev      # nodemon, for local dev
npm start        # plain node, for production
```

Visit [http://localhost:3000](http://localhost:3000) — you should get a "MeriCloset backend is live and connected!" response if the DB connected correctly.

## Project structure

```
├── controllers/     # business logic per resource
├── models/          # Mongoose schemas
├── routes/          # route definitions (mounted under /api/v1, see below)
├── services/
│   └── intelligenceEngine.js   # recommendation/search/scoring logic
├── middleware/
├── helpers/
├── uploads/          # served at /uploads
└── app.js
```

## API reference

Base path for everything below (except Stripe/COD) is `/api/v1`.

**Auth & users** (`/users`)
`POST /register` · `POST /register-brand` · `POST /login` · `GET /` · `GET /:userId` · `PUT /:userId` · `DELETE /:userId`

**Products** (`/products`)
`GET /` · `GET /:productId` · `GET /:productId/recommendations-hybrid` · `POST /` · `PUT /:productId` · `DELETE /:productId`

**Brands** (`/brands`) · **Categories** (`/categories`)
Standard CRUD (`GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`)

**Closets** (`/closets`, `/closet-items`)
`POST /closets` · `GET /closets/:userId` · `PUT /closets/:closetId` · `DELETE /closets/:closetId`
`POST /closet-items/:closetId/items` · `GET /closet-items/:closetId/items` · `DELETE /closet-items/:closetId/items/:itemId`

**Favorites** (`/favorites`)
`POST /add` · `DELETE /remove/:productId/:userId` · `GET /user/:userId`

**Recommendations** (`/recommendations`) — CRUD over stored recommendation records
`POST /` · `GET /user/:userId` · `GET /:id` · `PUT /:id` · `DELETE /:id`

**Intelligence** (`/intelligence`) — the actual recommendation/search engine
`POST /smart-search` · `GET /for-you/:userId` · `GET /complete-the-look/:productId` · `GET /trending` · `POST /explain` · `POST /outfit-builder` · `GET /dupes/:productId`

**Tracking** (`/tracking`)
`GET /` · `POST /` · `GET /user/:userId` · `GET /recommendations/:userId` · `GET /:id` · `PUT /:id` · `DELETE /:id`

**Feedback** (`/feedback`, `/feedback-products`)
`POST /feedback` · `POST /feedback-products`

**Admin** (`/admin`)
`POST /brands` · `DELETE /brands/:brandId` · `POST /upload` (bulk product sheet) · `GET /users` · `DELETE /users/:userId`

**Chatbot (Milo)** — `POST /chat`

**Uploads** — `POST /upload` (single file) · `POST /images/upload-image`

**Orders & payments** (mounted at root, not under `/api/v1`)
`POST /create-checkout-session` (Stripe) · `POST /cash-order` · `POST /wishlist-cash-order`

## Auth

JWT-based. Protected routes expect:

```
Authorization: Bearer <token>
```

Roles: `user`, `brand`, `admin` — enforced per-route in `middleware/authMiddleware.js`.

## About this project

Built by **Saad Amir** as a BSc Computer Science final year project. The recommendation engine was the part I actually wanted to get right — see `services/intelligenceEngine.js` if you want to see the scoring logic rather than take my word for it.

- GitHub: [github.com/saadamir1](https://github.com/saadamir1)
- LinkedIn: [in/saadamir](https://linkedin.com/in/saadamir)