const BrandPayment = require('../models/BrandPayment');
const Product = require('../models/Product');
const User = require('../models/User');
const Brand = require('../models/Brand');

const FEATURED_PLAN = {
  id: 'featured_7d',
  name: 'Featured listing',
  days: 7,
  amountPkr: 4999,
  currency: 'pkr',
};

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    const err = new Error('Stripe is not configured.');
    err.status = 503;
    throw err;
  }
  return require('stripe')(key);
}

function shopOrigin() {
  return (process.env.FRONTEND_URL || 'http://127.0.0.1:5174').replace(/\/$/, '');
}

function isFeatured(product, now = new Date()) {
  return Boolean(product?.featuredUntil && new Date(product.featuredUntil) > now);
}

async function brandNameForUser(userId) {
  const user = await User.findById(userId);
  if (!user || user.role !== 'brand' || !user.brandProfile) {
    const err = new Error('Brand account required.');
    err.status = 403;
    throw err;
  }
  const brand = await Brand.findById(user.brandProfile);
  if (!brand?.name) {
    const err = new Error('Brand profile is missing.');
    err.status = 400;
    throw err;
  }
  return { user, brand };
}

async function listFeaturedProducts(limit = 8) {
  const now = new Date();
  return Product.find({ featuredUntil: { $gt: now } })
    .sort({ featuredUntil: -1 })
    .limit(limit);
}

async function billingSummary(userId) {
  const { brand } = await brandNameForUser(userId);
  const products = await Product.find({ brand: brand.name }).sort({ title: 1 });
  const payments = await BrandPayment.find({ brandUser: userId })
    .sort({ createdAt: -1 })
    .limit(20)
    .populate('product', 'title images brand');
  return {
    plan: FEATURED_PLAN,
    brand: brand.name,
    products: products.map((p) => ({
      id: String(p._id),
      title: p.title,
      price: p.price,
      images: p.images,
      featured: isFeatured(p),
      featuredUntil: p.featuredUntil,
    })),
    payments,
  };
}

async function createFeaturedCheckout(userId, productId) {
  const { user, brand } = await brandNameForUser(userId);
  const product = await Product.findById(productId);
  if (!product) {
    const err = new Error('Product not found.');
    err.status = 404;
    throw err;
  }
  if (String(product.brand).toLowerCase() !== String(brand.name).toLowerCase()) {
    const err = new Error('You can feature only your own pieces.');
    err.status = 403;
    throw err;
  }

  const stripe = stripeClient();
  const origin = shopOrigin();
  const sessionParams = {
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: user.email,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: FEATURED_PLAN.currency,
        unit_amount: FEATURED_PLAN.amountPkr * 100,
        product_data: {
          name: `${FEATURED_PLAN.name}: ${product.title}`,
          description: `${FEATURED_PLAN.days} days on the MeriCloset Featured row. Organic Ask and For You stay unpaid.`,
        },
      },
    }],
    metadata: {
      kind: 'brand_featured',
      planId: FEATURED_PLAN.id,
      productId: String(product._id),
      brandUserId: String(user._id),
      brandName: brand.name,
    },
    success_url: `${origin}/brand/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/brand/billing?canceled=1`,
  };
  let session;
  try {
    session = await stripe.checkout.sessions.create({
      ...sessionParams,
      branding_settings: {
        display_name: 'MeriCloset',
        background_color: '#f7f4ef',
        button_color: '#0d9488',
        border_style: 'rounded',
        font_family: 'inter',
      },
    }, { apiVersion: '2025-09-30.clover' });
  } catch (err) {
    const unknownBrand = String(err?.message || '').includes('branding_settings');
    if (!unknownBrand) throw err;
    session = await stripe.checkout.sessions.create(sessionParams);
  }

  await BrandPayment.create({
    brandUser: user._id,
    brandName: brand.name,
    product: product._id,
    planId: FEATURED_PLAN.id,
    amountPkr: FEATURED_PLAN.amountPkr,
    currency: FEATURED_PLAN.currency,
    stripeSessionId: session.id,
    status: 'pending',
  });

  return { url: session.url, sessionId: session.id };
}

async function fulfillPaidSession(session) {
  if (!session?.id) {
    const err = new Error('Missing Stripe session.');
    err.status = 400;
    throw err;
  }
  if (session.metadata?.kind !== 'brand_featured') {
    return { skipped: true };
  }
  if (session.payment_status !== 'paid' && session.status !== 'complete') {
    const err = new Error('Payment is not complete yet.');
    err.status = 409;
    throw err;
  }

  const payment = await BrandPayment.findOne({ stripeSessionId: session.id });
  if (!payment) {
    const err = new Error('Billing record not found.');
    err.status = 404;
    throw err;
  }
  if (payment.status === 'paid' && payment.featuredUntil) {
    const product = await Product.findById(payment.product);
    return { already: true, payment, product };
  }

  const product = await Product.findById(payment.product);
  if (!product) {
    const err = new Error('Product not found.');
    err.status = 404;
    throw err;
  }

  const now = new Date();
  const base = product.featuredUntil && product.featuredUntil > now ? product.featuredUntil : now;
  const featuredUntil = new Date(base.getTime() + FEATURED_PLAN.days * 24 * 60 * 60 * 1000);
  product.featuredUntil = featuredUntil;
  product.featuredPlan = FEATURED_PLAN.id;
  await product.save();

  payment.status = 'paid';
  payment.paidAt = now;
  payment.featuredUntil = featuredUntil;
  await payment.save();

  return { already: false, payment, product };
}

async function confirmSessionForBrand(userId, sessionId) {
  await brandNameForUser(userId);
  const stripe = stripeClient();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (String(session.metadata?.brandUserId) !== String(userId)) {
    const err = new Error('This payment does not belong to your brand.');
    err.status = 403;
    throw err;
  }
  return fulfillPaidSession(session);
}

async function handleStripeWebhook(rawBody, signature) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    const err = new Error('Stripe webhook secret is not configured.');
    err.status = 503;
    throw err;
  }
  const stripe = stripeClient();
  const event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  if (event.type === 'checkout.session.completed') {
    await fulfillPaidSession(event.data.object);
  }
  return { received: true, type: event.type };
}

module.exports = {
  FEATURED_PLAN,
  isFeatured,
  listFeaturedProducts,
  billingSummary,
  createFeaturedCheckout,
  confirmSessionForBrand,
  handleStripeWebhook,
  fulfillPaidSession,
};
