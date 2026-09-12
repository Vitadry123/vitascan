# 🌿 VitaScan — Scanne ton produit et trouve une alternative plus saine

VitaScan scanne un produit alimentaire, donne une analyse claire et propose des alternatives
plus saines **de la même catégorie**, sans prix, sans stock et sans promesse de disponibilité.

> « Nous t'aidons à faire le bon choix. »

## 📱 Build iOS (Capacitor) — version App Store 1.0 gratuite

VitaScan est aussi packagée en **app iOS native via Capacitor** (dossier `ios/`).
Voir **[docs/PREPARATION-APP-STORE-IOS.md](docs/PREPARATION-APP-STORE-IOS.md)** (préparation,
commandes Windows/Mac, checklist) et **[docs/METADONNEES-APP-STORE.md](docs/METADONNEES-APP-STORE.md)**.

Spécificités de ce build par rapport au web :
- **Compte facultatif** : bouton « Continuer sans compte » à l'onboarding (règle Apple).
- **Version gratuite v1** : le Premium est masqué et toutes les limites sont levées via
  `CONFIG.appStore.APP_STORE_FREE_V1` (`js/config.js`). Le code Premium reste en place pour
  une future version (achats intégrés Apple / StoreKit, jamais de paiement simulé).
- **Librairies embarquées** (plus aucun CDN) : `js/vendor/html5-qrcode.min.js` (scanner) et
  `js/vendor/supabase.min.js`, générées par `npm run vendor`.

Le comportement **web / PWA reste inchangé** (compte + freemium disponibles si le drapeau
est remis à `false`).

## ▶️ Lancer l'app

**Test sur ordinateur** — dans ce dossier :
```
npx --yes http-server -p 8126 -c-1
```
puis `http://localhost:8126` (F12 → mode mobile).

**Sur smartphone** — mets le dossier en ligne en **HTTPS** (obligatoire pour la caméra
**et** pour le service worker de la PWA).

**Mise en ligne (GitHub Pages)** — `.github/workflows/deploy-pages.yml` : à chaque push sur
`main`, les tests tournent puis `www/` (fichiers web uniquement) est publié sur
**https://vitadry123.github.io/vitascan/**. Prérequis unique : GitHub → Settings → Pages →
Source = **GitHub Actions**. Côté Supabase : ajouter cette URL aux *Redirect URLs* (et comme
*Site URL*) et `supabase secrets set ALLOWED_ORIGIN=https://vitadry123.github.io`.
Le scan caméra fonctionne sur **Android** (API BarcodeDetector, optimisée) **et sur iPhone/Safari**
(repli automatique sur la librairie html5-qrcode, préchargée — voir
[js/scanner-fix-vitascan-ios.js](js/scanner-fix-vitascan-ios.js)). La saisie manuelle du
code-barres et la recherche par nom restent disponibles partout.

## 🧭 Parcours utilisateur

1. **Onboarding** au premier lancement : choix de langue (FR/NL/EN) → bienvenue → 3 cartes
   d'explication → création de compte **obligatoire** (prénom, nom, email, mot de passe —
   choix produit assumé) ou « J'ai déjà un compte ».
   **Premium n'est jamais proposé pendant l'onboarding.**
   ✔ Note conformité (voir docs/rapport-conformite.md, addendum du 13/07/2026) : le compte est
   désormais un **vrai compte Supabase Auth** (B4 résolu, B3 partiellement — le mot de passe est
   réellement nécessaire). Risque résiduel : pas de mode « Continuer sans compte ».
2. **Accueil** : « Bonjour [prénom] 👋 », 4 actions (Scanner / Chercher / Comparer / Historique),
   statut discret (Gratuit / ⭐ Premium / 📴 Hors ligne).
3. **Fiche produit** : score VitaScan /100, points positifs/négatifs, nutriments, additifs,
   allergènes, NOVA, alertes selon les préférences.
4. **Alternatives** de la même catégorie avec raisons concrètes (« −45 % de sucre »,
   « aucun additif »…) + « La disponibilité peut varier selon les magasins. »

## 👤 Compte (Supabase Auth, obligatoire)

