const Product = require('../models/Product');
const Tracking = require('../models/Tracking');
const Favorite = require('../models/Favorite');
const { rankForUser, evaluateLeaveOneOut, idOf } = require('./hybridRanker');
const { mlHealth, mlPost, mlGet, indexCatalog } = require('./mlClient');

async function loadInteractions() {
  const [tracks, favs] = await Promise.all([
    Tracking.find().select('user product isFavorite actions').lean(),
    Favorite.find().select('user product').lean(),
  ]);
  const rows = [];
  for (const t of tracks) {
    const views = (t.actions || []).filter((a) => a.actionType === 'viewed').length || 1;
    rows.push({ user: t.user, product: t.product, weight: views });
    if (t.isFavorite) rows.push({ user: t.user, product: t.product, weight: 3 });
  }
  for (const f of favs) {
    rows.push({ user: f.user, product: f.product, weight: 3 });
  }
  return rows;
}

async function hydrateByIds(ids) {
  const docs = await Product.find({ _id: { $in: ids } }).lean();
  const map = new Map(docs.map((p) => [String(p._id), p]));
  return ids.map((id) => map.get(String(id))).filter(Boolean);
}

async function ensureMlIndex() {
  const health = await mlHealth();
  if (!health.ok) return false;
  const products = await Product.find().populate('category').lean();
  await indexCatalog(products);
  return true;
}

async function recommendForUser(userId, { profile = {}, limit = 12 } = {}) {
  const [products, interactions] = await Promise.all([
    Product.find().lean(),
    loadInteractions(),
  ]);

  try {
    if (await ensureMlIndex()) {
      const history = interactions
        .filter((row) => String(row.user) === String(userId))
        .map((row) => ({ id: String(row.product), weight: row.weight || 1 }));
      const ranked = await mlPost('/rank', {
        history,
        profile,
        interactions: interactions.map((row) => ({
          user: String(row.user),
          id: String(row.product),
          weight: row.weight || 1,
        })),
        limit,
      });
      const ids = (ranked.items || []).map((row) => row.id);
      const hydrated = await hydrateByIds(ids);
      const byId = new Map((ranked.items || []).map((row) => [String(row.id), row]));
      return {
        source: ranked.source,
        algorithm: ranked.algorithm,
        models: ranked.models,
        items: hydrated.map((product) => ({
          product,
          score: byId.get(String(product._id))?.score || 0,
          reasons: byId.get(String(product._id))?.reasons || [],
        })),
      };
    }
  } catch (err) {
    console.warn('ML ranker unavailable, using hybrid fallback:', err.message);
  }

  return rankForUser({
    products,
    interactions,
    userId,
    profile,
    limit,
  });
}

async function searchCatalog(query, { profile, limit = 12 } = {}) {
  if (await ensureMlIndex()) {
    const ranked = await mlPost('/search', { query, profile, limit });
    const ids = (ranked.items || []).map((row) => row.id);
    const products = await hydrateByIds(ids);
    return {
      algorithm: ranked.algorithm,
      models: ranked.models,
      parsed: ranked.parsed,
      products,
      scores: ranked.items,
    };
  }
  return null;
}

async function similarProducts(productId, limit = 8) {
  if (await ensureMlIndex()) {
    const ranked = await mlPost('/similar', { product_id: String(productId), limit });
    const ids = (ranked.items || []).map((row) => row.id);
    return {
      algorithm: ranked.algorithm,
      model: ranked.model,
      products: await hydrateByIds(ids),
    };
  }
  return null;
}

async function buildOutfitMl({ occasion, seedId, profile, limit = 4 }) {
  if (await ensureMlIndex()) {
    const ranked = await mlPost('/outfit', {
      occasion,
      seed_id: seedId || null,
      profile,
      limit,
    });
    const ids = (ranked.products || []).map((p) => p.id || p._id);
    return {
      ...ranked,
      products: await hydrateByIds(ids),
    };
  }
  return null;
}

async function runCatalogEval(k = 5) {
  const [products, interactions] = await Promise.all([
    Product.find().lean(),
    loadInteractions(),
  ]);
  let ml = null;
  try {
    ml = await mlGet('/metrics', 4000);
  } catch {
    ml = null;
  }
  return {
    catalog: products.length,
    interactions: interactions.length,
    ...evaluateLeaveOneOut({ products, interactions, k }),
    ml,
  };
}

module.exports = {
  loadInteractions,
  recommendForUser,
  runCatalogEval,
  searchCatalog,
  similarProducts,
  buildOutfitMl,
  ensureMlIndex,
  idOf,
};
