/* ============================================================
   copy-web.mjs — Prépare le dossier `www/` que Capacitor copie
   dans l'app native iOS. La PWA web continue de tourner depuis
   la racine du dépôt ; `www/` n'est qu'une COPIE des fichiers
   web (aucune modification de l'app existante).
   Multiplateforme (Node pur), lançable sous Windows et macOS.
   ============================================================ */
import { rm, mkdir, cp, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(racine, 'www');

// Fichiers/dossiers web à embarquer dans l'app. On n'embarque PAS
// node_modules, supabase, docs, tests, scripts, resources, etc.
const ENTREES = [
  'index.html',
  'mentions.html',
  'confidentialite.html',
  'manifest.webmanifest',
  'sw.js',
  'css',
  'js',
  'img',
];

async function existe(chemin) {
  try { await access(chemin); return true; } catch { return false; }
}

async function main() {
  await rm(dest, { recursive: true, force: true });
  await mkdir(dest, { recursive: true });

  let copies = 0;
  for (const entree of ENTREES) {
    const src = join(racine, entree);
    if (!(await existe(src))) {
      console.warn(`[copy-web] ignoré (absent) : ${entree}`);
      continue;
    }
    await cp(src, join(dest, entree), { recursive: true });
    copies++;
  }

  const vendor = join(racine, 'js', 'vendor', 'html5-qrcode.min.js');
  if (!(await existe(vendor))) {
    console.warn('[copy-web] ⚠ js/vendor/html5-qrcode.min.js absent — lance d\'abord `npm run vendor`.');
  }

  console.log(`[copy-web] ${copies} entrées copiées dans www/`);
}

main().catch((e) => { console.error(e); process.exit(1); });
