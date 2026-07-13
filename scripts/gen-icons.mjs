/* ============================================================
   gen-icons.mjs — Génère les IMAGES SOURCES pour les icônes et
   l'écran de lancement iOS, à partir du logo vectoriel existant
   (img/logo.svg). Aucune déformation : le logo est centré sur un
   fond opaque (obligatoire pour l'icône App Store 1024×1024, qui
   ne doit contenir aucune transparence).

   Sorties (dans resources/) :
     - icon.png   1024×1024, fond crème opaque
     - splash.png 2732×2732, fond crème, logo centré

   Ensuite : `npm run assets` (@capacitor/assets) décline ces
   sources en toutes les tailles iOS dans ios/App/App/Assets.xcassets.
   ============================================================ */
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const resources = join(racine, 'resources');

const CREME = '#faf8f4'; // = manifest background_color

async function composerLogo(taille, tailleLogo, fond, sortie) {
  const svg = await readFile(join(racine, 'img', 'logo.svg'));
  // Rendu net du SVG à la taille voulue (densité élevée).
  const logo = await sharp(svg, { density: 400 })
    .resize(tailleLogo, tailleLogo, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const decalage = Math.round((taille - tailleLogo) / 2);
  await sharp({
    create: { width: taille, height: taille, channels: 3, background: fond },
  })
    .composite([{ input: logo, top: decalage, left: decalage }])
    .flatten({ background: fond })
    .removeAlpha() // aucune transparence (exigence App Store pour l'icône 1024)
    .png()
    .toFile(sortie);
}

async function main() {
  await mkdir(resources, { recursive: true });

  // Icône : logo à ~78 % pour laisser une marge (iOS applique un masque arrondi).
  await composerLogo(1024, 800, CREME, join(resources, 'icon.png'));
  console.log('[icons] resources/icon.png (1024×1024, opaque) généré.');

  // Écran de lancement : logo plus petit, centré.
  await composerLogo(2732, 900, CREME, join(resources, 'splash.png'));
  console.log('[icons] resources/splash.png (2732×2732) généré.');

  await writeFile(
    join(resources, 'README.md'),
    '# resources\n\nImages **sources** générées depuis `img/logo.svg` par `npm run icons`\n' +
    '(voir `scripts/gen-icons.mjs`). `npm run assets` les décline en tailles iOS.\n\n' +
    '- `icon.png` — 1024×1024, fond crème opaque (aucune transparence : exigence App Store).\n' +
    '- `splash.png` — 2732×2732, écran de lancement.\n\n' +
    'Remplace ces fichiers par une version validée par le propriétaire si besoin, puis\n' +
    'relance `npm run assets`.\n',
    'utf8'
  );
  console.log('[icons] Terminé.');
}

main().catch((e) => { console.error(e); process.exit(1); });
