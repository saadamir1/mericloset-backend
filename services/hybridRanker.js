/**
 * Two-stage fashion ranker for MeriCloset.
 * Stage 1 retrieve: item-item CF, TF-IDF content, profile, popularity.
 * Stage 2 fuse: Reciprocal Rank Fusion, then MMR diversity (brand/category crowding).
 * Implicit feedback: views weight 1, favorites weight 3.
 */

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1);
}

function productText(p) {
  return [
    p.title,
    p.description,
    p.brand,
    p.occasion,
    p.material,
    p.fitType,
    ...(p.tags || []),
    ...(p.colors || []),
  ].join(' ');
}

function idOf(p) {
  return String(p._id || p.id);
}

function tfidfIndex(products) {
  const docs = products.map((p) => tokenize(productText(p)));
  const df = new Map();
  for (const doc of docs) {
    for (const t of new Set(doc)) df.set(t, (df.get(t) || 0) + 1);
  }
  const n = docs.length || 1;
  const vectors = new Map();
  products.forEach((p, i) => {
    const doc = docs[i];
    const tf = new Map();
    for (const t of doc) tf.set(t, (tf.get(t) || 0) + 1);
    const vec = new Map();
    const len = doc.length || 1;
    for (const [t, c] of tf) {
      const idf = Math.log((n + 1) / ((df.get(t) || 0) + 1)) + 1;
      vec.set(t, (c / len) * idf);
    }
    vectors.set(idOf(p), vec);
  });
  return vectors;
}

function cosineSparse(a, b) {
  if (!a || !b) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const v of a.values()) na += v * v;
  for (const v of b.values()) nb += v * v;
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  for (const [k, v] of small) {
    if (large.has(k)) dot += v * large.get(k);
  }
  if (!na || !nb) return 0;
  return dot / Math.sqrt(na * nb);
}

function addVec(target, src, weight) {
  for (const [k, v] of src) target.set(k, (target.get(k) || 0) + v * weight);
}

/** userId -> Map(itemId -> weight) */
function buildUserItems(interactions) {
  const users = new Map();
  for (const row of interactions) {
    const uid = String(row.user);
    const iid = String(row.product);
    if (!uid || !iid) continue;
    if (!users.has(uid)) users.set(uid, new Map());
    const bag = users.get(uid);
    bag.set(iid, (bag.get(iid) || 0) + (row.weight || 1));
  }
  return users;
}

function itemItemNeighbors(userItems) {
  const itemUsers = new Map();
  for (const [uid, items] of userItems) {
    for (const [iid, w] of items) {
      if (!itemUsers.has(iid)) itemUsers.set(iid, new Map());
      itemUsers.get(iid).set(uid, w);
    }
  }
  const norms = new Map();
  for (const [iid, users] of itemUsers) {
    let n = 0;
    for (const w of users.values()) n += w * w;
    norms.set(iid, Math.sqrt(n) || 1);
  }
  return { itemUsers, norms };
}

function itemItemScore(candidateId, history, itemUsers, norms) {
  const candUsers = itemUsers.get(candidateId);
  if (!candUsers || !history.size) return 0;
  let score = 0;
  for (const [seenId, seenW] of history) {
    const seenUsers = itemUsers.get(seenId);
    if (!seenUsers) continue;
    let dot = 0;
    const [small, large] = candUsers.size < seenUsers.size ? [candUsers, seenUsers] : [seenUsers, candUsers];
    for (const [uid, w] of small) {
      if (large.has(uid)) dot += w * large.get(uid);
    }
    const sim = dot / ((norms.get(candidateId) || 1) * (norms.get(seenId) || 1));
    score += sim * seenW;
  }
  return score;
}

function rrfFuse(lists, k = 60) {
  const scores = new Map();
  for (const list of lists) {
    list.forEach((id, rank) => {
      scores.set(id, (scores.get(id) || 0) + 1 / (k + rank + 1));
    });
  }
  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}

function crowdingSim(a, b) {
  if (!a || !b) return 0;
  let sim = 0;
  if (a.brand && b.brand && a.brand === b.brand) sim += 0.55;
  const ca = String(a.category || '');
  const cb = String(b.category || '');
  if (ca && cb && ca === cb) sim += 0.45;
  return sim;
}

