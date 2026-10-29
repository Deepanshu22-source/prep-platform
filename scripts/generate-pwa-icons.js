const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const iconsDir = path.join(__dirname, '../public/icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// Master SVG design for PrepPlatform (Minimalist Dark Apple/Vercel Aesthetic)
const svgIcon = `
<svg width="512" height="512" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Pitch Black Canvas -->
  <rect width="512" height="512" fill="#000000" />
  
  <!-- Subtle Hairline Inner Border -->
  <rect x="24" y="24" width="464" height="464" rx="96" fill="#09090B" stroke="#27272A" stroke-width="4" />
  
  <!-- Sleek Radial Energy Node -->
  <circle cx="390" cy="120" r="14" fill="#34D399" />
  
  <!-- Brand Monogram 'PP' -->
  <!-- Left P -->
  <path d="M160 360V152H232C265 152 288 172 288 204C288 236 265 256 232 256H196V360H160ZM196 224H232C248 224 256 216 256 204C256 192 248 184 232 184H196V224Z" fill="#FFFFFF"/>
  
  <!-- Right P Accent -->
  <path d="M264 360V224H336C369 224 392 244 392 276C392 308 369 328 336 328H300V360H264ZM300 296H336C352 296 360 288 360 276C360 264 352 256 336 256H300V296Z" fill="#A1A1AA"/>
</svg>
`;

// Maskable SVG (Extra safe area padding for Android adaptive icons)
const svgMaskableIcon = `
<svg width="512" height="512" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" fill="#000000" />
  <g transform="translate(51, 51) scale(0.8)">
    <rect x="24" y="24" width="464" height="464" rx="96" fill="#09090B" stroke="#27272A" stroke-width="4" />
    <circle cx="390" cy="120" r="14" fill="#34D399" />
    <path d="M160 360V152H232C265 152 288 172 288 204C288 236 265 256 232 256H196V360H160ZM196 224H232C248 224 256 216 256 204C256 192 248 184 232 184H196V224Z" fill="#FFFFFF"/>
    <path d="M264 360V224H336C369 224 392 244 392 276C392 308 369 328 336 328H300V360H264ZM300 296H336C352 296 360 288 360 276C360 264 352 256 336 256H300V296Z" fill="#A1A1AA"/>
  </g>
</svg>
`;

async function generate() {
  const svgBuffer = Buffer.from(svgIcon);
  const svgMaskableBuffer = Buffer.from(svgMaskableIcon);

  // Write SVG master
  fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgIcon);

  // Generate 512x512
  await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(iconsDir, 'icon-512x512.png'));

  // Generate 192x192
  await sharp(svgBuffer)
    .resize(192, 192)
    .png()
    .toFile(path.join(iconsDir, 'icon-192x192.png'));

  // Generate Maskable 512x512
  await sharp(svgMaskableBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(iconsDir, 'icon-maskable-512x512.png'));

  // Generate Maskable 192x192
  await sharp(svgMaskableBuffer)
    .resize(192, 192)
    .png()
    .toFile(path.join(iconsDir, 'icon-maskable-192x192.png'));

  // Generate Apple Touch Icon 180x180
  await sharp(svgBuffer)
    .resize(180, 180)
    .png()
    .toFile(path.join(iconsDir, 'apple-touch-icon.png'));

  // Favicon 32x32
  await sharp(svgBuffer)
    .resize(32, 32)
    .png()
    .toFile(path.join(iconsDir, 'favicon-32x32.png'));

  console.log('✓ All PWA icons generated successfully in public/icons/');
}

generate().catch(err => {
  console.error('Error generating icons:', err);
  process.exit(1);
});
