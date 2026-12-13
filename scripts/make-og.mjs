// Generates public/og-default.png (1200x630) from the site config. Run: node scripts/make-og.mjs
import sharp from 'sharp';
const name = process.argv[2] ?? 'Amandeep Singh';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#0f2238"/>
  <circle cx="1100" cy="40" r="300" fill="#c47a35" opacity="0.18"/>
  <path fill="#1a3350" d="M0 520 120 420l70 45 130-130 110 100 70-35 150 140 120-100 90 55 160-160 140 130 40-20v185H0Z"/>
  <rect x="80" y="90" width="64" height="64" rx="14" fill="#fff"/>
  <path transform="translate(80 90)" d="M14 34 32 18l18 16v14a2 2 0 0 1-2 2H38V38H26v12H16a2 2 0 0 1-2-2Z" fill="#c47a35"/>
  <text x="164" y="133" font-family="Georgia, serif" font-size="30" fill="#fff">${name}</text>
  <text x="80" y="290" font-family="Georgia, serif" font-size="76" font-weight="600" fill="#fff">Calgary &amp; Area</text>
  <text x="80" y="380" font-family="Georgia, serif" font-size="76" font-weight="600" fill="#c47a35">Real Estate</text>
  <text x="80" y="450" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#ffffff" opacity="0.7">Search every MLS® listing · Free home valuations</text>
</svg>`;
await sharp(Buffer.from(svg)).png().toFile('public/og-default.png');
console.log('wrote public/og-default.png');
