/* ============================================================
   copy-vendor.mjs — Copie les librairies tierces depuis
   node_modules vers js/vendor/ pour les EMBARQUER dans le bundle
   de l'app (plus aucun chargement depuis un CDN).
     - html5-qrcode  : scanner iPhone / navigateurs sans BarcodeDetector
     - @supabase/supabase-js : authentification et base de données
   À relancer après `npm install` ou une mise à jour de version.
   ============================================================ */
import { mkdir, copyFile, access, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const vendorDir = join(racine, 'js', 'vendor');

async function existe(chemin) {
  try { await access(chemin); return true; } catch { return false; }
}

// Retourne le premier chemin existant dans la liste, sinon null.
async function premierExistant(chemins) {
  for (const c of chemins) if (await existe(c)) return c;
  return null;
}

async function main() {
  await mkdir(vendorDir, { recursive: true });

  const html5 = await premierExistant([
    join(racine, 'node_modules', 'html5-qrcode', 'html5-qrcode.min.js'),
    join(racine, 'node_modules', 'html5-qrcode', 'dist', 'html5-qrcode.min.js'),
  ]);
  if (!html5) throw new Error('html5-qrcode introuvable dans node_modules — lance `npm install`.');
  await copyFile(html5, join(vendorDir, 'html5-qrcode.min.js'));
  console.log('[vendor] html5-qrcode.min.js copié.');

  const supa = await premierExistant([
    join(racine, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.min.js'),
    join(racine, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.js'),
  ]);
  if (!supa) throw new Error('@supabase/supabase-js (build UMD) introuvable — lance `npm install`.');
  await copyFile(supa, join(vendorDir, 'supabase.min.js'));
  console.log('[vendor] supabase.min.js copié.');

  // Petit garde-fou : les libs UMD exposent bien leurs globals.
  const contenuSupa = await readFile(join(vendorDir, 'supabase.min.js'), 'utf8');
  if (!/supabase/i.test(contenuSupa.slice(0, 2000))) {
    console.warn('[vendor] ⚠ vérifie que supabase.min.js expose bien window.supabase.');
  }

  await writeFile(
    join(vendorDir, 'README.md'),
    '# js/vendor\n\nLibrairies tierces **embarquées** (aucun CDN). Générées par `npm run vendor`\n' +
    '(voir `scripts/copy-vendor.mjs`). Ne pas éditer à la main.\n\n' +
    '- `html5-qrcode.min.js` — html5-qrcode 2.3.8 (scanner iPhone / repli)\n' +
    '- `supabase.min.js` — @supabase/supabase-js v2 (build UMD)\n',
    'utf8'
  );

  console.log('[vendor] Terminé.');
}

main().catch((e) => { console.error(e); process.exit(1); });
