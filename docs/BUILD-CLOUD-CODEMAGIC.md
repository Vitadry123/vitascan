# Compiler VitaScan pour iOS **sans Mac** — Codemagic + TestFlight

Ce guide décrit le chemin complet **depuis Windows** : le build, la signature et l'envoi
vers TestFlight se font sur les Mac de Codemagic. Tu n'as besoin que d'un navigateur et
de ton iPhone.

> Fichier de build : [`codemagic.yaml`](../codemagic.yaml) (à la racine du projet — déjà prêt).
> Coût : compte Apple Developer **99 €/an** (incontournable) + Codemagic offre
> ~500 minutes macOS gratuites/mois (un build VitaScan ≈ 10-15 min).

---

## Étape 1 — Compte Apple Developer (~1 jour de validation)

1. Va sur https://developer.apple.com/programs/enroll/
2. Connecte-toi avec ton identifiant Apple (ou crées-en un).
3. Inscris-toi comme **individu** ou au nom de ta société (si tu as un n° BCE/DUNS —
   l'inscription société est plus longue mais affiche la dénomination sociale sur l'App Store).
4. Paie les 99 €/an et attends l'email de confirmation.

## Étape 2 — Créer l'App ID et l'app dans App Store Connect

1. https://developer.apple.com/account → **Certificates, Identifiers & Profiles → Identifiers → +**
2. Choisis **App IDs → App**, renseigne :
   - Description : `VitaScan`
   - Bundle ID : **explicit** → `be.vitadry.vitascan`
     *(ou un autre — dans ce cas, mets à jour `capacitor.config.json` (`appId`) ET
     `codemagic.yaml` (`BUNDLE_ID` + `ios_signing.bundle_identifier`))*
   - Capabilities : rien à cocher pour VitaScan.
3. https://appstoreconnect.apple.com → **Mes apps → + → Nouvelle app** :
   - Plateforme iOS, nom `VitaScan`, langue principale Français,
     Bundle ID celui créé ci-dessus, SKU libre (ex. `vitascan-001`).

## Étape 3 — Créer la clé API App Store Connect

C'est cette clé qui permet à Codemagic de signer et publier **sans Mac**.

1. App Store Connect → **Utilisateurs et accès → Intégrations → Clés API** (onglet *Équipe*).
2. **Générer une clé API** : nom `codemagic`, accès **App Manager**.
3. Note soigneusement (⚠️ le fichier `.p8` ne se télécharge qu'UNE fois) :
   - **Issuer ID** (en haut de la page)
   - **Key ID** de la clé
   - le fichier **`AuthKey_XXXXXX.p8`** téléchargé
4. Range le `.p8` en lieu sûr. **Ne le mets JAMAIS dans le dépôt git.**

## Étape 4 — Pousser le projet sur GitHub

Le dépôt git local est déjà initialisé (branche `main`, tout est commité).

1. Crée un dépôt **privé** sur https://github.com/new (ex. `vitascan`).
2. Depuis PowerShell dans le dossier du projet :

```powershell
git remote add origin https://github.com/<ton-compte>/vitascan.git
git push -u origin main
```

## Étape 5 — Configurer Codemagic

1. Crée un compte sur https://codemagic.io (connexion via GitHub).
2. **Add application** → choisis le dépôt `vitascan` → type de projet : détecte
   automatiquement `codemagic.yaml`.
3. Ajoute l'intégration Apple : **Teams → Personal Account → Integrations →
   Developer Portal → Manage keys → Add key** :
   - Nom : **`vitascan-asc`** (⚠️ doit être EXACTEMENT ce nom — il est référencé dans
     `codemagic.yaml` sous `integrations.app_store_connect`)
   - Issuer ID, Key ID et fichier `.p8` de l'étape 3.
4. C'est tout : la signature (certificat de distribution + provisioning profile) est
   générée automatiquement par Codemagic via cette clé.

## Étape 6 — Lancer le premier build

- Automatique : chaque `git push` sur `main` déclenche le workflow **iOS — TestFlight**.
- Manuel : bouton **Start new build** dans Codemagic → workflow `ios-testflight`.

Le workflow exécute : `npm install` → `npm run prepare:ios` (vendor + www + cap sync) →
`npm test` (le build échoue si un test échoue) → `pod install` → numéro de build
auto-incrémenté → compilation + signature → **upload TestFlight**.

Premier build : compte 15-25 min (pods à télécharger). Ensuite ~10-15 min.

### En cas d'échec du build

- Lis le log de l'étape rouge dans Codemagic (les logs xcodebuild sont aussi dans
  les artefacts).
- Erreur de signature → vérifie que le Bundle ID de l'étape 2 est identique dans
  `capacitor.config.json`, `codemagic.yaml` (2 endroits) et App Store Connect.
- Erreur « integration not found » → le nom de l'intégration n'est pas `vitascan-asc`.

## Étape 7 — Tester avec TestFlight sur ton iPhone

1. Après l'upload, le build apparaît dans **App Store Connect → TestFlight**
   (traitement Apple : 5-30 min ; réponds à la question sur le chiffrement —
   VitaScan n'utilise que HTTPS standard → « exempt »).
2. Ajoute-toi comme **testeur interne** (Utilisateurs et accès → ton compte).
3. Installe l'app **TestFlight** sur ton iPhone, connecte-toi, installe VitaScan.
4. Vérifie sur l'appareil réel :
   - [ ] scan caméra d'un vrai code-barres (autorisation caméra + lecture)
   - [ ] refus de la caméra → message clair + saisie manuelle disponible
   - [ ] mode invité (« Continuer sans compte »)
   - [ ] aucun élément Premium / prix visible
   - [ ] création de compte, connexion, suppression de compte
   - [ ] mode avion → historique/hors ligne
   - [ ] liens Mentions légales / Confidentialité s'ouvrent et se ferment proprement

## Étape 8 — Soumettre à l'App Review (quand tout est prêt)

Depuis App Store Connect (navigateur, sous Windows) :
métadonnées (voir `docs/METADONNEES-APP-STORE.md`), captures d'écran, App Privacy,
URL de confidentialité et de support, puis **sélectionne le build TestFlight** et
soumets. Rappel : complète d'abord les données légales manquantes
(`docs/PREPARATION-APP-STORE-IOS.md` §10).

---

## Récapitulatif des correspondances à maintenir

| Valeur | Où |
|---|---|
| Bundle ID (`be.vitadry.vitascan` ou définitif) | App Store Connect (App ID) · `capacitor.config.json` → `appId` · `codemagic.yaml` → `BUNDLE_ID` **et** `ios_signing.bundle_identifier` |
| Nom de l'intégration ASC | Codemagic (Developer Portal key) = `codemagic.yaml` → `integrations.app_store_connect` (`vitascan-asc`) |
| Clé API `.p8` + Issuer ID + Key ID | Uniquement dans Codemagic — jamais dans le dépôt |
