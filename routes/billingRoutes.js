const express = require('express');
const { requireRole } = require('../middleware/requireRole');
const {
  FEATURED_PLAN,
  billingSummary,
  createFeaturedCheckout,
  confirmSessionForBrand,
} = require('../services/brandBilling');

const router = express.Router();

router.get('/plan', (_req, res) => {
  res.json({ plan: FEATURED_PLAN });
});

router.get('/me', requireRole('brand'), async (req, res) => {
  try {
    const summary = await billingSummary(req.auth.userId);
    res.json(summary);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

router.post('/checkout', requireRole('brand'), async (req, res) => {
  try {
    const productId = req.body?.productId;
    if (!productId) return res.status(400).json({ message: 'Pick a piece to feature.' });
    const session = await createFeaturedCheckout(req.auth.userId, productId);
    res.json(session);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

router.post('/confirm', requireRole('brand'), async (req, res) => {
  try {
    const sessionId = req.body?.sessionId;
    if (!sessionId) return res.status(400).json({ message: 'Missing Stripe session.' });
    const result = await confirmSessionForBrand(req.auth.userId, sessionId);
    res.json({
      ok: true,
      already: Boolean(result.already),
      featuredUntil: result.product?.featuredUntil || result.payment?.featuredUntil,
      productId: result.product ? String(result.product._id) : null,
      title: result.product?.title || null,
    });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

module.exports = router;