Création de compte **obligatoire** (prénom, nom, email, mot de passe) via **Supabase Auth**
([js/auth.js](js/auth.js) + [js/backend.js](js/backend.js)) : vrais comptes, mot de passe haché
côté Supabase (jamais stocké par l'app), « Mot de passe oublié ? » par email. La session reste
ouverte entre les lancements jusqu'à « Se déconnecter » ; la déconnexion ne supprime PAS les
données locales. Les **anciens comptes simulés** sont migrés en douceur : l'app les détecte et
propose « Activer mon compte » avec l'email déjà connu, sans perdre les données locales.
La **synchronisation** (préférences, historique, favoris — données pouvant concerner la santé)
n'a lieu qu'avec un **consentement explicite** (art. 9 RGPD), activable/révocable dans
Paramètres → Confidentialité. Google / Apple : masqués tant que le vrai OAuth n'est pas branché.

## ⚖️ Conformité

Deux audits (06/07/2026) dans [docs/rapport-conformite.md](docs/rapport-conformite.md) et
[docs/rapport-originalite.md](docs/rapport-originalite.md). Intégré dans l'app : mentions
légales et politique de confidentialité (Paramètres — **champs [entre crochets] à compléter
avec les infos BCE de l'éditeur**, traduction NL des documents longs requise avant lancement),
prix TTC, pas de reconduction tacite, attribution ODbL complète (fiche produit + paramètres),
wording santé corrigé (« Bonne teneur en… », « Pas de risque identifié »), avertissement
médical sur chaque fiche, zoom réactivé (WCAG). Avant paiement réel : voir la checklist du
rapport (CGV, rétractation, e-mail de confirmation → backend).

## ⭐ Premium — 15 €/an (paiement à venir)

| Gratuit | Premium |
|---|---|
| Scan + score + fiche complète | Tout le gratuit |
| 3 alternatives | 5 alternatives |
| Historique : 20 derniers produits | Historique illimité |
| 10 favoris | Favoris illimités |
| Comparateur | + Recherche dans l'historique |
| Historique récent hors ligne | Fiches complètes hors ligne + listes personnalisées |

Déclencheurs doux : petite carte après 3 scans, message à la limite d'historique/favoris,
paywall élégant jamais bloquant. Le navigateur ne peut pas attribuer Premium : le statut est
lu depuis Supabase et devra être activé par un futur webhook Stripe / stores côté serveur.

## 📴 Mode hors ligne (Premium, réaliste)

On ne peut pas analyser un produit jamais vu sans internet — VitaScan ne le promet pas.
En Premium, chaque produit scanné est sauvegardé localement (fiche + alternatives déjà trouvées)
et reste consultable hors connexion ([js/offline.js](js/offline.js)). Badge « 📴 Disponible hors
ligne », écran dédié, téléchargement de l'historique et vidage du cache dans les paramètres.

## 🧮 Score VitaScan (0-100)

55 pts nutriments + 20 pts additifs + 15 pts NOVA + 10 pts simplicité, malus huile de palme.
Bandes : 80+ Très bon · 60 Bon · 40 Moyen · 20 À limiter · 0 Mauvais. Réglages : [js/config.js](js/config.js).

## 🗂️ Fichiers

| Fichier | Rôle |
|---|---|
| `js/config.js` | ⭐ score, seuils, additifs, Premium, objectifs onboarding |
| `js/i18n.js` | tous les textes FR / NL / EN |
| `js/store.js` | profil local, historique, favoris, listes, limites gratuit |
| `js/auth.js` | compte simulé, session persistante |
| `js/premium.js` | abonnement 15 €/an simulé, paywall doux |
| `js/offline.js` | cache hors ligne des produits scannés |
| `js/score.js` | score, explications, moteur d'alternatives, comparateur |
| `js/api.js` | accès OpenFoodFacts (+ base produits VitaScan si Supabase actif) |
| `js/app.js` | écrans, onboarding, navigation |
| `js/backend.js` | client Supabase : comptes, profils, base produits |
| `js/modal.js` | modales réutilisables (info / confirm / prompt) |
| `js/scanner-fix-vitascan-ios.js` | scanner caméra : Android (BarcodeDetector) + iPhone (html5-qrcode) |
| `js/product-search-vitascan.js` | recherche des produits introuvables + soumissions |
| `js/page-legale.js` | bascule de langue des pages `mentions.html` / `confidentialite.html` |
| `mentions.html` · `confidentialite.html` | documents légaux, source unique trilingue FR/NL/EN |
| `manifest.webmanifest` | manifeste PWA (nom, icônes, couleurs, mode standalone) |
| `sw.js` | service worker : cache du shell (démarrage instantané, interface hors ligne) |
| `img/maskable.svg` · `img/icon-192.png` | icônes PWA (adaptative Android + apple-touch iOS) |

## 📲 PWA (application installable)

VitaScan est une **PWA** : en HTTPS, elle s'installe sur l'écran d'accueil et s'ouvre en
plein écran comme une app native (`manifest.webmanifest` + `sw.js`).
- **Android / Chrome** : propose « Installer l'application » automatiquement.
- **iPhone / Safari** : Partager → « Sur l'écran d'accueil » (iOS ne propose pas d'invite auto).
- **Stratégie « réseau d'abord »** : en ligne, l'app charge toujours la dernière version du code
  (le service worker rafraîchit le cache au passage) ; hors ligne, elle bascule sur la copie en
  cache et s'ouvre quand même. Une mise à jour du code est donc prise en compte **automatiquement**
  au prochain chargement — pas besoin de changer `CACHE_VERSION` à chaque déploiement.
- **Hors ligne** : l'analyse d'un produit jamais scanné nécessite toujours internet (OpenFoodFacts) ;
  les produits déjà consultés en Premium restent disponibles via `js/offline.js`.
- `CACHE_VERSION` (dans `sw.js`) ne sert plus qu'à purger entièrement l'ancien cache si besoin.
- Les icônes `any` sont vectorielles (`img/logo.svg`) ; l'icône `maskable` (`img/maskable.svg`)
  respecte la zone de sécurité Android ; `img/icon-192.png` sert de repli raster et d'apple-touch-icon.

## 🔒 Transparence & santé

- Données utilisateur sur l'appareil uniquement (export JSON / suppression totale — RGPD).
- « VitaScan donne des informations nutritionnelles générales et ne remplace pas un avis médical. »
- « VitaScan Premium nous aide à rester indépendants, sans publicité, sans vente de données et
  sans classement payé par les marques. »
- Source des données : OpenFoodFacts (ODbL), citée dans l'app.


## 🗄️ Supabase

L'URL et la clé anon/publique sont dans `js/config.js` (la clé anon est faite pour le navigateur).
`simulationVisible: false` : les comptes sont de **vrais comptes Supabase Auth** ; la fiche client
vit dans `public.profils` (créée par `docs/supabase-setup.sql`, RLS : chacun ne voit que sa ligne).
Remettre `simulationVisible: true` réactive l'ancien mode démo (comptes locaux journalisés dans
`public.comptes_simulation`) — tests uniquement.

À vérifier dans le dashboard Supabase → **Authentication** :
- **URL Configuration** : ajouter l'URL publique du site (et `http://localhost:8126` pour les
  tests) aux *Redirect URLs*, sinon le lien « Mot de passe oublié » ne reviendra pas vers l'app.
- **Sign In / Up → Confirm email** : au choix — activé (l'utilisateur doit cliquer le lien reçu
  avant de se connecter) ou désactivé (connexion immédiate). **L'app gère les deux cas.**
- **Emails** : personnaliser les gabarits (confirmation, réinitialisation) en FR/NL si souhaité.

Ne mets jamais de clé `service_role` dans `js/config.js`.

### Déploiement de sécurité obligatoire

Avant une mise en ligne, exécute la version à jour de `docs/supabase-setup.sql`, puis déploie les fonctions serveur :

```powershell
supabase functions deploy cache-openfoodfacts-product
supabase functions deploy delete-account
supabase secrets set ALLOWED_ORIGIN=https://votre-domaine.example
supabase secrets set OFF_USER_AGENT="VitaScan/2.1 (votre-email-de-contact@example.com)"
```

- `cache-openfoodfacts-product` retélécharge la fiche depuis Open Food Facts : le navigateur ne peut plus publier lui-même un produit « validé ».
- `delete-account` supprime photos, contributions, recherches, profil et utilisateur Auth.
- Sans `delete-account`, l'app efface les données locales mais avertit honnêtement que le compte distant n'a pas été supprimé.

Tests critiques locaux :

```powershell
node --test tests/critical-regressions.test.js
```
