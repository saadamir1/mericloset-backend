// Load environment variables FIRST
require("dns").setServers(["1.1.1.1", "8.8.8.8"]);
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const morgan = require('morgan');
const mongoose = require('mongoose');
const path = require('path');

const app = express();

const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes/index');
const authJwt = require('./helpers/jwt');
const errorhandler = require('./helpers/error-handler');
const stripeRoutes = require('./routes/stripeRoutes');
const cashOrderRoutes = require('./routes/cashOrderRoutes');
const billingWebhook = require('./routes/billingWebhook');
const { connectDatabase } = require('./db');
const { seedIfEmpty } = require('./scripts/seedDemo');
const { mlHealth } = require('./services/mlClient');
const { ensureMlIndex } = require('./services/recommendService');

const api = process.env.API_URL || '/api/v1';
const PORT = process.env.PORT || 3000;

app.use(cors());
app.post(`${api}/billing/webhook`, express.raw({ type: 'application/json' }), billingWebhook);
app.use(bodyParser.json());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('tiny'));
app.use(authJwt());
app.use(errorhandler);

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    ok: dbUp,
    service: 'mericloset-backend',
    db: dbUp ? 'connected' : 'down',
    mode: app.locals.dbMode || 'unknown',
  });
});

app.get('/health', async (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  const ml = await mlHealth();
  res.status(dbUp ? 200 : 503).json({
    ok: dbUp,
    db: dbUp ? 'connected' : 'down',
    mode: app.locals.dbMode || 'unknown',
    ml: ml.ok ? 'ready' : 'down',
  });
});

app.use(api, routes);
app.use('/', stripeRoutes);
app.use('/', cashOrderRoutes);

app.use(errorHandler);

async function start() {
  const db = await connectDatabase();
  app.locals.dbMode = db.mode;
  if (process.env.DEMO_SEED !== '0') {
    await seedIfEmpty();
  }
  try {
    const indexed = await ensureMlIndex();
    console.log(indexed ? 'ML catalog indexed' : 'ML sidecar not ready — heuristic fallback on');
  } catch (err) {
    console.warn('ML index skipped:', err.message);
  }
  app.listen(PORT, () => {
    console.log(`MeriCloset backend on http://localhost:${PORT} (${db.mode})`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start backend:', err);
    process.exit(1);
  });
}

module.exports = app;
