const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const racine = path.resolve(__dirname, '..');

function chargerMoteur() {
  const contexte = {
    console,
    Profil: { langue: 'fr', prefs: {} },
    t: (cle) => cle,
  };
  vm.createContext(contexte);
  vm.runInContext(
    fs.readFileSync(path.join(racine, 'js/config.js'), 'utf8') + '\nthis.CONFIG = CONFIG;',
    contexte
  );
  vm.runInContext(
    fs.readFileSync(path.join(racine, 'js/score.js'), 'utf8') + '\nthis.Score = Score;',
    contexte
  );
  return contexte.Score;
}

function produit(partiel = {}) {
  return {
    code: '1234567890123',
    nutriments: {},
    additifs: [],
    ingredientsTexte: '',
    allergenes: [],
    analyse: [],
    labels: [],
    categories: [],
    nova: null,
    nbIngredients: null,
    donneesDisponibles: {
      additifs: false,
      ingredients: false,
      nova: false,
      nbIngredients: false,
    },
    ...partiel,
  };
}

test('un produit vide ne reçoit jamais une note positive par défaut', () => {
  const Score = chargerMoteur();
  const analyse = Score.analyser(produit());
  assert.equal(analyse.notable, false);
  assert.equal(analyse.score, null);
  assert.equal(analyse.bande.id, 'inconnu');
});

test('quatre nutriments sans composition restent insuffisants', () => {
  const Score = chargerMoteur();
  const analyse = Score.analyser(produit({
    nutriments: {
      sugars_100g: 4,
      salt_100g: 0.2,
      'saturated-fat_100g': 1,
      'energy-kcal_100g': 120,
    },
  }));
  assert.equal(analyse.notable, false);
  assert.equal(analyse.score, null);
});

test('une chaîne nutritionnelle vide n’est pas interprétée comme zéro', () => {
  const Score = chargerMoteur();
  const analyse = Score.analyser(produit({
    nutriments: {
      sugars_100g: '',
      salt_100g: '',
      'saturated-fat_100g': '',
      'energy-kcal_100g': '',
    },
    ingredientsTexte: 'eau',
    donneesDisponibles: { additifs: true, ingredients: true, nova: false, nbIngredients: false },
  }));
  assert.equal(analyse.completude.nutrimentsConnus, 0);
  assert.equal(analyse.score, null);
});

test('un produit suffisamment renseigné reçoit une note bornée', () => {
  const Score = chargerMoteur();
  const analyse = Score.analyser(produit({
    nutriments: {
      sugars_100g: 4,
      salt_100g: 0.2,
      'saturated-fat_100g': 1,
      'energy-kcal_100g': 120,
      fiber_100g: 4,
      proteins_100g: 7,
    },
    ingredientsTexte: 'avoine, pomme',
    nova: 1,
    nbIngredients: 2,
    donneesDisponibles: {
      additifs: true,
      ingredients: true,
      nova: true,
      nbIngredients: true,
    },
  }));
  assert.equal(analyse.notable, true);
  assert.equal(Number.isInteger(analyse.score), true);
  assert.equal(analyse.score >= 0 && analyse.score <= 100, true);
});

test('alternatives et comparateur refusent les fiches non notables', () => {
  const Score = chargerMoteur();
  const incomplet = produit();
  const analyse = Score.analyser(incomplet);
  assert.equal(Score.choisirAlternatives(incomplet, analyse, []).length, 0);
  assert.equal(Score.comparer(incomplet, analyse, incomplet, analyse).comparable, false);
});

test('la mini-base communautaire ne remplace plus window.fetch', () => {
  const source = fs.readFileSync(path.join(racine, 'js/product-search-vitascan.js'), 'utf8');
  assert.equal(source.includes('window.fetch ='), false);
  assert.equal(source.includes('patchFetchForCustomProducts'), false);
});

test('le SQL ne recrée aucune politique anonyme critique', () => {
  const sql = fs.readFileSync(path.join(racine, 'docs/supabase-setup.sql'), 'utf8');
  assert.equal(/create policy "enregistrer produit openfoodfacts"/i.test(sql), false);
  assert.equal(/create policy "(?:creer|lire|modifier) recherche internet demo anon"/i.test(sql), false);
  assert.equal(/create policy "televerser images submissions demo"/i.test(sql), false);
  assert.equal(/grant select, insert, update on table public\.product_research_jobs to anon/i.test(sql), false);
  assert.equal(/set status = 'needs_review'[\s\S]+source = 'openfoodfacts'/i.test(sql), true);
});