function mmrRerank(ranked, byId, { lambda = 0.72, limit = 12 } = {}) {
  const selected = [];
  const rest = ranked.slice();
  while (selected.length < limit && rest.length) {
    let bestI = 0;
    let best = -Infinity;
    for (let i = 0; i < rest.length; i += 1) {
      const cand = rest[i];
      const rel = cand.score;
      let crowd = 0;
      if (selected.length) {
        crowd = Math.max(...selected.map((s) => crowdingSim(byId.get(cand.id), byId.get(s.id))));
      }
      const mmr = lambda * rel - (1 - lambda) * crowd;
      if (mmr > best) {
        best = mmr;
        bestI = i;
      }
    }
    selected.push(rest.splice(bestI, 1)[0]);
  }
  return selected;
}

function profileScore(product, profile = {}) {
  let score = 0;
  const text = productText(product).toLowerCase();
  for (const o of profile.occasions || []) {
    if (text.includes(String(o).toLowerCase())) score += 2;
  }
  for (const v of profile.vibes || []) {
    if (text.includes(String(v).toLowerCase())) score += 1.4;
  }
  for (const c of profile.colors || []) {
    if ((product.colors || []).some((pc) => String(pc).toLowerCase().includes(String(c).toLowerCase()))) {
      score += 1.2;
    }
  }
  if (profile.budget === 'value' && product.price < 3000) score += 1;
  if (profile.budget === 'mid' && product.price >= 2500 && product.price <= 8000) score += 1;
  if (profile.budget === 'premium' && product.price > 7000) score += 1;
  return score;
}

function rankList(idsWithScore) {
  return idsWithScore
    .slice()
    .sort((a, b) => b.score - a.score)
    .map((x) => x.id);
}

/**
 * @param {object} opts
 * @param {Array} opts.products
 * @param {Array<{user, product, weight}>} opts.interactions
 * @param {string} [opts.userId]
 * @param {object} [opts.profile]
 * @param {Set<string>|string[]} [opts.excludeIds]
 * @param {number} [opts.limit]
 */
function rankForUser({
  products,
  interactions = [],
  userId,
  profile = {},
  excludeIds = [],
  limit = 12,
} = {}) {
  const byId = new Map(products.map((p) => [idOf(p), p]));
  const exclude = new Set([...excludeIds].map(String));
  const vectors = tfidfIndex(products);
  const userItems = buildUserItems(interactions);
  const history = userId ? userItems.get(String(userId)) || new Map() : new Map();
  const { itemUsers, norms } = itemItemNeighbors(userItems);

  const candidates = products.filter((p) => !exclude.has(idOf(p)) && !history.has(idOf(p)));
  const pool = candidates.length ? candidates : products.filter((p) => !exclude.has(idOf(p)));

  const cf = [];
  const content = [];
  const pop = [];
  const quiz = [];

  const userVec = new Map();
  if (history.size) {
    for (const [iid, w] of history) {
      const vec = vectors.get(iid);
      if (vec) addVec(userVec, vec, w);
    }
  }

  for (const p of pool) {
    const id = idOf(p);
    cf.push({ id, score: itemItemScore(id, history, itemUsers, norms) });
    content.push({
      id,
      score: history.size ? cosineSparse(userVec, vectors.get(id)) : 0,
    });
    pop.push({ id, score: Number(p.popularityIndex || 0) });
    quiz.push({ id, score: profileScore(p, profile) });
  }

  const lists = [];
  const reasons = {};
  if (history.size) {
    lists.push(rankList(cf.filter((x) => x.score > 0)));
    lists.push(rankList(content.filter((x) => x.score > 0)));
    reasons.cf = true;
    reasons.content = true;
  }
  if ((profile.occasions || []).length || (profile.colors || []).length || (profile.vibes || []).length) {
    lists.push(rankList(quiz));
    reasons.profile = true;
  }
  lists.push(rankList(pop));
  reasons.popularity = true;

  const fused = rrfFuse(lists.filter((l) => l.length));
  const diversified = mmrRerank(fused, byId, { limit });

  const source = history.size
    ? 'hybrid-rrf'
    : reasons.profile
      ? 'cold-start-profile'
      : 'trending';

  return {
    source,
    algorithm: 'retrieve(itemcf+tfidf+profile+pop)+rrf+mmr',
    items: diversified.map((row) => {
      const product = byId.get(row.id);
      const cfScore = cf.find((x) => x.id === row.id)?.score || 0;
      const contentScore = content.find((x) => x.id === row.id)?.score || 0;
      const why = [];
      if (cfScore > 0) why.push('similar shoppers');
      if (contentScore > 0.05) why.push('matches pieces you viewed');
      if (profileScore(product, profile) > 0) why.push('fits your style quiz');
      if (!why.length) why.push('popular right now');
      return {
        product,
        score: Number(row.score.toFixed(4)),
        reasons: why,
      };
    }),
  };
}

