/**
 * Local demo catalog. Safe to re-run: upserts by slug/email, does not wipe other data.
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Product = require('../models/Product');
const User = require('../models/User');
const Profile = require('../models/Profile');
const Tracking = require('../models/Tracking');
const Favorite = require('../models/Favorite');
const Closet = require('../models/Closet');
const ClosetItem = require('../models/ClosetItem');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'seed');

const BRANDS = [
  { name: 'Khaadi', slug: 'khaadi', description: 'Lawn and ready-to-wear', website: 'https://pk.khaadi.com/' },
  { name: 'J.', slug: 'j-dot', description: 'Festive and everyday eastern wear', website: 'https://www.junaidjamshed.com/' },
  { name: 'Sapphire', slug: 'sapphire', description: 'Unstitched and pret', website: 'https://pk.sapphireonline.pk/' },
  { name: 'Gul Ahmed', slug: 'gul-ahmed', description: 'Lawn classics', website: 'https://www.gulahmedshop.com/' },
  { name: 'Outfitters', slug: 'outfitters', description: 'Casual western and footwear', website: 'https://outfitters.com.pk/' },
];

const CATEGORIES = ['Unstitched', 'Ready to wear', 'Menswear', 'Footwear', 'Accessories'];

const PRODUCTS = [
  { title: 'Sage embroidered lawn kurta', brand: 'Khaadi', category: 'Unstitched', colors: ['Green', 'Sage'], material: 'Lawn', occasion: 'Casual', price: 4290, tags: ['lawn', 'kurta', 'summer'], popularityIndex: 18, hue: '#7aa88a', description: 'Sage green embroidered lawn kurta for summer daytime wear.' },
  { title: 'Ivory chikankari lawn suit', brand: 'Khaadi', category: 'Unstitched', colors: ['White', 'Ivory'], material: 'Lawn', occasion: 'Casual', price: 5190, tags: ['lawn', 'chikankari'], popularityIndex: 16, hue: '#efe8d8', description: 'Ivory chikankari lawn suit, light unstitched summer set.' },
  { title: 'Maroon festive angrakha', brand: 'J.', category: 'Ready to wear', colors: ['Maroon'], material: 'Raw silk', occasion: 'Wedding', price: 9800, tags: ['angrakha', 'festive', 'wedding'], popularityIndex: 15, hue: '#7a2430', description: 'Maroon raw silk angrakha for wedding and festive nights.' },
  { title: 'Gold tissue festive kurta', brand: 'J.', category: 'Ready to wear', colors: ['Gold'], material: 'Tissue', occasion: 'Eid', price: 8600, tags: ['festive', 'eid', 'kurta'], popularityIndex: 14, hue: '#c4a15a', description: 'Gold tissue kurta for Eid gatherings and festive dinners.' },
  { title: 'Navy office cotton kurta', brand: 'Sapphire', category: 'Menswear', colors: ['Navy'], material: 'Cotton', occasion: 'Office', price: 3490, tags: ['kurta', 'cotton', 'office'], popularityIndex: 13, hue: '#243656', description: 'Navy cotton kurta for office and weekday wear.' },
  { title: 'Beige linen kurta', brand: 'Sapphire', category: 'Menswear', colors: ['Beige'], material: 'Linen', occasion: 'Casual', price: 3990, tags: ['linen', 'kurta'], popularityIndex: 11, hue: '#d8c7a4', description: 'Beige linen kurta, breathable casual menswear.' },
  { title: 'Printed lawn 3-piece teal', brand: 'Gul Ahmed', category: 'Unstitched', colors: ['Teal'], material: 'Lawn', occasion: 'Casual', price: 4590, tags: ['lawn', 'printed'], popularityIndex: 17, hue: '#0d9488', description: 'Teal printed lawn 3-piece for everyday summer dressing.' },
  { title: 'Black lawn with white border', brand: 'Gul Ahmed', category: 'Unstitched', colors: ['Black', 'White'], material: 'Lawn', occasion: 'Casual', price: 3890, tags: ['lawn', 'contrast'], popularityIndex: 12, hue: '#1c1c1c', description: 'Black lawn suit with white border, simple daily wear.' },
  { title: 'Everyday black tee', brand: 'Outfitters', category: 'Ready to wear', colors: ['Black'], material: 'Cotton', occasion: 'Casual', price: 1790, tags: ['tee', 'casual'], popularityIndex: 20, hue: '#222222', description: 'Everyday black cotton t-shirt, cheap casual western wear.' },
  { title: 'White oversized shirt', brand: 'Outfitters', category: 'Ready to wear', colors: ['White'], material: 'Cotton', occasion: 'Office', price: 2490, tags: ['shirt', 'office'], popularityIndex: 10, hue: '#f4f1ea', description: 'White oversized cotton shirt for office or weekend.' },
  { title: 'Gold khussa pair', brand: 'Outfitters', category: 'Footwear', colors: ['Gold'], material: 'Leather', occasion: 'Wedding', price: 2890, tags: ['khussa', 'footwear'], popularityIndex: 9, hue: '#b8923a', description: 'Gold leather khussa shoes for wedding and festive outfits.' },
  { title: 'Tan leather loafers', brand: 'Outfitters', category: 'Footwear', colors: ['Tan', 'Brown'], material: 'Leather', occasion: 'Office', price: 4590, tags: ['loafers', 'footwear'], popularityIndex: 8, hue: '#8a5a32', description: 'Tan leather loafers for office and smart casual days.' },
  { title: 'Emerald mehndi lehenga kurti', brand: 'J.', category: 'Ready to wear', colors: ['Green', 'Emerald'], material: 'Chiffon', occasion: 'Mehndi', price: 11200, tags: ['mehndi', 'festive'], popularityIndex: 13, hue: '#0f6b4c', description: 'Emerald chiffon kurti for mehndi and festive events.' },
  { title: 'Blush formal straight pants', brand: 'Khaadi', category: 'Ready to wear', colors: ['Pink', 'Blush'], material: 'Cambric', occasion: 'Office', price: 3290, tags: ['pants', 'formal'], popularityIndex: 7, hue: '#e2b7b0', description: 'Blush cambric straight pants for office formals.' },
  { title: 'Charcoal waistcoat', brand: 'Sapphire', category: 'Menswear', colors: ['Black', 'Charcoal'], material: 'Wash n wear', occasion: 'Wedding', price: 5490, tags: ['waistcoat', 'formal'], popularityIndex: 8, hue: '#3a3d44', description: 'Charcoal waistcoat for wedding and formal menswear.' },
  { title: 'Mustard block-print kurta', brand: 'Gul Ahmed', category: 'Ready to wear', colors: ['Gold', 'Mustard'], material: 'Khaddar', occasion: 'Casual', price: 3790, tags: ['kurta', 'block-print'], popularityIndex: 9, hue: '#c4922a', description: 'Mustard block-print khaddar kurta for casual days.' },
  { title: 'Pearl drop earrings', brand: 'Khaadi', category: 'Accessories', colors: ['White'], material: 'Alloy', occasion: 'Wedding', price: 1290, tags: ['earrings', 'accessory'], popularityIndex: 6, hue: '#ece6dc', description: 'Pearl drop earrings for wedding and festive looks.' },
  { title: 'Woven tote bag', brand: 'Outfitters', category: 'Accessories', colors: ['Beige'], material: 'Canvas', occasion: 'Casual', price: 1990, tags: ['bag', 'accessory'], popularityIndex: 5, hue: '#cbb892', description: 'Beige woven canvas tote for everyday carry.' },
  { title: 'Olive cargo trousers', brand: 'Outfitters', category: 'Menswear', colors: ['Green', 'Olive'], material: 'Cotton twill', occasion: 'Casual', price: 3190, tags: ['trousers', 'street'], popularityIndex: 7, hue: '#5c6840', description: 'Olive cargo trousers, street casual menswear.' },
  { title: 'Crimson velvet shawl', brand: 'J.', category: 'Accessories', colors: ['Red', 'Maroon'], material: 'Velvet', occasion: 'Wedding', price: 4590, tags: ['shawl', 'festive'], popularityIndex: 6, hue: '#8b1e2d', description: 'Crimson velvet shawl for wedding evenings.' },
  { title: 'Sky blue cambric suit', brand: 'Sapphire', category: 'Unstitched', colors: ['Blue'], material: 'Cambric', occasion: 'Casual', price: 3690, tags: ['cambric', 'summer'], popularityIndex: 10, hue: '#7eafd4', description: 'Sky blue cambric unstitched suit for summer.' },
  { title: 'Chocolate khaddar kurta', brand: 'Gul Ahmed', category: 'Menswear', colors: ['Brown'], material: 'Khaddar', occasion: 'Casual', price: 3290, tags: ['khaddar', 'winter'], popularityIndex: 8, hue: '#5a3a28', description: 'Chocolate brown khaddar kurta for winter casual wear.' },
  { title: 'Mint lawn dupatta set', brand: 'Khaadi', category: 'Unstitched', colors: ['Green', 'Mint'], material: 'Lawn', occasion: 'Eid', price: 4890, tags: ['lawn', 'eid'], popularityIndex: 12, hue: '#9dcec0', description: 'Mint lawn dupatta set for Eid and light festive days.' },
  { title: 'Ink blue denim jacket', brand: 'Outfitters', category: 'Ready to wear', colors: ['Navy', 'Blue'], material: 'Denim', occasion: 'Casual', price: 5290, tags: ['jacket', 'street'], popularityIndex: 9, hue: '#2a3f66', description: 'Ink blue denim jacket for street casual outfits.' },
];

function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function inkForHue(hue) {
  const hex = String(hue || "").replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16) || 0;
  const g = parseInt(hex.slice(2, 4), 16) || 0;
  const b = parseInt(hex.slice(4, 6), 16) || 0;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.62 ? "#1f2933" : "#f6f4f1";
}

function writeSvg(file, title, hue) {
  const ink = inkForHue(hue);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="800" viewBox="0 0 640 800">
  <rect width="640" height="800" fill="${hue}"/>
  <rect x="36" y="36" width="568" height="728" fill="none" stroke="${ink}" stroke-width="3" opacity="0.45"/>
  <text x="320" y="390" text-anchor="middle" font-family="Georgia, serif" font-size="28" fill="${ink}">${title.replace(/&/g, '&amp;')}</text>
  <text x="320" y="430" text-anchor="middle" font-family="sans-serif" font-size="16" fill="${ink}" opacity="0.85">MeriCloset</text>
</svg>`;
  fs.writeFileSync(file, svg);
}

async function upsertUser({ email, password, role, firstName, lastName, prefs }) {
  let user = await User.findOne({ email, role });
  const passwordHash = await bcrypt.hash(password, 10);
  if (!user) {
    const profile = await Profile.create({
      firstName,
      lastName,
      gender: '',
      preferences: prefs || {},
    });
    user = await User.create({
      username: email.split('@')[0],
      email,
      passwordHash,
      role,
      userProfile: role === 'user' ? profile._id : undefined,
    });
  }
  return user;
}

async function seedDemo({ quiet = false } = {}) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const cats = {};
  for (const name of CATEGORIES) {
    cats[name] = await Category.findOneAndUpdate({ name }, { name }, { upsert: true, new: true });
  }
  for (const b of BRANDS) {
    await Brand.findOneAndUpdate({ slug: b.slug }, b, { upsert: true, new: true });
  }

  const products = [];
  for (const row of PRODUCTS) {
    const slug = slugify(row.title);
    const file = `${slug}.svg`;
    writeSvg(path.join(UPLOAD_DIR, file), row.title, row.hue);
    const payload = {
      title: row.title,
      brand: row.brand,
      category: cats[row.category]._id,
      sizes: ['S', 'M', 'L', 'XL'],
      fitType: 'Regular Fit',
      colors: row.colors,
      material: row.material,
      price: row.price,
      stockStatus: 'In Stock',
      images: [`/uploads/seed/${file}`],
      occasion: row.occasion,
      description: row.description || `${row.title} from ${row.brand}. ${row.material} for ${row.occasion.toLowerCase()} wear.`,
      tags: row.tags,
      popularityIndex: row.popularityIndex,
    };
    let doc = await Product.findOne({ title: row.title, brand: row.brand });
    if (!doc) doc = await Product.create(payload);
    else {
      Object.assign(doc, payload);
      await doc.save();
    }
    products.push(doc);
  }

  const nia = await upsertUser({
    email: 'nia@demo.mericloset.local',
    password: 'Demo123!',
    role: 'user',
    firstName: 'Nia',
    lastName: 'Rahman',
    prefs: { style: 'lawn', color: 'Green' },
  });
  const omar = await upsertUser({
    email: 'omar@demo.mericloset.local',
    password: 'Demo123!',
    role: 'user',
    firstName: 'Omar',
    lastName: 'Khan',
    prefs: { style: 'menswear', color: 'Navy' },
  });
  const sara = await upsertUser({
    email: 'sara@demo.mericloset.local',
    password: 'Demo123!',
    role: 'user',
    firstName: 'Sara',
    lastName: 'Malik',
    prefs: { style: 'festive', color: 'Maroon' },
  });
  await upsertUser({
    email: 'admin@demo.mericloset.local',
    password: 'Demo123!',
    role: 'admin',
    firstName: 'Admin',
    lastName: 'Demo',
  });

  const byTitle = Object.fromEntries(products.map((p) => [p.title, p]));
  const extraShoppers = [
    ['hana', 'lawn', ['Sage embroidered lawn kurta', 'Mint lawn dupatta set', 'Ivory chikankari lawn suit', 'Black lawn with white border']],
    ['zain', 'western', ['Everyday black tee', 'Ink blue denim jacket', 'Olive cargo trousers', 'Woven tote bag', 'Tan leather loafers']],
    ['maha', 'festive', ['Gold tissue festive kurta', 'Maroon festive angrakha', 'Pearl drop earrings', 'Crimson velvet shawl']],
    ['bilal', 'winter', ['Chocolate khaddar kurta', 'Navy office cotton kurta', 'Charcoal waistcoat', 'Beige linen kurta']],
    ['iqra', 'lawn', ['Printed lawn 3-piece teal', 'Sky blue cambric suit', 'Sage embroidered lawn kurta', 'Blush formal straight pants']],
    ['danish', 'western', ['Everyday black tee', 'White oversized shirt', 'Ink blue denim jacket', 'Olive cargo trousers']],
    ['laiba', 'festive', ['Emerald mehndi lehenga kurti', 'Gold khussa pair', 'Pearl drop earrings', 'Gold tissue festive kurta']],
  ];
  const clusterUsers = [];
  for (const [name, style, titles] of extraShoppers) {
    const user = await upsertUser({
      email: `${name}@demo.mericloset.local`,
      password: 'Demo123!',
      role: 'user',
      firstName: name[0].toUpperCase() + name.slice(1),
      lastName: 'Demo',
      prefs: { style },
    });
    clusterUsers.push([user, titles]);
  }

  const views = [
    [nia, ['Sage embroidered lawn kurta', 'Ivory chikankari lawn suit', 'Printed lawn 3-piece teal', 'Mint lawn dupatta set', 'Sky blue cambric suit']],
    [sara, ['Maroon festive angrakha', 'Emerald mehndi lehenga kurti', 'Gold tissue festive kurta', 'Crimson velvet shawl', 'Pearl drop earrings', 'Gold khussa pair']],
    [omar, ['Navy office cotton kurta', 'Beige linen kurta', 'Tan leather loafers', 'Charcoal waistcoat', 'White oversized shirt']],
    ...clusterUsers,
  ];

  const seedUserIds = views.map(([user]) => user._id);
  await Tracking.deleteMany({ user: { $in: seedUserIds } });

  for (const [user, titles] of views) {
    for (const title of titles) {
      const product = byTitle[title];
      await Tracking.findOneAndUpdate(
        { user: user._id, product: product._id },
        {
          user: user._id,
          product: product._id,
          viewedAt: new Date(),
          actions: [{ actionType: 'viewed', timestamp: new Date() }],
          device: 'web',
        },
        { upsert: true, new: true },
      );
    }
  }

  await Favorite.findOneAndUpdate(
    { user: nia._id, product: byTitle['Sage embroidered lawn kurta']._id },
    { user: nia._id, product: byTitle['Sage embroidered lawn kurta']._id },
    { upsert: true },
  );
  await Favorite.findOneAndUpdate(
    { user: sara._id, product: byTitle['Maroon festive angrakha']._id },
    { user: sara._id, product: byTitle['Maroon festive angrakha']._id },
    { upsert: true },
  );

  let closet = await Closet.findOne({ user: nia._id });
  if (!closet) closet = await Closet.create({ user: nia._id, name: 'My closet' });
  const closetProduct = byTitle['Ivory chikankari lawn suit'];
  const existingItem = await ClosetItem.findOne({ closet: closet._id, product: closetProduct._id });
  if (!existingItem) {
    await ClosetItem.create({ closet: closet._id, product: closetProduct._id, customNotes: 'Eid lawn' });
  }

  if (!quiet) {
    console.log(`Seeded ${products.length} products and demo shoppers nia/omar/sara plus taste-cluster users (password Demo123!).`);
  }
  return { products: products.length, niaId: String(nia._id) };
}

async function seedIfEmpty() {
  const count = await Product.countDocuments();
  if (count > 0) return { skipped: true, products: count };
  return seedDemo({ quiet: false });
}

if (require.main === module) {
  require('dotenv').config();
  const { connectDatabase } = require('../db');
  connectDatabase()
    .then(() => seedDemo())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seedDemo, seedIfEmpty, PRODUCTS };
