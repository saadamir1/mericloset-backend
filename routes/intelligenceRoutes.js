/**
 * Style intelligence API — search, CF for-you, look completion, outfit builder, explain, trending.
 */
const express = require('express');
const Product = require('../models/Product');
const Recommendation = require('../models/Recommendation');
const Tracking = require('../models/Tracking');
const { recommendForUser, runCatalogEval, searchCatalog, similarProducts, buildOutfitMl } = require('../services/recommendService');
const {
  escapeRegex,
  contentScore,
  priceAffinity,
  colorHarmony,
  rankByQuery,
  callGemini,
  heuristicOutfitExplain,
  scoreProductForProfile,
} = require('../services/intelligenceEngine');

const router = express.Router();

/** POST /intelligence/smart-search { query, profile? } */
router.post('/smart-search', async (req, res) => {
  try {
    const query = String(req.body.query || '').trim();
    if (!query) return res.status(400).json({ message: 'query required' });

    try {
      const ml = await searchCatalog(query, { profile: req.body.profile, limit: 12 });
      if (ml?.products?.length) {
        return res.json({
          query,
          count: ml.products.length,
          products: ml.products,
          algorithm: ml.algorithm,
          models: ml.models,
          parsed: ml.parsed,
          insight: ml.parsed?.occasions?.length || ml.parsed?.colors?.length
            ? `Understood ${[...(ml.parsed.occasions || []), ...(ml.parsed.colors || [])].join(', ')}`
            : 'Ranked by meaning and keywords',
        });
      }
    } catch (e) {
      console.warn('ML search fallback', e.message);
    }

    const tokens = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 2)
      .slice(0, 6);

    const or = tokens.flatMap((t) => {
      const re = new RegExp(escapeRegex(t), 'i');
      return [{ title: re }, { description: re }, { tags: re }, { occasion: re }, { material: re }];
    });

    let candidates = or.length
      ? await Product.find({ $or: or }).limit(40)
      : await Product.find().sort({ popularityIndex: -1 }).limit(40);

    if (!candidates.length) {
      candidates = await Product.find().sort({ popularityIndex: -1 }).limit(12);
    }

    let ranked = rankByQuery(candidates, query);
    if (req.body.profile) {
      ranked = ranked
        .map((r) => ({
          ...r,
          score: r.score + scoreProductForProfile(r.product, req.body.profile),
        }))
        .sort((a, b) => b.score - a.score);
    }

    const products = ranked.slice(0, 12).map((r) => r.product);
    res.json({
      query,
      count: products.length,
      products,
      algorithm: 'token-rank+popularity+optional-style-profile',
      insight: tokens.length
        ? `Ranked by match strength for: ${tokens.join(', ')}`
        : 'Showing popular picks',
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Smart search failed' });
  }
});

/** GET /intelligence/for-you/:userId */
router.get('/for-you/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const profile = {
      occasions: req.query.occasions ? String(req.query.occasions).split(',') : [],
      vibes: req.query.vibes ? String(req.query.vibes).split(',') : [],
      colors: req.query.colors ? String(req.query.colors).split(',') : [],
      budget: req.query.budget,
    };
    const ranked = await recommendForUser(userId, { profile, limit: 12 });
    const products = ranked.items.map((row) => row.product);

    try {
      await Recommendation.findOneAndUpdate(
        { user: userId },
        {
          user: userId,
          recommendedProducts: ranked.items.map((row) => ({
            product: row.product._id,
            score: row.score,
            reason: (row.reasons || []).join(', '),
            filteringType: ranked.source === 'hybrid-rrf' ? 'collaborative' : 'content',
            recommendationMethod: 'algorithmic',
          })),
          recommendationType: ranked.source === 'hybrid-rrf' ? 'personalized' : 'trending',
          source: ranked.algorithm,
        },
        { upsert: true, new: true },
      );
    } catch (e) {
      console.warn('Recommendation upsert skipped', e.message);
    }

    res.json({
      source: ranked.source,
      algorithm: ranked.algorithm,
      products,
      scores: ranked.items.map((row) => ({
        id: row.product._id,
        score: row.score,
        reasons: row.reasons,
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'For-you failed' });
  }
});

/** GET /intelligence/metrics — offline leave-one-out eval vs popularity */
router.get('/metrics', async (_req, res) => {
  try {
    const report = await runCatalogEval(5);
    res.json(report);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Metrics failed' });
  }
});

/** GET /intelligence/similar/:productId — MiniLM nearest pieces */
router.get('/similar/:productId', async (req, res) => {
  try {
    const ml = await similarProducts(req.params.productId, 8);
    if (ml?.products?.length) {
      return res.json(ml);
    }
    const base = await Product.findById(req.params.productId);
    if (!base) return res.status(404).json({ message: 'Product not found' });
    const pool = await Product.find({ _id: { $ne: base._id } }).limit(40);
    const products = pool
      .map((p) => ({ product: p, score: contentScore(base, p) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.product);
    res.json({ algorithm: 'content-fallback', products });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Similar products failed' });
  }
});

/** GET /intelligence/complete-the-look/:productId */
router.get('/complete-the-look/:productId', async (req, res) => {
  try {
    const base = await Product.findById(req.params.productId);
    if (!base) return res.status(404).json({ message: 'Product not found' });

    const pool = await Product.find({ _id: { $ne: base._id } }).limit(80);
    const avgPrice = base.price || 1;
    const scored = pool
      .map((p) => {
        const c = contentScore(base, p);
        const col = colorHarmony(base.colors, p.colors);
        const pr = priceAffinity(avgPrice, p.price);
        const score = c * 0.5 + col * 0.3 + pr * 0.2;
        return { product: p, score, reasons: { content: c, color: col, price: pr } };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    res.json({
      anchor: base.title,
      tip: 'Ranked by content overlap, color harmony, and price affinity',
      algorithm: 'content+color+price',
      products: scored.map((s) => s.product),
      scores: scored.map((s) => ({ id: s.product._id, score: Number(s.score.toFixed(3)), reasons: s.reasons })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Complete-the-look failed' });
  }
});

/** GET /intelligence/trending */
router.get('/trending', async (_req, res) => {
  try {
    const viewed = await Tracking.aggregate([
      { $unwind: '$actions' },
      { $match: { 'actions.actionType': 'viewed' } },
      { $group: { _id: '$product', views: { $sum: 1 } } },
      { $sort: { views: -1 } },
      { $limit: 12 },
    ]);
    const ids = viewed.map((v) => v._id).filter(Boolean);
    let products = ids.length ? await Product.find({ _id: { $in: ids } }) : [];
    if (!products.length) {
      products = await Product.find().sort({ popularityIndex: -1 }).limit(12);
    }
    const order = new Map(ids.map((id, i) => [String(id), i]));
    products.sort((a, b) => (order.get(String(a._id)) ?? 99) - (order.get(String(b._id)) ?? 99));
    res.json({ algorithm: 'view-frequency+popularity', products });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Trending failed' });
  }
});

/** POST /intelligence/explain { productId, profile? } */
router.post('/explain', async (req, res) => {
  try {
    const product = await Product.findById(req.body.productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const profile = req.body.profile || {};
    const styleScore = Math.min(98, Math.round(40 + scoreProductForProfile(product, profile) * 8));
    const mates = await Product.find({ _id: { $ne: product._id }, category: product.category }).limit(4);

    const gemini = await callGemini(
      `In 2 short sentences, explain why a shopper with preferences ${JSON.stringify(profile)} might like "${product.title}" (${product.occasion || 'fashion'}, ${product.price} PKR, colors ${(product.colors || []).join('/')}). Be practical.`,
      { maxTokens: 220 },
    );

    res.json({
      productId: product._id,
      styleScore,
      algorithm: 'profile-affinity+gemini-optional',
      model: gemini?.model || null,
      explanation: gemini?.text || heuristicOutfitExplain(product, mates),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Explain failed' });
  }
});

/** POST /intelligence/outfit-builder { productIds?: [], occasion?: string, profile?: object } */
router.post('/outfit-builder', async (req, res) => {
  try {
    const occasion = String(req.body.occasion || 'casual').trim();
    const seedIds = Array.isArray(req.body.productIds) ? req.body.productIds.filter(Boolean).slice(0, 3) : [];
    try {
      const ml = await buildOutfitMl({
        occasion,
        seedId: seedIds[0],
        profile: req.body.profile,
        limit: 4,
      });
      if (ml?.products?.length) {
        const gemini = await callGemini(
          `You are Milo, MeriCloset stylist. Occasion: ${occasion}.
Outfit pieces:
${ml.products.map((p, i) => `${i + 1}. ${p.title} — ${p.price} PKR — ${(p.colors || []).join('/')}`).join('\n')}
Write a short styling note (3 sentences max) on how to wear this together.`,
          { maxTokens: 280 },
        );
        return res.json({
          occasion,
          algorithm: ml.algorithm,
          model: gemini?.model || null,
          stylingNote: gemini?.text || heuristicOutfitExplain(ml.products[0], ml.products.slice(1)),
          products: ml.products,
        });
      }
    } catch (e) {
      console.warn('ML outfit fallback', e.message);
    }
    let seeds = seedIds.length ? await Product.find({ _id: { $in: seedIds } }) : [];

    if (!seeds.length) {
      const re = new RegExp(escapeRegex(occasion), 'i');
      seeds = await Product.find({
        $or: [{ occasion: re }, { title: re }, { description: re }, { tags: re }],
      }).limit(1);
      if (!seeds.length) seeds = await Product.find().sort({ popularityIndex: -1 }).limit(1);
    }

    const anchor = seeds[0];
    if (!anchor) return res.status(404).json({ message: 'No products available to build an outfit' });

    const pool = await Product.find({ _id: { $ne: anchor._id } }).limit(100);
    const ranked = pool
      .map((p) => {
        const score =
          contentScore(anchor, p) * 0.4 +
          colorHarmony(anchor.colors, p.colors) * 0.35 +
          priceAffinity(anchor.price, p.price) * 0.15 +
          scoreProductForProfile(p, req.body.profile || {}) * 0.1;
        return { product: p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const look = [anchor, ...ranked.map((r) => r.product)];
    const gemini = await callGemini(
      `You are Milo, MeriCloset stylist. Occasion: ${occasion}.
Outfit pieces:
${look.map((p, i) => `${i + 1}. ${p.title} — ${p.price} PKR — ${(p.colors || []).join('/')}`).join('\n')}
Write a short styling note (3 sentences max) on how to wear this together.`,
      { maxTokens: 280 },
    );

    res.json({
      occasion,
      algorithm: 'seed+content+color+price+profile',
      model: gemini?.model || null,
      stylingNote: gemini?.text || heuristicOutfitExplain(anchor, ranked.map((r) => r.product)),
      products: look,
      scores: ranked.map((r) => ({ id: r.product._id, score: Number(r.score.toFixed(3)) })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Outfit builder failed' });
  }
});

/** GET /intelligence/dupes/:productId — cheaper near-matches */
router.get('/dupes/:productId', async (req, res) => {
  try {
    const base = await Product.findById(req.params.productId);
    if (!base) return res.status(404).json({ message: 'Product not found' });
    const pool = await Product.find({
      _id: { $ne: base._id },
      price: { $lte: base.price * 0.95 },
    }).limit(60);
    const ranked = pool
      .map((p) => ({ product: p, score: contentScore(base, p) * 0.7 + colorHarmony(base.colors, p.colors) * 0.3 }))
      .filter((x) => x.score > 0.05)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
    res.json({
      algorithm: 'cheaper-content-match',
      anchorPrice: base.price,
      products: ranked.map((r) => r.product),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Dupes failed' });
  }
});

module.exports = router;
