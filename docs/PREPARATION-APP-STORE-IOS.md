# Préparation VitaScan pour l'App Store iOS

> Statut : **structure Capacitor iOS prête, testée côté web sous Windows.**
> ⚠️ Aucune app n'a été compilée, signée ni testée sur iPhone/TestFlight : ces
> étapes se font sur un Mac avec Xcode (voir §4) et avec un compte Apple Developer.
> Ne considère PAS l'app comme « prête à publier » tant qu'un build signé n'a pas
> été validé sur iPhone puis dans TestFlight.

Date de préparation : 2026-07-13 · Préparé sous Windows (pas de compilation Xcode).

---

## 1. État actuel de préparation

| Élément | État |
|---|---|
| PWA web (scan, score, comparateur, historique, favoris, hors ligne) | ✅ fonctionne toujours |
| Projet npm + Capacitor 7 configuré | ✅ |
| Plateforme iOS ajoutée (`ios/`) | ✅ (scaffold Xcode créé sous Windows) |
| `pod install` (dépendances natives) | ⏳ **à faire sur Mac** (CocoaPods absent sous Windows) |
| Scanner html5-qrcode **embarqué** (plus de CDN) | ✅ |
| Supabase **embarqué** (plus de CDN) | ✅ |
| Mode invité « Continuer sans compte » | ✅ |
| Suppression de compte reliée au backend | ✅ (Edge Function `delete-account`) |
| Version gratuite v1 : Premium masqué, aucune limite, aucun achat | ✅ (`APP_STORE_FREE_V1`) |
| Permission caméra iOS (`NSCameraUsageDescription`, FR) | ✅ |
| Orientation portrait, ATS restrictif (pas d'`NSAllowsArbitraryLoads`) | ✅ |
| Icônes iOS + écran de lancement générés depuis le logo | ✅ (regénérables) |
| Tests automatiques | ✅ 22/22 |
| Compilation / signature / TestFlight | ❌ **à faire sur Mac** |
| Données légales (BCE, adresse, hébergeur, région Supabase) | ❌ **à fournir par le propriétaire** (§10) |

---

## 2. Changements effectués (résumé technique)

- **`package.json` / `capacitor.config.json`** : projet npm + config Capacitor
  (appId provisoire `be.vitadry.vitascan`, `webDir: www`, plugins Keyboard/StatusBar).
- **`scripts/copy-web.mjs`** : copie les fichiers web dans `www/` (ce que Capacitor
  embarque). La PWA continue de tourner depuis la racine ; `www/` n'est qu'une copie.
- **`scripts/copy-vendor.mjs`** : copie html5-qrcode et supabase-js dans `js/vendor/`
  (librairies **embarquées**, plus aucun CDN).
- **`scripts/gen-icons.mjs`** : génère `resources/icon.png` (1024², **opaque**) et
  `resources/splash.png` depuis `img/logo.svg` (aucune déformation).
- **`js/scanner-fix-vitascan-ios.js`** : charge la lib depuis `js/vendor/…` (plus d'unpkg/cdnjs).
- **`js/backend.js`** : charge Supabase depuis `js/vendor/…` (plus de jsDelivr).
- **`js/config.js`** : ajout du drapeau `CONFIG.appStore.APP_STORE_FREE_V1`.
- **`js/premium.js`** : `premiumMasque()` / `fonctionsDebloquees()` ; paywall et « acheter »
  neutralisés quand le drapeau est actif.
- **`js/app.js` + `js/store.js`** : Premium masqué partout (accueil, produit, alternatives,
  historique, listes, profil, paramètres) ; limites gratuites levées ; **mode invité**
  (bouton « Continuer sans compte », plus de compte imposé).
- **`js/native.js`** (nouveau) : pont Capacitor (liens légaux/externes ouverts en Safari
  in-app, bouton retour). Sans effet sur le web.
- **`js/i18n.js`** : textes du mode invité en FR/NL/EN.
- **`ios/App/App/Info.plist`** : `NSCameraUsageDescription` (FR), portrait uniquement, région `fr`.
- **`tests/app-store-ios.test.js`** (nouveau) : 9 tests ciblés.

---

## 3. Installer & préparer — **sous Windows** (déjà fait, reproductible)

```powershell
# 1. Dépendances
npm install

# 2. Librairies embarquées (html5-qrcode, supabase) -> js/vendor/
npm run vendor

# 3. Icônes & splash depuis le logo -> resources/  puis  ios/.../Assets.xcassets
npm run icons
npm run assets

# 4. Copier les fichiers web dans www/ et synchroniser Capacitor
npm run build:web
npx cap sync ios      # sous Windows : met à jour la config, saute pod install

# 5. Tests
npm test              # 22/22 attendus
```

Raccourci : `npm run prepare:ios` = vendor + build:web + `cap sync ios`.

> ⚠️ Sous Windows, `cap sync` affiche « Skipping pod install because CocoaPods is not
> installed » : **c'est normal**. Les dépendances natives s'installent sur Mac (§4).

---

## 4. Finaliser — sur Mac avec Xcode **ou sans Mac via Codemagic**

> 🌩️ **Pas de Mac ?** Le chemin retenu pour VitaScan est **Codemagic + TestFlight** :
> compilation, signature et upload se font sur les Mac de Codemagic, pilotés depuis
> Windows. Guide complet : **[docs/BUILD-CLOUD-CODEMAGIC.md](BUILD-CLOUD-CODEMAGIC.md)**
> (fichier de build : `codemagic.yaml` à la racine). Les étapes ci-dessous restent
> valables si un Mac devient disponible un jour.

Prérequis : macOS récent, **Xcode 16+** (Apple exige un build SDK iOS 18 depuis 2025),
Node LTS, CocoaPods (`sudo gem install cocoapods` ou `brew install cocoapods`).

```bash
# Récupérer le projet, puis :
npm install
npm run prepare:ios        # vendor + build:web + cap sync (lance pod install ici)
npx cap open ios           # ouvre ios/App/App.xcworkspace dans Xcode
```

Dans Xcode :

1. **Cible App → Signing & Capabilities** : coche *Automatically manage signing*,
   choisis ton **Team** (compte Apple Developer).
2. **Bundle Identifier** : remplace `be.vitadry.vitascan` par l'identifiant définitif
   (doit correspondre à l'App ID créé dans App Store Connect). Voir §5.
3. **General → Deployment Info** : vérifie *iPhone*, orientation *Portrait* uniquement.
4. **Tester sur iPhone** : branche l'appareil, sélectionne-le, ▶︎ *Run*. Autorise la
   caméra quand l'app la demande, teste le scan d'un vrai code-barres.
5. **Archive** : menu *Product → Archive* (device réel ou *Any iOS Device*).
6. **Envoyer** : dans l'Organizer, *Distribute App → App Store Connect → Upload*.
7. **TestFlight** : dans App Store Connect, ajoute-toi comme testeur, installe via
   l'app TestFlight, revérifie scan / recherche / mode invité / suppression de compte.

---

## 5. Remplacer le Bundle ID

Valeur provisoire : **`be.vitadry.vitascan`** (documentée, à confirmer).

- Dans **`capacitor.config.json`** : champ `appId`.
- Puis `npx cap sync ios`, ou dans Xcode : *Signing & Capabilities → Bundle Identifier*.
- Doit être **identique** à l'App ID enregistré dans
  *App Store Connect → Identifiers* et à celui de la fiche app.

---

## 6. Scanner & permissions

- La caméra utilise `getUserMedia` + html5-qrcode **embarqué** (WKWebView iOS 14.3+ le
  supporte). La **saisie manuelle** du code-barres et la **recherche par nom** restent
  disponibles partout (repli si la caméra est refusée/indisponible).
- Permission déclarée : **`NSCameraUsageDescription`** (texte FR clair, sans micro).
- Si, sur device réel, `getUserMedia` s'avérait peu fiable, remplacer par un plugin natif
  (`@capacitor-community/barcode-scanner` ou `@capacitor-mlkit/barcode-scanning`) — non
  installé ici pour ne pas changer l'UX ; documenté comme repli possible.

---

## 7. Réseau & confidentialité (ATS)

- Toutes les requêtes sont en **HTTPS** : Open Food Facts (`world.openfoodfacts.org`),
  Supabase (`*.supabase.co`). **Aucun** `NSAllowsArbitraryLoads` n'a été ajouté.
- Aucune clé `service_role` côté client (seule la clé **anon/publishable** est présente,
  faite pour le navigateur — protection réelle via les règles **RLS** de la base ;
  voir `docs/supabase-setup.sql`).

---

## 8. Suppression de compte (Apple 5.1.1 v)

- Accessible dans l'app : **Profil → 🔧 Paramètres → Mes données →
  « 🗑️ Supprimer toutes mes données »**.
- Pour un utilisateur connecté, elle appelle l'Edge Function **`delete-account`** qui
  supprime : photos de contribution, soumissions, jobs de recherche, profil, **et
  l'utilisateur Supabase Auth** ; puis efface les données locales (historique, favoris,
  cache hors ligne, brouillons).
- **Honnêteté** : si la fonction n'est pas déployée / échoue, l'app efface le local mais
  **affiche clairement** que le compte distant n'a pas été supprimé (jamais de faux succès).

**Déploiement & test (à autoriser explicitement — non déployé par cet agent) :**

```powershell
# Déployer les fonctions serveur (nécessite la CLI supabase connectée au projet)
supabase functions deploy delete-account
supabase functions deploy cache-openfoodfacts-product
supabase secrets set ALLOWED_ORIGIN=https://<ton-domaine>
supabase secrets set OFF_USER_AGENT="VitaScan/2.1 (contact@traiteurzaouli.com)"
```

Test : se connecter dans l'app avec un compte jetable → Paramètres → Supprimer → vérifier
dans *Supabase → Authentication* que l'utilisateur a disparu et qu'aucune ligne `profils`
ne subsiste. `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` sont
fournis automatiquement à l'Edge Function par Supabase (ne jamais les mettre côté client).

---

## 9. Version gratuite v1 (Premium masqué)

Drapeau : **`CONFIG.appStore.APP_STORE_FREE_V1 = true`** (`js/config.js`).

Quand il est actif : aucun bouton/écran/prix Premium, aucun paywall, aucune carte
« Découvre Premium », **aucune limite** artificielle (historique, favoris, listes, hors
ligne, recherche débloqués), **aucun achat** simulé. Le code Premium reste en place :
repasser le drapeau à `false` réactive l'expérience freemium. Un futur abonnement devra
passer par les **achats intégrés Apple (StoreKit / IAP)** — **jamais** Stripe dans l'app iOS.

---

## 10. Éléments juridiques encore MANQUANTS (à fournir par le propriétaire)

Ces champs `[entre crochets]` sont présents dans `mentions.html` et `confidentialite.html`
(FR/NL/EN) et dans `js/i18n.js` (`legal.infosLegales`). **À compléter avant soumission :**

- [ ] **Dénomination sociale exacte** (`[Dénomination sociale]`)
- [ ] **Forme juridique** (SRL / personne physique) (`[forme juridique …]`)
- [ ] **Adresse complète** du responsable de traitement (`[adresse complète]`)
- [ ] **Numéro d'entreprise BCE** (`[0XXX.XXX.XXX]`) et **TVA** si applicable
- [ ] **Hébergeur** : nom + adresse (`[Nom et adresse de l'hébergeur…]`)
- [ ] **Région Supabase** du projet (`[région du projet, p. ex. UE — Francfort]`)
- [ ] Vérifier/compléter la **traduction NL** des documents longs (public flamand)

> ⚠️ Ne pas inventer ces valeurs. Elles engagent juridiquement l'éditeur.

---

## 11. Fiche App Store — informations pour App Review

- **Nom / sous-titre / description / mots-clés / etc.** : voir `docs/METADONNEES-APP-STORE.md`.
- **Catégorie proposée** : *Alimentation et boissons* (primaire) ·
  *Forme et santé* (secondaire).
- **Classement d'âge** : 4+ (aucun contenu sensible).
- **Compte requis ?** : **Non** — le mode invité donne accès à toutes les fonctions
  principales. Indiquer à Apple que « Sign in » est **facultatif**.
- **Notes pour la review (App Review Information → Notes)** — proposition :
  > VitaScan fonctionne **sans compte** : à l'onboarding, appuyez sur « Continuer sans
  > compte » pour scanner, rechercher, analyser et comparer des produits. La caméra sert
  > uniquement à lire le code-barres ; la saisie manuelle est disponible. Cette version 1.0
  > est entièrement gratuite (aucun achat intégré). Les données produits proviennent d'Open
  > Food Facts (ODbL). VitaScan fournit une information nutritionnelle générale et ne
  > constitue pas un dispositif médical.
- **Compte de démonstration** (facultatif, car mode invité) : si Apple en demande un,
  créer un compte jetable et le renseigner **dans App Store Connect uniquement** (jamais
  dans le dépôt). Modèle :
  - Email : `demo-apple@<ton-domaine>`
  - Mot de passe : *(à créer et saisir dans App Store Connect — ne pas committer)*

### Déclaration « App Privacy » (Nutrition Labels)

Basé sur le fonctionnement réel :

- **Mode invité** : *aucune* donnée personnelle collectée (tout reste sur l'appareil).
- **Avec compte (facultatif)** :
  - *Adresse e-mail* — liée à l'utilisateur — finalité : authentification du compte.
  - *Prénom/Nom* (fournis à l'inscription) — liés — finalité : fonctionnalité de l'app.
  - *Contenu utilisateur* (préférences, historique, favoris) — **uniquement** si l'utilisateur
    active la **synchronisation** (consentement explicite) — liés — finalité : fonctionnalité.
- **Aucun tracking publicitaire**, aucune revente, aucun SDK analytics tiers.
- Données produits : Open Food Facts (source externe, pas des données utilisateur).
- Requêtes réseau : Open Food Facts + Supabase (compte/sync), toutes en HTTPS.

> À reporter dans *App Store Connect → App Privacy*. En l'absence de compte, cocher que
> l'app **peut** fonctionner sans collecte.

---

## 12. Icônes & captures d'écran

- **Icône App Store 1024×1024** (sans transparence) : générée dans
  `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` (vérifiée : 3 canaux,
  pas d'alpha). Source : `resources/icon.png`. Regénérer : `npm run icons && npm run assets`.
- **Écran de lancement** : `Splash.imageset` (clair + sombre) généré depuis le logo.
- Si le propriétaire souhaite une identité plus travaillée, remplacer `resources/icon.png`
  et `resources/splash.png` (mêmes dimensions) puis relancer `npm run assets`.

**Captures d'écran à préparer** (dans App Store Connect, obligatoires) :

- [ ] iPhone 6,7" (ex. 15/16 Pro Max) — 1290×2796 — **obligatoire**
- [ ] iPhone 6,5" (ex. 11 Pro Max) — 1242×2688 — recommandé
- [ ] (Optionnel) iPad 12,9" si tu proposes l'app sur iPad
- Écrans conseillés : accueil, fiche produit avec score, alternatives, comparateur.

---

## 13. Ce qui reste à faire — récapitulatif

**✅ Terminé (vérifié sous Windows)**
- Structure Capacitor iOS, scanner/Supabase embarqués, mode invité, Premium masqué,
  permission caméra, portrait, ATS, icônes/splash, tests 22/22, PWA web OK.

**🖥️ À faire sur Mac (Xcode)**
- `pod install` (via `cap sync`), signer avec ton Team, tester sur iPhone, Archive,
  upload App Store Connect, tester TestFlight.

**📄 À fournir par le propriétaire (juridique)**
- Dénomination sociale, forme juridique, adresse, BCE/TVA, hébergeur, région Supabase,
  relecture NL (voir §10). Compléter aussi les métadonnées (`METADONNEES-APP-STORE.md`).

**🍏 Nécessite ton compte Apple Developer**
- App ID + Bundle ID définitif, fiche dans App Store Connect, certificats/profils de
  signature, déclaration App Privacy, captures d'écran, soumission à la review.

**🔐 Nécessite ton autorisation (backend)**
- Déployer les Edge Functions Supabase (`delete-account`, `cache-openfoodfacts-product`)
  et les secrets (§8). Non déployé par l'agent.

---

## 14. Checklist finale

- [ ] Bundle ID définitif choisi et reporté (`capacitor.config.json` + Xcode)
- [ ] App ID créé dans App Store Connect
- [ ] `npm install && npm run prepare:ios` OK sur Mac (pod install réussi)
- [ ] Signing Team sélectionné dans Xcode
- [ ] Testé sur iPhone réel : scan caméra + saisie manuelle + recherche
- [ ] Mode invité vérifié (aucun compte requis)
- [ ] Aucun élément Premium / prix / achat visible
- [ ] Suppression de compte testée de bout en bout (utilisateur Supabase supprimé)
- [ ] Edge Functions Supabase déployées + secrets configurés
- [ ] Données légales complétées (mentions + confidentialité, FR/NL/EN)
- [ ] `NSCameraUsageDescription` relu
- [ ] Icône 1024 sans transparence + captures d'écran fournies
- [ ] App Privacy déclarée dans App Store Connect
- [ ] Métadonnées FR/NL/EN saisies
- [ ] Archive uploadée, testée dans TestFlight
- [ ] Soumission à App Review
