#!/usr/bin/env node
/* Generates every Passify Market brand image from one SVG mark:
   app icon, Android adaptive icon, splash, notification icon, favicon, in-app logo.
   Run after a logo change:  node scripts/make-assets.js */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const PURPLE = '#534AB7';
const WHITE = '#FFFFFF';
const out = (f) => path.join(__dirname, '..', 'assets', f);

// The mark on a 1024 canvas: a shopping bag carrying the Passify checkmark.
const mark = (bag = WHITE, check = PURPLE) => `
  <path d="M428 396 V318 a84 84 0 0 1 168 0 V396" stroke="${bag}" stroke-width="40" fill="none" stroke-linecap="round"/>
  <path d="M300 372 H724 a40 40 0 0 1 39.6 34.4 L812 818 a60 60 0 0 1 -59.4 68 H271.4 a60 60 0 0 1 -59.4 -68 L260.4 406.4 A40 40 0 0 1 300 372 Z" fill="${bag}"/>
  <path d="M392 630 L478 712 L640 536" stroke="${check}" stroke-width="64" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

const svg = ({ size = 1024, bg, scale = 1, color, checkColor, radius = 0 }) => {
  const s = scale, o = (1024 - 1024 * s) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    ${bg ? `<rect width="1024" height="1024" rx="${radius}" fill="${bg}"/>` : ''}
    <g transform="translate(${o} ${o - 20 * s}) scale(${s})">${mark(color, checkColor)}</g></svg>`);
};

const png = (buf, file, size) => sharp(buf).resize(size, size).png().toFile(out(file));

(async () => {
  fs.mkdirSync(out(''), { recursive: true });
  await png(svg({ bg: PURPLE, scale: 0.84 }), 'icon.png', 1024);
  await png(svg({ scale: 0.56 }), 'adaptive-icon.png', 1024);
  await png(svg({ scale: 0.9 }), 'splash-icon.png', 512);
  await png(svg({ color: '#FFFFFF', checkColor: 'transparent', scale: 0.9 }), 'notification-icon.png', 96);
  await png(svg({ bg: PURPLE, scale: 0.8, radius: 220 }), 'favicon.png', 64);
  await png(svg({ bg: PURPLE, scale: 0.78, radius: 230 }), 'logo.png', 256);
  fs.writeFileSync(out('logo.svg'), svg({ bg: PURPLE, scale: 0.78, radius: 230 }));
  console.log('Brand assets written to assets/');
})();
