const axios = require('axios');

const ML_URL = (process.env.ML_URL || 'http://127.0.0.1:3010').replace(/\/$/, '');

async function mlGet(path, timeout = 4000) {
  const { data } = await axios.get(`${ML_URL}${path}`, { timeout });
  return data;
}

async function mlPost(path, body, timeout = 20000) {
  const { data } = await axios.post(`${ML_URL}${path}`, body, { timeout });
  return data;
}

async function mlHealth() {
  try {
    return await mlGet('/health', 2500);
  } catch {
    return { ok: false };
  }
}

function catalogPayload(products) {
  return (products || []).map((p) => ({
    id: String(p._id || p.id),
    _id: String(p._id || p.id),
    title: p.title,
    brand: p.brand,
    category: p.category?.name || p.category || '',
    colors: p.colors || [],
    material: p.material,
    occasion: p.occasion,
    price: p.price,
    tags: p.tags || [],
    popularityIndex: p.popularityIndex || 0,
    description: p.description || '',
    images: p.images || [],
    slug: p.slug,
  }));
}

async function indexCatalog(products) {
  return mlPost('/index', { products: catalogPayload(products) }, 60000);
}

module.exports = {
  ML_URL,
  mlGet,
  mlPost,
  mlHealth,
  catalogPayload,
  indexCatalog,
};
