const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const { escapeRegex, callGemini } = require('../services/intelligenceEngine');

router.post('/', async (req, res) => {
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }

  try {
    const tokens = String(message)
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 2)
      .slice(0, 5);
    const or = tokens.flatMap((t) => {
      const re = new RegExp(escapeRegex(t), 'i');
      return [{ title: re }, { description: re }, { tags: re }, { occasion: re }];
    });

    let products = or.length
      ? await Product.find({ $or: or }).limit(5)
      : await Product.find().sort({ popularityIndex: -1 }).limit(5);

    if (!products.length) {
      products = await Product.find().limit(5);
    }

    if (!products.length) {
      return res.status(200).json({
        reply: 'Catalog is empty right now. Add products, then ask Milo again.',
      });
    }

    const productList = products
      .map((p, i) => {
        return `${i + 1}. <strong>${p.title}</strong><br/>
       Description: ${p.description || '—'}<br/>
       Price: ${p.price} PKR<br/>
       Image: ${
         p.images && p.images[0]
           ? `<img src="${p.images[0]}" alt="${p.title}" style="max-width: 100px;" />`
           : 'Image not available'
       }`;
      })
      .join('<br/><br/>');

    const gemini = await callGemini(
      `You are Milo, MeriCloset AI stylist (Urdu + English). Be warm and practical.
Inventory:
${productList}
User: "${message}"
Reply with helpful styling advice and mention products.`,
      { maxTokens: 1200 },
    );

    res.json({
      reply: gemini?.text || `Here are looks that match “${message}”:<br/><br/>${productList}`,
      model: gemini?.model || null,
      products,
    });
  } catch (error) {
    console.error('Chatbot error:', error?.response?.data || error.message);
    res.status(500).json({ error: 'Stylist is busy. Try again in a moment.' });
  }
});

module.exports = router;
