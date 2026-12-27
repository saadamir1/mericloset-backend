const { handleStripeWebhook } = require('../services/brandBilling');

async function billingWebhook(req, res) {
  try {
    const signature = req.headers['stripe-signature'];
    const result = await handleStripeWebhook(req.body, signature);
    res.json(result);
  } catch (err) {
    res.status(err.status || 400).json({ message: err.message });
  }
}

module.exports = billingWebhook;
