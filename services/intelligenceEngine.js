const axios = require('axios');
const Product = require('../models/Product');

const COLOR_FAMILIES = {
  black: ['black', 'noir', 'charcoal'],
  white: ['white', 'cream', 'ivory', 'off-white', 'beige'],
  green: ['green', 'emerald', 'olive', 'mint', 'teal'],
  red: ['red', 'maroon', 'crimson', 'burgundy', 'wine'],
  blue: ['blue', 'navy', 'azure', 'indigo'],
  gold: ['gold', 'mustard', 'amber'],
  brown: ['brown', 'tan', 'khaki', 'coffee'],
  pink: ['pink', 'rose', 'blush'],
};

function escapeRegex(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function colorFamily(name = '') {
  const n = String(name).toLowerCase();
  for (const [fam, words] of Object.entries(COLOR_FAMILIES)) {
    if (words.some((w) => n.includes(w))) return fam;
  }
  return 'other';
}

/** Simple content similarity 0–1 from shared tokens/tags/colors */
function contentScore(a, b) {
  if (!a || !b) return 0;
  const bag = (p) =>
    new Set(
      [
        ...(p.tags || []),
        ...(p.colors || []),
        p.occasion || '',
        p.material || '',
        p.fitType || '',
        ...(String(p.title || '').toLowerCase().split(/\s+/)),
      ]
        .map((x) => String(x).toLowerCase().trim())
        .filter((x) => x.length > 2),
    );
  const A = bag(a);
  const B = bag(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / Math.max(A.size, B.size);
}

function priceAffinity(userAvg, price) {
  if (!userAvg || !price) return 0.5;
  const ratio = price / userAvg;
  if (ratio >= 0.7 && ratio <= 1.3) return 1;
  if (ratio >= 0.5 && ratio <= 1.6) return 0.7;
  return 0.35;
}

function colorHarmony(colorsA = [], colorsB = []) {
  const fa = new Set(colorsA.map(colorFamily));
  const fb = new Set(colorsB.map(colorFamily));
  if (!fa.size || !fb.size) return 0.5;
  let shared = 0;
  for (const f of fa) if (fb.has(f)) shared++;
  // neutrals pair with anything
  const neutrals = ['black', 'white', 'brown'];
  const aNeutral = [...fa].some((f) => neutrals.includes(f));
  const bNeutral = [...fb].some((f) => neutrals.includes(f));
  if (aNeutral || bNeutral) return Math.max(0.75, shared ? 1 : 0.75);
  return shared ? 1 : 0.35;
}

function rankByQuery(products, query) {
  const tokens = String(query)
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2);
  return products
    .map((p) => {
      const text = `${p.title} ${p.description} ${(p.tags || []).join(' ')} ${(p.colors || []).join(' ')} ${p.occasion || ''}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (text.includes(t)) score += 2;
        if ((p.title || '').toLowerCase().includes(t)) score += 2;
      }
      score += (p.popularityIndex || 0) * 0.1;
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score);
}

async function callGemini(prompt, { maxTokens = 1024 } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  const models = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-flash-latest'];
  let lastErr;
  for (const model of models) {
    try {
      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 },
        },
        { headers: { 'Content-Type': 'application/json' }, timeout: 4000 },
      );
      const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { text, model };
    } catch (e) {
      lastErr = e;
      const status = e?.response?.status;
      if (status === 400 || status === 401 || status === 403) break;
    }
  }
  if (lastErr) console.warn('Gemini failed:', lastErr?.response?.data || lastErr.message);
  return null;
}

function heuristicOutfitExplain(anchor, mates) {
  const colors = (anchor.colors || []).join(', ') || 'its palette';
  const occasion = anchor.occasion || 'everyday';
  const names = mates.map((m) => m.title).slice(0, 3).join('; ') || 'matching catalog pieces';
  return `Style score tips for “${anchor.title}”: lean on ${colors} for ${occasion}. Pair with: ${names}.`;
}

function scoreProductForProfile(product, profile = {}) {
  let score = (product.popularityIndex || 0) * 0.15;
  const text = `${product.title} ${product.description} ${product.occasion || ''}`.toLowerCase();
  for (const o of profile.occasions || []) {
    if (text.includes(String(o).toLowerCase())) score += 2;
  }
  for (const v of profile.vibes || []) {
    if (text.includes(String(v).toLowerCase())) score += 1.5;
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

module.exports = {
  escapeRegex,
  contentScore,
  priceAffinity,
  colorHarmony,
  rankByQuery,
  callGemini,
  heuristicOutfitExplain,
  scoreProductForProfile,
  Product,
};