function recallAtK(recommended, relevant, k) {
  if (!relevant.size) return 0;
  const top = recommended.slice(0, k);
  let hit = 0;
  for (const id of top) if (relevant.has(id)) hit += 1;
  return hit / relevant.size;
}

function ndcgAtK(recommended, relevant, k) {
  const top = recommended.slice(0, k);
  let dcg = 0;
  top.forEach((id, i) => {
    if (relevant.has(id)) dcg += 1 / Math.log2(i + 2);
  });
  const idealHits = Math.min(k, relevant.size);
  let idcg = 0;
  for (let i = 0; i < idealHits; i += 1) idcg += 1 / Math.log2(i + 2);
  return idcg ? dcg / idcg : 0;
}

function catalogCoverage(lists, catalogSize) {
  const seen = new Set();
  for (const list of lists) for (const id of list) seen.add(id);
  return catalogSize ? seen.size / catalogSize : 0;
}

function intraListDiversity(list, byId) {
  if (list.length < 2) return 1;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      sum += 1 - crowdingSim(byId.get(list[i]), byId.get(list[j]));
      n += 1;
    }
  }
  return n ? sum / n : 1;
}

function popularityRank(products, exclude, limit) {
  return products
    .filter((p) => !exclude.has(idOf(p)))
    .slice()
    .sort((a, b) => (b.popularityIndex || 0) - (a.popularityIndex || 0))
    .slice(0, limit)
    .map(idOf);
}

/** Leave-one-out eval on implicit interactions. */
function evaluateLeaveOneOut({ products, interactions, k = 5 } = {}) {
  const userItems = buildUserItems(interactions);
  const byId = new Map(products.map((p) => [idOf(p), p]));
  const hybridLists = [];
  const popLists = [];
  let hybridRecall = 0;
  let hybridNdcg = 0;
  let popRecall = 0;
  let popNdcg = 0;
  let hybridDiv = 0;
  let popDiv = 0;
  let n = 0;

  for (const [uid, items] of userItems) {
    if (items.size < 2) continue;
    const ordered = [...items.entries()];
    const holdout = ordered[ordered.length - 1][0];
    const trainInteractions = interactions.filter(
      (row) => !(String(row.user) === uid && String(row.product) === holdout),
    );
    const ranked = rankForUser({
      products,
      interactions: trainInteractions,
      userId: uid,
      excludeIds: [],
      limit: k,
    });
    const hybridIds = ranked.items.map((x) => idOf(x.product));
    const popIds = popularityRank(products, new Set([...items.keys()].filter((id) => id !== holdout)), k);
    const relevant = new Set([holdout]);
    hybridRecall += recallAtK(hybridIds, relevant, k);
    hybridNdcg += ndcgAtK(hybridIds, relevant, k);
    popRecall += recallAtK(popIds, relevant, k);
    popNdcg += ndcgAtK(popIds, relevant, k);
    hybridDiv += intraListDiversity(hybridIds, byId);
    popDiv += intraListDiversity(popIds, byId);
    hybridLists.push(hybridIds);
    popLists.push(popIds);
    n += 1;
  }

  const avg = (x) => (n ? Number((x / n).toFixed(4)) : 0);
  return {
    users: n,
    k,
    hybrid: {
      recall_at_k: avg(hybridRecall),
      ndcg_at_k: avg(hybridNdcg),
      coverage: Number(catalogCoverage(hybridLists, products.length).toFixed(4)),
      diversity: avg(hybridDiv),
    },
    popularity: {
      recall_at_k: avg(popRecall),
      ndcg_at_k: avg(popNdcg),
      coverage: Number(catalogCoverage(popLists, products.length).toFixed(4)),
      diversity: avg(popDiv),
    },
  };
}

module.exports = {
  rankForUser,
  evaluateLeaveOneOut,
  tfidfIndex,
  cosineSparse,
  mmrRerank,
  rrfFuse,
  idOf,
};
