#!/usr/bin/env node
/* Generates every CampusMart brand image from one SVG mark:
   app icon, Android adaptive icon, splash, notification icon, favicon, in-app logo.
   Run after a logo change:  node scripts/make-assets.js */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const GOLD = '#D4A017';
const INK = '#1A1208';
const out = (f) => path.join(__dirname, '..', 'assets', f);

// The mark on a 1024 canvas: a gold shopping bag carrying a graduation cap.
const mark = (bag = GOLD, cap = INK) => `
  <path d="M428 396 V318 a84 84 0 0 1 168 0 V396" stroke="${bag}" stroke-width="40" fill="none" stroke-linecap="round"/>
  <path d="M300 372 H724 a40 40 0 0 1 39.6 34.4 L812 818 a60 60 0 0 1 -59.4 68 H271.4 a60 60 0 0 1 -59.4 -68 L260.4 406.4 A40 40 0 0 1 300 372 Z" fill="${bag}"/>
  <circle cx="428" cy="430" r="18" fill="${cap}" opacity="0.9"/>
  <circle cx="596" cy="430" r="18" fill="${cap}" opacity="0.9"/>
  <path d="M512 520 L712 604 L512 688 L312 604 Z" fill="${cap}"/>
  <path d="M402 648 V728 C402 778 622 778 622 728 V648 L512 694 Z" fill="${cap}"/>
  <path d="M712 604 V724" stroke="${cap}" stroke-width="18" stroke-linecap="round"/>
  <circle cx="712" cy="738" r="20" fill="${cap}"/>`;

const svg = ({ size = 1024, bg, scale = 1, color, capColor, radius = 0 }) => {
  const s = scale, o = (1024 - 1024 * s) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    ${bg ? `<rect width="1024" height="1024" rx="${radius}" fill="${bg}"/>` : ''}
    <g transform="translate(${o} ${o - 20 * s}) scale(${s})">${mark(color, capColor)}</g></svg>`);
};

const png = (buf, file, size) => sharp(buf).resize(size, size).png().toFile(out(file));

(async () => {
  fs.mkdirSync(out(''), { recursive: true });
  await png(svg({ bg: INK, scale: 0.84 }), 'icon.png', 1024);
  await png(svg({ scale: 0.56 }), 'adaptive-icon.png', 1024);
  await png(svg({ scale: 0.9 }), 'splash-icon.png', 512);
  await png(svg({ color: '#FFFFFF', capColor: 'transparent', scale: 0.9 }), 'notification-icon.png', 96);
  await png(svg({ bg: INK, scale: 0.8, radius: 220 }), 'favicon.png', 64);
  await png(svg({ bg: INK, scale: 0.78, radius: 230 }), 'logo.png', 256);
  fs.writeFileSync(out('logo.svg'), svg({ bg: INK, scale: 0.78, radius: 230 }));
  console.log('Brand assets written to assets/');
})();
