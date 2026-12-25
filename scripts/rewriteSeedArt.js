/** Rewrite demo SVGs on disk. Does not touch Mongo. */
const fs = require('fs');
const path = require('path');
const { slugify, buildSvg } = require('./seedArt');
const { PRODUCTS } = require('./seedDemo');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'seed');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
for (const row of PRODUCTS) {
  const file = path.join(UPLOAD_DIR, `${slugify(row.title)}.svg`);
  fs.writeFileSync(file, buildSvg(row));
}
console.log(`rewrote ${PRODUCTS.length} seed images`);