test('le navigateur ne publie plus directement dans la base produit validée', () => {
  const backend = fs.readFileSync(path.join(racine, 'js/backend.js'), 'utf8');
  assert.equal(/from\(['"]vitascan_products['"]\)[\s\S]{0,160}\.upsert\(/.test(backend), false);
  assert.equal(backend.includes("functions.invoke('cache-openfoodfacts-product'"), true);
});

test('Premium ne peut plus être attribué par le navigateur', () => {
  const config = fs.readFileSync(path.join(racine, 'js/config.js'), 'utf8');
  const premium = fs.readFileSync(path.join(racine, 'js/premium.js'), 'utf8');
  const backend = fs.readFileSync(path.join(racine, 'js/backend.js'), 'utf8');
  const app = fs.readFileSync(path.join(racine, 'js/app.js'), 'utf8');

  assert.equal(config.includes('codeTest:'), false);
  assert.equal(premium.includes('activerSimulation'), false);
  assert.equal(premium.includes('activerParCode'), false);
  assert.equal(backend.includes('premium: u.premium'), false);
  assert.equal(backend.includes('premium_expire_le: u.premiumExpireLe'), false);
  assert.equal(app.includes('form-code-premium'), false);
});

test('aucune connexion Google ou Apple simulée ne contourne Supabase', () => {
  const auth = fs.readFileSync(path.join(racine, 'js/auth.js'), 'utf8');
  const app = fs.readFileSync(path.join(racine, 'js/app.js'), 'utf8');

  assert.equal(auth.includes('connecterGoogle()'), false);
  assert.equal(auth.includes('connecterApple()'), false);
  assert.equal(app.includes('id="connexion-google"'), false);
  assert.equal(app.includes('id="connexion-apple"'), false);
  assert.equal(app.includes("Auth.backendConfigure ? t('auth.erreurServeur')"), true);
});

test('les colonnes Premium Supabase sont réservées au serveur', () => {
  const sql = fs.readFileSync(path.join(racine, 'docs/supabase-setup.sql'), 'utf8');
  const droitsColonnes = [...sql.matchAll(
    /grant\s+(?:insert|update)\s*\(([^)]+)\)\s*on table public\.profils/gi
  )];

  assert.equal(sql.includes('revoke all on table public.profils from anon, authenticated'), true);
  assert.equal(droitsColonnes.length, 2);
  for (const droit of droitsColonnes) {
    assert.equal(/premium/i.test(droit[1]), false);
  }
  assert.equal(sql.includes("if auth.role() = 'authenticated' then"), true);
  assert.equal(sql.includes('new.premium = old.premium'), true);
  assert.equal(sql.includes('new.premium_expire_le = old.premium_expire_le'), true);
});

test('les messages de sécurité existent dans les trois langues', () => {
  const contexte = { Profil: { langue: 'fr' } };
  vm.createContext(contexte);
  vm.runInContext(
    fs.readFileSync(path.join(racine, 'js/i18n.js'), 'utf8') + '\nthis.I18N = I18N;',
    contexte
  );
  for (const langue of ['fr', 'nl', 'en']) {
    assert.equal(typeof contexte.I18N[langue].noteIndisponible, 'string');
    assert.equal(typeof contexte.I18N[langue].donneesLocalesSupprimeesCompteConserve, 'string');
  }
});

test('la suppression locale efface profil, cache et brouillons communautaires', async () => {
  const donnees = new Map([
    ['vitascan_profil_v1', '{}'],
    ['vitascan_custom_products_v1', '{}'],
    ['vitascan_pending_products_v1', '[]'],
  ]);
  const contexte = {
    localStorage: {
      getItem: cle => donnees.get(cle) ?? null,
      setItem: (cle, valeur) => donnees.set(cle, valeur),
      removeItem: cle => donnees.delete(cle),
    },
    Backend: {
      supprimerProfil: async () => ({ ok: true, compteSupprime: true }),
      planifierSync() {},
    },
    Offline: { viderCache() {} },
    Premium: { estPremium: () => false },
    CONFIG: { premium: { historiquePremiumMax: 500, historiqueGratuit: 20, favorisGratuits: 10 }, badges: [] },
    window: { VitaScanCustomProducts: { clear() {} } },
    Blob,
    URL,
    document: {},
  };
  vm.createContext(contexte);
  vm.runInContext(
    fs.readFileSync(path.join(racine, 'js/store.js'), 'utf8') + '\nthis.Store = Store;',
    contexte
  );
  const resultat = await contexte.Store.toutSupprimer();
  assert.equal(resultat.compteSupprime, true);
  assert.equal(donnees.has('vitascan_profil_v1'), false);
  assert.equal(donnees.has('vitascan_custom_products_v1'), false);
  assert.equal(donnees.has('vitascan_pending_products_v1'), false);
});
