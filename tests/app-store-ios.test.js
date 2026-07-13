/* ============================================================
   Tests ciblés « préparation App Store iOS » :
   - scanner html5-qrcode embarqué (plus aucun CDN) ;
   - Supabase embarqué (plus aucun CDN) ;
   - drapeau APP_STORE_FREE_V1 : Premium masqué + fonctions débloquées,
     aucun achat simulé ;
   - mode invité (« Continuer sans compte ») ;
   - traductions FR / NL / EN du mode invité.
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const racine = path.resolve(__dirname, '..');
const lire = (rel) => fs.readFileSync(path.join(racine, rel), 'utf8');

/* Charge config.js + premium.js dans un contexte isolé. */
function chargerPremium() {
  const toasts = [];
  const contexte = {
    console,
    Profil: { utilisateur: { premium: false, premiumExpireLe: null, plan: 'free' } },
    Store: { sauver() {} },
    t: (cle) => cle,
    App: { toast: (m) => toasts.push(m) },
    document: { getElementById: () => ({ style: {}, textContent: '' }) },
  };
  contexte._toasts = toasts;
  vm.createContext(contexte);
  vm.runInContext(lire('js/config.js') + '\nthis.CONFIG = CONFIG;', contexte);
  vm.runInContext(lire('js/premium.js') + '\nthis.Premium = Premium;', contexte);
  return contexte;
}

test('le scanner n\'est plus chargé depuis un CDN', () => {
  const src = lire('js/scanner-fix-vitascan-ios.js');
  assert.equal(/unpkg\.com/.test(src), false);
  assert.equal(/cdnjs\.cloudflare\.com/.test(src), false);
  assert.equal(/jsdelivr/.test(src), false);
  assert.equal(src.includes('js/vendor/html5-qrcode.min.js'), true);
});

test('Supabase est chargé localement (plus de CDN dans backend.js)', () => {
  const src = lire('js/backend.js');
  assert.equal(/cdn\.jsdelivr\.net/.test(src), false);
  assert.equal(src.includes('js/vendor/supabase.min.js'), true);
});

test('les librairies embarquées sont bien présentes dans le dépôt', () => {
  assert.equal(fs.existsSync(path.join(racine, 'js/vendor/html5-qrcode.min.js')), true);
  assert.equal(fs.existsSync(path.join(racine, 'js/vendor/supabase.min.js')), true);
});

test('APP_STORE_FREE_V1 : Premium masqué et fonctions débloquées', () => {
  const c = chargerPremium();
  assert.equal(c.CONFIG.appStore.APP_STORE_FREE_V1, true);
  assert.equal(c.Premium.premiumMasque(), true);
  assert.equal(c.Premium.estPremium(), false);          // aucun vrai abonné
  assert.equal(c.Premium.fonctionsDebloquees(), true);  // tout est débloqué
  assert.equal(c.Premium.peutUtiliser('listes'), true);
});

test('APP_STORE_FREE_V1 : aucun paywall, aucun achat simulé', () => {
  const c = chargerPremium();
  // Le paywall ne s'affiche jamais (retour immédiat).
  c.Premium.afficherPaywall('listes');
  // « acheter » ne déclenche aucun toast d'achat simulé.
  c.Premium.acheter();
  assert.equal(c._toasts.length, 0);
});

test('drapeau désactivé : comportement freemium restauré', () => {
  const c = chargerPremium();
  c.CONFIG.appStore.APP_STORE_FREE_V1 = false;
  assert.equal(c.Premium.premiumMasque(), false);
  assert.equal(c.Premium.fonctionsDebloquees(), false); // ni masqué, ni abonné
  c.Profil.utilisateur.premium = true;
  assert.equal(c.Premium.fonctionsDebloquees(), true);  // vrai abonné
});

test('mode invité : bouton d\'onboarding et pas de compte imposé', () => {
  const app = lire('js/app.js');
  assert.equal(app.includes('id="ob-invite"'), true);
  assert.equal(app.includes('commencerEnInvite'), true);
  assert.equal(app.includes("t('ob.continuerSansCompte')"), true);
  // L'accueil ne force plus l'écran de connexion quand il n'y a pas de session.
  assert.equal(app.includes("else if (!Auth.estConnecte()) this.ecran('connexion')"), false);
});

test('mode invité : aucune donnée personnelle collectée', () => {
  const app = lire('js/app.js');
  // Corps de la méthode commencerEnInvite() : ne lit ni prénom, ni nom, ni email.
  const debut = app.indexOf('commencerEnInvite() {');
  assert.notEqual(debut, -1);
  const bloc = app.slice(debut, app.indexOf('},', debut));
  assert.equal(/prenom|email|\.nom\b/.test(bloc), false);
  assert.equal(bloc.includes('onboardingTermine = true'), true);
});

test('traductions du mode invité présentes en FR / NL / EN', () => {
  const contexte = { Profil: { langue: 'fr' } };
  vm.createContext(contexte);
  vm.runInContext(lire('js/i18n.js') + '\nthis.I18N = I18N;', contexte);
  for (const langue of ['fr', 'nl', 'en']) {
    assert.equal(typeof contexte.I18N[langue].ob.continuerSansCompte, 'string');
    assert.equal(typeof contexte.I18N[langue].ob.inviteInfo, 'string');
    assert.equal(typeof contexte.I18N[langue].ob.inviteBienvenue, 'string');
  }
});
