const Product = require('../models/Product');
const Tracking = require('../models/Tracking');
const Favorite = require('../models/Favorite');
const { rankForUser, evaluateLeaveOneOut, idOf } = require('./hybridRanker');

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

async function recommendForUser(userId, { profile = {}, limit = 12 } = {}) {
  const [products, interactions] = await Promise.all([
    Product.find().lean(),
    loadInteractions(),
  ]);
  return rankForUser({
    products,
    interactions,
    userId,
    profile,
    limit,
  });
}

async function runCatalogEval(k = 5) {
  const [products, interactions] = await Promise.all([
    Product.find().lean(),
    loadInteractions(),
  ]);
  return {
    catalog: products.length,
    interactions: interactions.length,
    ...evaluateLeaveOneOut({ products, interactions, k }),
  };
}

module.exports = {
  loadInteractions,
  recommendForUser,
  runCatalogEval,
  idOf,
};
