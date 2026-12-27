const mongoose = require('mongoose');

const brandPaymentSchema = new mongoose.Schema({
  brandUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  brandName: { type: String, required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  planId: { type: String, required: true },
  amountPkr: { type: Number, required: true },
  currency: { type: String, default: 'pkr' },
  stripeSessionId: { type: String, required: true, unique: true },
  status: { type: String, enum: ['pending', 'paid', 'canceled'], default: 'pending' },
  featuredUntil: { type: Date, default: null },
  paidAt: { type: Date, default: null },
}, { timestamps: true });

brandPaymentSchema.virtual('id').get(function () {
  return this._id.toHexString();
});

brandPaymentSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('BrandPayment', brandPaymentSchema);
