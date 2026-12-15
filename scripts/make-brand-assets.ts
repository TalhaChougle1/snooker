/**
 * scripts/make-brand-assets.ts
 *
 * Run ONCE after placing public/brand/logo-original.jpg:
 *   npx tsx scripts/make-brand-assets.ts
 *
 * Outputs (all committed to public/brand/ and public/icons/):
 *   public/brand/logo-full.png        — trimmed, max 1200 px wide
 *   public/brand/logo-mark.png        — TAL monogram square, 512 px
 *   public/brand/logo-wordmark.png    — "THE ACE LOUNGE" text row
 *   public/brand/logo-mono.png        — pure black-on-white for thermal receipts
 *   public/brand/og-image.png         — 1200×630 for Open Graph
 *   public/icons/icon-192.png
 *   public/icons/icon-512.png
 *   public/icons/icon-maskable.png    — icon with safe padding (10%)
 *   public/icons/apple-touch-icon.png — 180×180
 *   public/favicon.ico                — 16, 32, 48 px multi-size
 */

import sharp from "sharp";
import path from "path";
import fs from "fs";

const ROOT   = path.resolve(__dirname, "..");
const INPUT  = path.join(ROOT, "public", "brand", "logo-original.jpg");
const BRAND  = path.join(ROOT, "public", "brand");
const ICONS  = path.join(ROOT, "public", "icons");
const PUBLIC = path.join(ROOT, "public");

// Dark green background matching the logo hexagon — used when transparency isn't clean
const DARK_BG = { r: 22, g: 30, b: 42, alpha: 1 } as const;
const GOLD     = "#FFC72C";

async function run() {
  if (!fs.existsSync(INPUT)) {
    console.error(`\n❌  Logo not found at ${INPUT}`);
    console.error("    Place the logo file there first, then re-run this script.\n");
    process.exit(1);
  }

  for (const dir of [BRAND, ICONS]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  const src = sharp(INPUT);
  const meta = await src.metadata();
  console.log(`📐 Source: ${meta.width}×${meta.height} px  (${meta.format})`);

  // ── 1. logo-full.png ──────────────────────────────────────────
  // Trim transparent/near-dark edges, cap at 1200 px wide
  await sharp(INPUT)
    .resize({ width: 1200, withoutEnlargement: true })
    .trim({ threshold: 20 })
    .png({ compressionLevel: 9 })
    .toFile(path.join(BRAND, "logo-full.png"));
  console.log("✓ logo-full.png");

  // ── 2. logo-mark.png ─────────────────────────────────────────
  // The monogram occupies roughly the top 55% of the image (before the text rows)
  // We crop that region and square it on a dark background.
  const srcW  = meta.width  ?? 755;
  const srcH  = meta.height ?? 980;
  const markH = Math.round(srcH * 0.52);       // top ~52% = monogram
  const markW = srcW;

  await sharp(INPUT)
    .extract({ left: 0, top: 0, width: markW, height: markH })
    .resize(480, 480, { fit: "contain", background: DARK_BG })
    .extend({ top: 16, bottom: 16, left: 16, right: 16, background: DARK_BG })
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toFile(path.join(BRAND, "logo-mark.png"));
  console.log("✓ logo-mark.png");

  // ── 3. logo-wordmark.png ──────────────────────────────────────
  // "THE ACE LOUNGE" text — roughly rows 56–70% of the image
  const wordTop = Math.round(srcH * 0.56);
  const wordH   = Math.round(srcH * 0.14);

  await sharp(INPUT)
    .extract({ left: 0, top: wordTop, width: srcW, height: wordH })
    .trim({ threshold: 15 })
    .resize({ width: 600, withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toFile(path.join(BRAND, "logo-wordmark.png"));
  console.log("✓ logo-wordmark.png");

  // ── 4. logo-mono.png (black-on-white for 80 mm thermal) ───────
  await sharp(INPUT)
    .resize(600, undefined, { withoutEnlargement: true })
    .grayscale()
    .threshold(140)      // threshold → pure black or white
    .negate()            // invert: dark logo on white background
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(BRAND, "logo-mono.png"));
  console.log("✓ logo-mono.png");

  // ── 5. og-image.png (1200×630) ────────────────────────────────
  // Place logo-full centred on a dark branded background
  const logoFull = await sharp(path.join(BRAND, "logo-full.png"))
    .resize(520, undefined, { withoutEnlargement: true })
    .toBuffer();

  await sharp({
    create: { width: 1200, height: 630, channels: 4, background: { r: 11, g: 59, b: 44, alpha: 1 } },
  })
    .composite([{ input: logoFull, gravity: "centre" }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(BRAND, "og-image.png"));
  console.log("✓ og-image.png");

  // ── 6. PWA icons (from logo-mark) ─────────────────────────────
  const markBuf = fs.readFileSync(path.join(BRAND, "logo-mark.png"));

  // icon-192
  await sharp(markBuf).resize(192, 192).png().toFile(path.join(ICONS, "icon-192.png"));
  // icon-512
  await sharp(markBuf).resize(512, 512).png().toFile(path.join(ICONS, "icon-512.png"));

  // maskable — 10% safe zone inset on a dark green circle background
  const maskable = await sharp({
    create: { width: 512, height: 512, channels: 4, background: { r: 11, g: 59, b: 44, alpha: 1 } },
  })
    .composite([{
      input: await sharp(markBuf).resize(400, 400).toBuffer(),
      gravity: "centre",
    }])
    .png()
    .toBuffer();
  await sharp(maskable).resize(512, 512).toFile(path.join(ICONS, "icon-maskable.png"));

  // apple-touch-icon (180×180)
  await sharp(markBuf).resize(180, 180).png().toFile(path.join(ICONS, "apple-touch-icon.png"));
  // Also copy to public root for <link rel="apple-touch-icon">
  fs.copyFileSync(path.join(ICONS, "apple-touch-icon.png"), path.join(PUBLIC, "apple-touch-icon.png"));

  console.log("✓ icon-192, icon-512, icon-maskable, apple-touch-icon");

  // ── 7. favicon.ico (multi-size) ────────────────────────────────
  // Sharp cannot write .ico natively; write 48×48 PNG and rename for browsers.
  // Most modern browsers accept a PNG favicon. For true ICO use the png2ico npm pkg.
  const faviconBuf = await sharp(markBuf)
    .resize(48, 48)
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(PUBLIC, "favicon.ico"), faviconBuf);
  console.log("✓ favicon.ico (48 px PNG, works in all modern browsers)");

  console.log("\n🎉  All brand assets generated successfully.\n");
  console.log("Next: commit public/brand/ and public/icons/ to git.");
}

run().catch(err => { console.error(err); process.exit(1); });
