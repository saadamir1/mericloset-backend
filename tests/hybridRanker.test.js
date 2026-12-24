const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { rankForUser, evaluateLeaveOneOut } = require('../services/hybridRanker');

const products = [
  { _id: 'a', title: 'Lawn kurta sage', brand: 'Khaadi', category: 'unstitched', tags: ['lawn', 'kurta'], colors: ['Green'], occasion: 'Casual', price: 4200, popularityIndex: 9 },
  { _id: 'b', title: 'Lawn kurta ivory', brand: 'Khaadi', category: 'unstitched', tags: ['lawn', 'kurta'], colors: ['White'], occasion: 'Casual', price: 3900, popularityIndex: 8 },
  { _id: 'c', title: 'Festive angrakha maroon', brand: 'J.', category: 'festive', tags: ['angrakha', 'festive'], colors: ['Maroon'], occasion: 'Wedding', price: 9800, popularityIndex: 7 },
  { _id: 'd', title: 'Cotton kurta navy', brand: 'Sapphire', category: 'menswear', tags: ['kurta', 'cotton'], colors: ['Navy'], occasion: 'Office', price: 3500, popularityIndex: 6 },
  { _id: 'e', title: 'Khussa gold', brand: 'Outfitters', category: 'footwear', tags: ['khussa'], colors: ['Gold'], occasion: 'Wedding', price: 2800, popularityIndex: 5 },
  { _id: 'f', title: 'Everyday tee black', brand: 'Outfitters', category: 'casual', tags: ['tee'], colors: ['Black'], occasion: 'Casual', price: 1800, popularityIndex: 10 },
];

const interactions = [
  { user: 'nia', product: 'a', weight: 2 },
  { user: 'nia', product: 'b', weight: 3 },
  { user: 'sara', product: 'a', weight: 1 },
  { user: 'sara', product: 'b', weight: 2 },
  { user: 'sara', product: 'c', weight: 3 },
  { user: 'omar', product: 'd', weight: 2 },
  { user: 'omar', product: 'f', weight: 1 },
  { user: 'omar', product: 'e', weight: 1 },
  { user: 'ali', product: 'd', weight: 2 },
  { user: 'ali', product: 'e', weight: 2 },
];

describe('hybridRanker', () => {
  it('does not recommend items the user already interacted with', () => {
    const ranked = rankForUser({ products, interactions, userId: 'nia', limit: 4 });
    const ids = ranked.items.map((x) => String(x.product._id));
    assert.equal(ids.includes('a'), false);
    assert.equal(ids.includes('b'), false);
    assert.ok(ids.length > 0);
  });

  it('uses similar-shopper signal so nia sees festive after lawn overlap with sara', () => {
    const ranked = rankForUser({ products, interactions, userId: 'nia', limit: 4 });
    const ids = ranked.items.map((x) => String(x.product._id));
    assert.ok(ids.includes('c'));
    assert.equal(ranked.source, 'hybrid-rrf');
  });

  it('falls back to profile + popularity for a cold user', () => {
    const ranked = rankForUser({
      products,
      interactions,
      userId: 'new',
      profile: { occasions: ['Office'], colors: ['Navy'] },
      limit: 3,
    });
    assert.equal(ranked.source, 'cold-start-profile');
    const ids = ranked.items.map((x) => String(x.product._id));
    assert.ok(ids.includes('d'));
  });

  it('leave-one-out hybrid recall is at least popularity on this toy set', () => {
    const report = evaluateLeaveOneOut({ products, interactions, k: 3 });
    assert.ok(report.users >= 3);
    assert.ok(report.hybrid.recall_at_k >= report.popularity.recall_at_k);
  });
});
