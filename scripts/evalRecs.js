require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { connectDatabase } = require('../db');
const { seedIfEmpty } = require('./seedDemo');
const { runCatalogEval } = require('../services/recommendService');
const mongoose = require('mongoose');

async function main() {
  await connectDatabase();
  await seedIfEmpty();
  const report = await runCatalogEval(5);
  const outDir = path.join(__dirname, '..', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, 'eval-report.json');
  fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), ...report }, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
