/**
 * Demo catalog art. Studio tile + garment silhouette. No title text on the image.
 */
function slugify(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function hexLum(hue) {
  const hex = String(hue || '').replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16) || 0;
  const g = parseInt(hex.slice(2, 4), 16) || 0;
  const b = parseInt(hex.slice(4, 6), 16) || 0;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function shade(hue, amount) {
  const hex = String(hue || '#888888').replace('#', '');
  const n = (i) => Math.max(0, Math.min(255, (parseInt(hex.slice(i, i + 2), 16) || 0) + amount));
  return `#${[n(0), n(2), n(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function kindFor(row) {
  const title = String(row.title || '').toLowerCase();
  const category = String(row.category || '').toLowerCase();
  const tags = (row.tags || []).join(' ').toLowerCase();
  const hay = `${title} ${category} ${tags}`;
  if (/khussa|loafer|shoe|footwear/.test(hay)) return 'shoe';
  if (/earring|jewel/.test(hay)) return 'jewel';
  if (/tote|bag/.test(hay)) return 'bag';
  if (/shawl|dupatta/.test(hay) && !/suit|set/.test(title)) return 'shawl';
  if (/pant|trouser|cargo/.test(hay)) return 'pants';
  if (/waistcoat|vest/.test(hay)) return 'vest';
  if (/jacket/.test(hay)) return 'jacket';
  if (/tee|t-shirt|shirt/.test(hay)) return 'shirt';
  if (/lehenga|angrakha/.test(hay)) return 'dress';
  return 'kurta';
}

function garment(kind, fill, fold) {
  const stroke = shade(fill, hexLum(fill) > 0.62 ? -78 : 28);
  const common = `fill="${fill}" stroke="${stroke}" stroke-width="6" stroke-linejoin="round"`;
  if (kind === 'shoe') {
    return `
      <ellipse cx="250" cy="470" rx="118" ry="42" ${common}/>
      <path d="M150 455 Q210 390 300 400 Q360 408 372 455 Q300 478 150 470 Z" ${common}/>
      <ellipse cx="400" cy="500" rx="118" ry="42" ${common}/>
      <path d="M300 485 Q360 420 450 430 Q510 438 522 485 Q450 508 300 500 Z" ${common}/>
    `;
  }
  if (kind === 'jewel') {
    return `
      <circle cx="270" cy="300" r="18" fill="${fold}"/>
      <path d="M270 318 L270 390" stroke="${stroke}" stroke-width="8"/>
      <circle cx="270" cy="430" r="46" ${common}/>
      <circle cx="370" cy="300" r="18" fill="${fold}"/>
      <path d="M370 318 L370 390" stroke="${stroke}" stroke-width="8"/>
      <circle cx="370" cy="430" r="46" ${common}/>
    `;
  }
  if (kind === 'bag') {
    return `
      <path d="M230 300 Q320 210 410 300" fill="none" stroke="${stroke}" stroke-width="14"/>
      <rect x="190" y="300" width="260" height="250" rx="28" ${common}/>
      <path d="M210 360 H430" stroke="${fold}" stroke-width="8" opacity="0.45"/>
    `;
  }
  if (kind === 'shawl') {
    return `
      <path d="M170 250 Q320 190 470 250 L500 560 Q320 620 140 560 Z" ${common}/>
      <path d="M200 300 Q320 270 440 300" fill="none" stroke="${fold}" stroke-width="8" opacity="0.4"/>
    `;
  }
  if (kind === 'pants') {
    return `
      <path d="M230 210 H410 L430 250 H210 Z" ${common}/>
      <path d="M214 250 H318 L300 640 H214 Z" ${common}/>
      <path d="M322 250 H426 L426 640 H340 Z" ${common}/>
    `;
  }
  if (kind === 'vest') {
    return `
      <path d="M250 190 L320 250 L390 190 L430 230 L410 620 H230 L210 230 Z" ${common}/>
      <path d="M320 250 V620" stroke="${fold}" stroke-width="6" opacity="0.35"/>
    `;
  }
  if (kind === 'jacket') {
    return `
      <path d="M200 230 L250 190 H390 L440 230 L470 300 L430 320 L420 640 H220 L210 320 L170 300 Z" ${common}/>
      <path d="M320 200 V640" stroke="${fold}" stroke-width="7" opacity="0.35"/>
    `;
  }
  if (kind === 'shirt') {
    return `
      <path d="M210 220 L255 185 H385 L430 220 L500 280 L455 320 L430 290 L420 620 H220 L210 290 L185 320 L140 280 Z" ${common}/>
      <path d="M255 185 Q320 230 385 185" fill="none" stroke="${stroke}" stroke-width="8"/>
    `;
  }
  if (kind === 'dress') {
    return `
      <path d="M230 200 L270 175 H370 L410 200 L455 250 L420 275 L470 640 H170 L220 275 L185 250 Z" ${common}/>
      <path d="M270 175 Q320 215 370 175" fill="none" stroke="${stroke}" stroke-width="8"/>
    `;
  }
  return `
    <path d="M215 215 L255 180 H385 L425 215 L500 275 L455 315 L430 285 L445 640 H195 L210 285 L185 315 L140 275 Z" ${common}/>
    <path d="M255 180 Q320 225 385 180" fill="none" stroke="${stroke}" stroke-width="8"/>
    <path d="M250 340 H390" stroke="${fold}" stroke-width="7" opacity="0.28"/>
  `;
}

function buildSvg(row) {
  const hue = row.hue || '#8a8f98';
  const kind = kindFor(row);
  const studio = hexLum(hue) > 0.78 ? '#ece7df' : '#f4f0ea';
  const fold = shade(hue, hexLum(hue) > 0.55 ? -28 : 36);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="800" viewBox="0 0 640 800">
  <rect width="640" height="800" fill="${studio}"/>
  <ellipse cx="320" cy="690" rx="170" ry="22" fill="#000" opacity="0.08"/>
  ${garment(kind, hue, fold)}
</svg>`;
}

module.exports = { slugify, buildSvg, kindFor };
