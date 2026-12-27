const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { FEATURED_PLAN, isFeatured } = require('../services/brandBilling');

describe('brandBilling', () => {
  it('keeps one featured plan with a server-side PKR price', () => {
    assert.equal(FEATURED_PLAN.id, 'featured_7d');
    assert.equal(FEATURED_PLAN.days, 7);
    assert.equal(FEATURED_PLAN.currency, 'pkr');
    assert.ok(FEATURED_PLAN.amountPkr >= 500);
  });

  it('treats a future featuredUntil as featured', () => {
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);
    assert.equal(isFeatured({ featuredUntil: future }), true);
    assert.equal(isFeatured({ featuredUntil: past }), false);
    assert.equal(isFeatured({}), false);
  });
});
