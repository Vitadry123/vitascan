# Rapport de conformité juridique — VitaScan (v2)

**Date :** 6 juillet 2026
**Périmètre :** application web mobile VitaScan (dossier `app-vitascan/`), état actuel : compte simulé, Premium 15 €/an simulé, données 100 % localStorage, produits OpenFoodFacts (ODbL), cible Belgique, langues FR/NL/EN.
**Éditeur actuel :** entreprise du traiteur Zaouli (pas d'entité dédiée), contact : contact@traiteurzaouli.com.

> ⚠️ **Avertissement.** Ce rapport est une analyse de conformité à visée opérationnelle ; il ne remplace pas l'avis d'un avocat pour la mise en production commerciale (surtout pour les CGV et le paiement réel).

---

> ## 🔄 Mise à jour du 13 juillet 2026 — comptes réels Supabase activés
>
> L'app utilise désormais **Supabase Auth** : inscription e-mail + mot de passe réels (hachage géré par
> Supabase, jamais stocké par l'app), connexion, déconnexion, réinitialisation par e-mail. Conséquences :
>
> - **B4 (compte simulé trompeur) : résolu.** Il n'y a plus de simulation — le compte créé est un vrai
>   compte sécurisé. La note « connexion de démonstration » n'apparaît plus (elle ne réapparaît que si
>   `simulationVisible: true` est réactivé pour des tests).
> - **B3 (minimisation) : partiellement résolu.** Le mot de passe est désormais réellement nécessaire au
>   service de compte, et l'e-mail sert à la connexion et à la récupération. **Risque résiduel :** le compte
>   reste obligatoire pour utiliser l'app (choix produit assumé) alors que les fonctions de base marchent en
>   local — un mode « Continuer sans compte » reste recommandé pour une minimisation complète (art. 5.1.c).
> - **I2 (données santé, art. 9 RGPD) : implémenté.** La synchronisation des préférences/historique n'a lieu
>   qu'avec un consentement explicite : case dédiée, non pré-cochée, à l'onboarding et dans
>   Paramètres → Confidentialité ; révocable à tout moment, la révocation retire les données du serveur
>   (`donnees: null`). Sans consentement, seuls prénom/nom/e-mail/langue/premium sont dans la fiche compte.
> - **Textes mis à jour :** `rgpdInfo`, `param.confidentialiteTexte` et la politique de confidentialité FR
>   (points 2, 4, 5, 6, 9) reflètent le compte réel et la synchronisation sur consentement.
> - **Anciens comptes simulés :** migration douce — l'app détecte l'ancien compte local et propose
>   « Activer mon compte » avec l'e-mail déjà connu ; les données locales sont conservées.
> - **Reste à faire (checklist Phase 3) :** suppression complète du compte de connexion via Edge Function
>   (aujourd'hui « Supprimer toutes mes données » efface la fiche `profils` mais pas l'utilisateur
>   `auth.users` — la politique renvoie vers l'e-mail de contact en attendant) ; contrat de sous-traitance
>   art. 28 avec Supabase (DPA à accepter dans le dashboard) ; registre des traitements ; traduction NL/EN
>   des documents légaux.

---

> ## 🌐 Mise à jour du 13 juillet 2026 (bis) — documents légaux trilingues
>
> - **B1 / B2 (mentions légales + politique de confidentialité) : intégrés et reliés.** Les documents
>   complets vivent maintenant dans `mentions.html` et `confidentialite.html`, **source unique
>   trilingue FR / NL / EN** (bascule via `?lang=` transmis par l'app, script `js/page-legale.js`).
>   L'écran Paramètres les ouvre dans la langue courante (les anciens blocs `<details>` FR-only,
>   qui dupliquaient le texte dans `i18n.js`, ont été supprimés). Les 5 clés légales manquantes en
>   NL/EN sont comblées (`legal.infosLegales`, `legal.mentionsTitre`, `legal.politiqueTitre` traduites ;
>   les longs textes ne sont plus dupliqués dans `i18n.js`).
> - **Traductions NL/EN fournies** pour les deux documents et le bloc légal Premium. ⚠️ **La version
>   NL doit être relue par un juriste/traducteur natif avant lancement public** (exigence pratique
>   pour le public flamand/bruxellois) — les pages le signalent déjà via l'encart « à compléter ».
> - Les champs `[entre crochets]` (BCE, adresse, hébergeur, région Supabase) restent à compléter par
>   l'éditeur dans les deux pages HTML, dans les 3 langues.

**Textes de référence :** RGPD (règl. UE 2016/679) ; directive ePrivacy 2002/58/CE (art. 5.3) transposée par la loi belge du 13 juin 2005 relative aux communications électroniques (art. 129) ; Code de droit économique belge (CDE), Livres VI (pratiques du marché) et XII (économie numérique) ; directive (UE) 2019/770 (contenus et services numériques, transposée aux art. 1701/1 s. de l'ancien Code civil belge) ; règlement (CE) 1924/2006 (allégations nutritionnelles et de santé) ; licence ODbL 1.0 ; directive (UE) 2019/882 (European Accessibility Act, transposée en Belgique, applicable depuis le 28 juin 2025).

---

## 1. Tableau des écarts par priorité

| # | Priorité | Domaine | Écart constaté | Règle |
|---|----------|---------|----------------|-------|
| B1 | 🔴 Bloquant | Mentions légales | Aucune identification de l'éditeur nulle part dans l'app (nom, forme juridique, siège, n° BCE, e-mail) | Art. XII.6 CDE (service de la société de l'information) |
| B2 | 🔴 Bloquant | RGPD | Pas de politique de confidentialité : responsable de traitement, finalités, bases légales, destinataires (OpenFoodFacts reçoit l'adresse IP), durées, liste complète des droits, droit de réclamation à l'APD | Art. 12, 13 et 14 RGPD |
| B3 | 🔴 Bloquant | RGPD (minimisation) | L'onboarding **exige** prénom + nom + e-mail + mot de passe alors que l'app fonctionne entièrement en local ; le README annonce « email facultatif » mais le code (`app.js` l. 199) rend tout obligatoire | Art. 5.1.c et 25 RGPD (minimisation, privacy by design) ; loyauté (art. 5.1.a) |
| B4 | 🔴 Bloquant | Loyauté / consommation | L'écran d'onboarding demande un **mot de passe** sans indiquer que le compte est une simulation (la mention `auth.simulationNote` n'apparaît que sur l'écran « Connexion », pas sur « Personnalise ton VitaScan ») — l'utilisateur croit créer un vrai compte sécurisé | Art. 5.1.a RGPD ; art. VI.97-VI.100 CDE (pratiques trompeuses) |
| B5 | 🔴 Bloquant (avant paiement réel) | Consommation | Prix « 15 €/an » sans mention **TVA comprise**, sans CGV, sans informations précontractuelles (identité, durée, résiliation, fonctionnalités du contenu numérique) | Art. VI.45 CDE ; art. VI.2 CDE |
| B6 | 🔴 Bloquant (avant paiement réel) | Consommation | Aucun mécanisme de droit de rétractation de 14 jours ni de renonciation expresse à ce droit pour le contenu numérique ; le bouton d'achat ne mentionne pas l'obligation de paiement | Art. VI.47, VI.53 13°, VI.46 §2 CDE |
| B7 | 🔴 Bloquant (avant paiement réel) | Consommation | Rien n'indique si l'abonnement est à reconduction tacite ou non, ni comment le résilier | Art. VI.45 §1 6°-8° CDE ; art. VI.91/4 s. CDE (reconduction tacite) |
| I1 | 🟠 Important | ODbL | Attribution OpenFoodFacts minimale (« OpenFoodFacts (ODbL) » en pied des paramètres) : pas de lien vers la licence, pas de mention des contributeurs, pas visible depuis la fiche produit | ODbL 1.0, art. 4.2 et 4.3 (notice d'attribution) |
| I2 | 🟠 Important | RGPD art. 9 | Les préférences `diabeteLeger`, `pertePoids`, `sansGluten`, `sansLactose` sont des **données concernant la santé** (catégorie particulière). Acceptable tant que tout reste sur l'appareil, mais dès qu'un backend existera : consentement explicite requis + mention dans la politique de confidentialité | Art. 9.2.a RGPD |
| I3 | 🟠 Important | Allégations (1924/2006) | Les libellés « Riche en fibres » et « Riche en protéines » sont des allégations nutritionnelles réglementées, affichées avec des seuils différents de l'annexe du règlement (fibres : l'app peut l'afficher dès ±4 g/100 g, le règlement exige 6 g/100 g ; protéines : le règlement exige 20 % de l'énergie, l'app utilise g/100 g) | Règl. 1924/2006, annexe ; risque limité car VitaScan n'est pas une « communication commerciale » de l'exploitant alimentaire, mais confusion possible |
| I4 | 🟠 Important | Allégations / sécurité | Le niveau d'additif « **Sans risque** » (`niveauxAdditifs.sans`) est une affirmation de sécurité absolue qu'aucune autorité (EFSA) ne formule ainsi | Loyauté de l'information ; art. VI.97 CDE |
| I5 | 🟠 Important | EAA / accessibilité | `user-scalable=no, maximum-scale=1.0` dans `index.html` bloque le zoom ; boutons uniquement emoji sans `aria-label` ; l'attribut `lang` du `<html>` reste `fr` en NL/EN ; information du score portée en partie par la seule couleur | Dir. 2019/882 (si e-commerce B2C) ; WCAG 2.1 AA (1.4.4, 4.1.2, 3.1.1, 1.4.1). **Nuance :** micro-entreprise de services (< 10 ETP et ≤ 2 M€ CA) exemptée du volet « services » de l'EAA — voir §7 |
| I6 | 🟠 Important | ePrivacy | localStorage utilisé sans information au moment du dépôt. L'exemption « strictement nécessaire au service demandé » s'applique (pas de bannière requise : pas de traceur, pas de pub, pas d'analytics), mais l'information doit figurer dans la politique de confidentialité | Art. 5.3 dir. ePrivacy ; art. 129 loi belge du 13 juin 2005 |
| R1 | 🟡 Recommandé | Santé | L'avertissement médical n'apparaît pas sur la fiche produit pour tous (seulement si préférence « diabète léger » cochée) ; l'ajouter en pied de fiche produit | Bonne pratique ; art. 7 règl. 1169/2011 par analogie |
| R2 | 🟡 Recommandé | RGPD | Le score « VitaScan recommande » et le classement d'alternatives selon les préférences constituent un profilage léger local ; à décrire dans la politique de confidentialité (transparence) | Art. 13.2.f RGPD (par précaution) |
| R3 | 🟡 Recommandé | ODbL | Le cache hors ligne et un futur backend qui stockerait/redistribuerait des données OFF enrichies constitueraient une **base de données dérivée** → obligation de partage à l'identique (ODbL) si redistribution publique | ODbL 1.0, art. 4.4 |
| R4 | 🟡 Recommandé | Consommation | Distinguer clairement le score VitaScan du Nutri-Score officiel (risque de confusion avec un dispositif public) | Art. VI.97 CDE |
| R5 | 🟡 Recommandé | RGPD | La déconnexion ne supprime pas les données locales : c'est documenté (`auth.deconnecteOk`), c'est bien — mais préciser dans la politique de confidentialité que sur appareil partagé, il faut utiliser « Supprimer toutes mes données » | Art. 13 RGPD, transparence |

---

## 2. Détail des écarts et textes prêts à coller

Convention : les clés à ajouter vont dans `js/i18n.js` (bloc `fr` ; **traduction NL et EN requise pour chaque texte** puisque l'app est trilingue et cible la Belgique — le NL est indispensable juridiquement pour un public flamand/bruxellois, l'EN est un plus). L'affichage se fait dans `js/app.js`.

### B1 — Mentions légales (art. XII.6 CDE) — 🔴 BLOQUANT

**Ce qui manque :** identification complète de l'éditeur, accessible facilement, en permanence et directement.

**Où l'ajouter :**
- Nouvelle section « Mentions légales » dans l'écran **Paramètres** (`js/app.js`, fonction `renduParametres()`, après la section « Santé », avant la ligne version) — soit dépliable, soit un sous-écran dédié.
- Clé i18n : `legal.mentions` dans `js/i18n.js`.

**Texte exact prêt à coller (FR — à traduire en NL, EN recommandé) :**

> **Mentions légales**
> L'application VitaScan est éditée par :
> **[Dénomination sociale exacte]** [forme juridique : SRL / personne physique]
> Siège social : [adresse complète]
> N° d'entreprise (BCE) : [0XXX.XXX.XXX]
> N° de TVA : BE [0XXX.XXX.XXX]
> E-mail : contact@traiteurzaouli.com
> [Téléphone : +32 X XX XX XX XX — recommandé]
> Hébergement : [nom et adresse de l'hébergeur, p. ex. Hostinger International Ltd].
> Autorité de contrôle compétente (protection des données) : Autorité de protection des données, rue de la Presse 35, 1000 Bruxelles — www.autoriteprotectiondonnees.be.

⚠️ **Point d'attention :** l'app est aujourd'hui rattachée au traiteur Zaouli. L'objet social de l'entreprise doit couvrir cette activité (édition d'applications / services numériques) — à vérifier à la BCE, sinon ajouter le code NACE adéquat. L'e-mail `contact@traiteurzaouli.com` est légalement acceptable mais une adresse dédiée (p. ex. `contact@vitascan.app` ou `vitascan@traiteurzaouli.com`) est fortement recommandée pour la crédibilité et la séparation des traitements.

---

### B2 — Politique de confidentialité (art. 12-13 RGPD) — 🔴 BLOQUANT

**Ce qui manque :** le texte `rgpdInfo` existant est bon mais très incomplet : pas de responsable de traitement, pas de bases légales, pas de mention de la transmission de l'adresse IP à OpenFoodFacts, pas de liste des droits ni du droit de réclamation.

**Où l'ajouter :** sous-écran « Politique de confidentialité » accessible depuis la section « Confidentialité & données » des **Paramètres** (`renduParametres()` dans `js/app.js`) **et** lien depuis l'écran d'onboarding « Personnalise ton VitaScan » (étape `profilcrea`, `renduOnboarding()`). Clé i18n : `legal.confidentialite`.

**Texte exact prêt à coller (FR — traduction NL requise, EN requise pour la version anglaise de l'app) :**

> **Politique de confidentialité — VitaScan**
> Dernière mise à jour : [date]
>
> **1. Qui est responsable ?** Le responsable du traitement est [Dénomination sociale], [adresse], n° BCE [XXX], e-mail : contact@traiteurzaouli.com (voir Mentions légales).
>
> **2. Quelles données, où, et pourquoi ?** VitaScan fonctionne **sans serveur VitaScan** : ton prénom, ton nom, ton e-mail, tes préférences alimentaires, ton objectif, ton historique de scans, tes favoris et tes listes sont enregistrés **uniquement dans la mémoire locale de ton appareil** (localStorage de ton navigateur). Nous n'y avons pas accès et ne les recevons pas. Ce stockage local est strictement nécessaire au fonctionnement de l'app que tu as demandé (article 5.3 de la directive ePrivacy) : c'est pourquoi aucune bannière de consentement n'est affichée — nous n'utilisons ni cookies de suivi, ni publicité, ni outils de mesure d'audience.
>
> **3. Ce qui quitte ton appareil.** Lorsque tu scannes ou recherches un produit, l'app interroge la base de données ouverte **Open Food Facts** (association loi 1901, France). Cette requête transmet techniquement ton adresse IP et le code-barres ou le terme recherché aux serveurs d'Open Food Facts. Politique de confidentialité d'Open Food Facts : https://world.openfoodfacts.org/privacy. Aucune autre donnée n'est transmise à qui que ce soit.
>
> **4. Données sensibles.** Certaines préférences (p. ex. « Attention au sucre (diabète léger) », « Perte de poids », intolérances) peuvent révéler des informations sur ta santé. Elles restent exclusivement sur ton appareil et ne nous sont jamais transmises. Elles servent uniquement à signaler des produits et classer les alternatives, localement.
>
> **5. Base légale.** Le stockage local est nécessaire à l'exécution du service que tu utilises (art. 6.1.b RGPD). Les préférences pouvant concerner ta santé ne font l'objet d'aucun traitement par nos soins ; si un compte en ligne est un jour introduit, ton **consentement explicite** sera demandé avant toute synchronisation (art. 9.2.a RGPD).
>
> **6. Durée de conservation.** Les données restent sur ton appareil tant que tu ne les supprimes pas. Tu peux à tout moment les **exporter** (fichier JSON) ou les **supprimer intégralement** via Paramètres → Mes données. La déconnexion ne supprime pas les données locales : sur un appareil partagé, utilise « Supprimer toutes mes données ».
>
> **7. Tes droits.** Tu disposes des droits d'accès, de rectification, d'effacement, de portabilité, de limitation et d'opposition (art. 15 à 21 RGPD). Comme les données sont sur ton appareil, tu les exerces directement via l'app (export / suppression). Pour toute question : contact@traiteurzaouli.com. Tu peux introduire une réclamation auprès de l'**Autorité de protection des données** (APD) : rue de la Presse 35, 1000 Bruxelles — www.autoriteprotectiondonnees.be.
>
> **8. Mineurs.** VitaScan ne s'adresse pas aux enfants de moins de 13 ans sans accord parental.
>
> **9. Évolutions.** Si une future version introduit un compte en ligne, une synchronisation ou un paiement, cette politique sera mise à jour et l'app te demandera les consentements nécessaires **avant** tout envoi de données.

---

### B3 — Minimisation : rendre e-mail/nom/mot de passe facultatifs — 🔴 BLOQUANT

**Règle :** art. 5.1.c RGPD (minimisation) et art. 25 (privacy by design). L'app fonctionne à 100 % en local : exiger prénom + nom + e-mail + mot de passe n'est pas « nécessaire au service ». Le README promet d'ailleurs « email facultatif » et « Continuer sans compte », mais `app.js` (l. 199 : `if (!prenom || !nom || !email || !mdp)`) rend tout obligatoire et il n'y a pas de bouton « Continuer sans compte » à l'étape `profilcrea`.

**Ce qu'il faut faire (modification fonctionnelle, pas seulement un texte) :**
- Dans `renduOnboarding()` (étape `profilcrea`, `js/app.js`) : ne rendre obligatoire **que le prénom** (ou rien), marquer e-mail et mot de passe « (facultatif) », et rétablir un bouton « Continuer sans compte » comme annoncé dans le README.
- Tant que le backend n'existe pas, la solution la plus propre : **ne pas demander de mot de passe du tout** (voir B4).

**Texte d'accompagnement prêt à coller** (clé `ob.minimisation`, à afficher sous les champs de l'onboarding — traduction NL/EN requise) :

> Seul le prénom sert à personnaliser l'app. L'e-mail est facultatif : il ne sera utilisé que pour retrouver ton profil quand la synchronisation en ligne existera. Toutes ces informations restent sur ton appareil. [Politique de confidentialité]

---

### B4 — Transparence sur la simulation du compte — 🔴 BLOQUANT

**Règle :** loyauté (art. 5.1.a RGPD) et interdiction des pratiques trompeuses (art. VI.97 CDE). Demander un mot de passe (`ob-mdp`) en laissant croire à un compte sécurisé, alors que rien n'est créé ni vérifié, est trompeur. La mention `auth.simulationNote` (« Connexion de démonstration… ») n'apparaît que sur l'écran **Connexion**, pas sur l'écran d'**onboarding** qui recueille le mot de passe.

**Où l'ajouter :** `renduOnboarding()`, étape `profilcrea`, sous le champ mot de passe — réutiliser la clé existante `auth.simulationNote` (déjà traduite en NL/EN ✔) :

```
<p class="aide">${t('auth.simulationNote')}</p>
```

**Mieux :** supprimer purement le champ mot de passe tant que le backend n'existe pas. De même, les boutons « Continuer avec Google / Apple » simulés ne doivent pas être présentés comme de vrais boutons OAuth en production : soit les masquer, soit les griser avec la mention « bientôt disponible ». Utiliser les logos/le wording Google & Apple pour un faux login pose en outre un problème de marques et des règles d'usage des plateformes.

---

### B5 — Prix TTC et informations précontractuelles (futur paiement) — 🔴 BLOQUANT avant paiement réel

**Règle :** art. VI.45 CDE (informations précontractuelles à distance) et art. VI.2 CDE : le prix doit être le **prix total TVA et tous frais compris**.

**Où modifier :** `js/i18n.js`, clés `prem.premiumPrix` et `prem.passerPremium` (blocs fr, nl, en) — et `config.js` (`premium.prixTexte`).

**Textes exacts prêts à coller :**
- FR : `premiumPrix: '15 €/an TVA comprise'` — `passerPremium: 'S'abonner à Premium — 15 €/an TVA comprise'`
- NL : `premiumPrix: '15 €/jaar incl. btw'` — `passerPremium: 'Abonneren op Premium — 15 €/jaar incl. btw'`
- EN : `premiumPrix: '€15/year incl. VAT'` — `passerPremium: 'Subscribe to Premium — €15/year incl. VAT'`

⚠️ Vérifier le régime TVA : si l'entreprise est franchisée (petite entreprise, art. 56bis CTVA), écrire « TVA non applicable — régime de la franchise » ; sinon, un service électronique B2C est soumis à 21 % de TVA belge.

**Bloc d'informations précontractuelles** (clé `prem.infosLegales`, à afficher dans `renduPremium()` et dans le paywall `#paywall-overlay` de `index.html`, sous le bouton d'achat — traduction NL/EN requise) :

> **VitaScan Premium — informations légales**
> Vendeur : [Dénomination sociale], [adresse], BCE [XXX] (voir Mentions légales).
> Prix : 15 € par an, TVA comprise. Durée : 12 mois. **[Option A] L'abonnement ne se renouvelle pas automatiquement : sans nouvel achat de ta part, tu repasses simplement en version gratuite. / [Option B] L'abonnement se renouvelle automatiquement chaque année ; tu peux désactiver le renouvellement à tout moment dans Paramètres → Premium, au plus tard la veille de l'échéance.**
> Contenu numérique : accès immédiat aux fonctions Premium (historique illimité, favoris illimités, mode hors ligne, listes, recherche). Compatibilité : navigateur récent avec caméra pour le scan (voir la page d'aide).
> Garantie légale de conformité pour les contenus et services numériques (art. 1701/1 et s. de l'ancien Code civil).
> Réclamations : contact@traiteurzaouli.com. Plateforme européenne de règlement en ligne des litiges : le point de contact belge est le Service de Médiation pour le Consommateur (mediationconsommateur.be).

---

### B6 — Droit de rétractation de 14 jours et renonciation expresse — 🔴 BLOQUANT avant paiement réel

**Règle :** art. VI.47 CDE : 14 jours de rétractation pour tout contrat à distance. **Exception contenu numérique** (art. VI.53, 13° CDE) : le droit de rétractation est perdu si l'exécution a commencé **avec l'accord préalable exprès du consommateur** et sa **reconnaissance qu'il perd ainsi son droit**, et que le professionnel fournit une confirmation sur support durable. Sans cette mécanique, le consommateur garde 14 jours pour se faire rembourser intégralement.

**Deux options licites :**
1. **Simple (recommandé pour une petite structure)** : accorder contractuellement un remboursement dans les 14 jours sans condition (« satisfait ou remboursé ») — pas de case à cocher nécessaire, argument commercial.
2. **Standard** : case à cocher obligatoire avant paiement + confirmation par e-mail.

**Texte exact prêt à coller pour l'option 2** (case à cocher à ajouter dans le paywall `#paywall-overlay` de `index.html` et dans `renduPremium()` de `js/app.js`, non pré-cochée, bloquant le bouton d'achat tant qu'elle n'est pas cochée — clé `prem.renonciation`, traduction NL/EN requise) :

> ☐ Je demande l'accès immédiat à VitaScan Premium et je reconnais qu'en obtenant cet accès avant la fin du délai de rétractation de 14 jours, **je perds mon droit de rétractation** (art. VI.53, 13° du Code de droit économique).

**Bouton d'achat** — l'art. VI.46 §2 CDE impose que le bouton indique sans ambiguïté l'obligation de paiement. Le libellé « S'abonner à Premium — 15 €/an TVA comprise » (B5) satisfait cette exigence ; un libellé du type « Découvrir Premium » ne peut jamais être le bouton final de paiement.

**Confirmation sur support durable** (art. VI.46 §7 CDE) : après paiement réel, envoyer un e-mail reprenant prix, durée, renouvellement, renonciation à la rétractation et mentions légales. À prévoir dans le backend V3 (impossible sans serveur — noter dans la checklist).

---

### B7 — Renouvellement et résiliation — 🔴 BLOQUANT avant paiement réel

**Règle :** art. VI.45 §1, 6°-8° CDE (durée, résiliation) ; pour la **reconduction tacite** des contrats de service à durée déterminée : information claire + droit de résilier après reconduction sans frais avec préavis maximal de 2 mois (art. VI.91/4 s. CDE). Si la vente passe par l'App Store / Play Store, la gestion du renouvellement/résiliation est déléguée aux stores (qui l'imposent), mais l'information dans l'app reste obligatoire.

**Ce qui manque :** l'app ne dit nulle part si les 365 jours (`config.js`, `premium.dureeJours`) se renouvellent. Choisir le modèle (Option A sans renouvellement / Option B avec) et l'écrire — voir le bloc B5. Ajouter dans **Paramètres → Premium** (`renduParametres()`) pour l'abonné :

> Ton abonnement Premium est actif jusqu'au [date]. **[Option A] Il s'arrêtera automatiquement à cette date, sans frais ni démarche. / [Option B] Il se renouvellera automatiquement le [date] pour 12 mois (15 € TVA comprise). Tu peux annuler le renouvellement ici à tout moment : ton accès reste actif jusqu'à l'échéance.]**

(Traduction NL/EN requise.)

---

### I1 — Attribution ODbL complète — 🟠 IMPORTANT

**Règle :** ODbL 1.0, art. 4.2-4.3 : toute utilisation publique de la base ou d'une œuvre produite doit être accompagnée d'une notice indiquant la source **et** la licence, d'une manière raisonnablement visible pour les utilisateurs. La mention actuelle (« VitaScan v2 — données produits : OpenFoodFacts (ODbL) », `renduParametres()` l. 1109) est un bon début mais sans lien vers la licence ni visibilité depuis la fiche produit. Open Food Facts demande en outre la mention des contributeurs.

**Où l'ajouter :**
1. Pied de la **fiche produit** (`renduProduit()` dans `js/app.js`, à côté de `param.transparenceDonnees` l. 536) ;
2. Section dédiée dans **Paramètres** (remplacer la ligne l. 1109).

**Texte exact prêt à coller** (clé `legal.sourceDonnees` — traduction NL/EN requise) :

> Données produits : © les contributeurs d'**Open Food Facts** (openfoodfacts.org), mises à disposition sous licence **Open Database License (ODbL) v1.0** (opendatacommons.org/licenses/odbl/1-0/). Les photos et textes de fiches sont sous licence CC-BY-SA. VitaScan n'est pas affilié à Open Food Facts. Le score VitaScan est un calcul original réalisé à partir de ces données ; il n'engage pas Open Food Facts.

En HTML (avec liens cliquables) :

```html
<p class="aide">Données produits : © les contributeurs d'<a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>,
licence <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL v1.0</a>.
Photos et textes des fiches : licence CC-BY-SA. VitaScan n'est pas affilié à Open Food Facts.</p>
```

---

### I2 — Données de santé (art. 9 RGPD) — 🟠 IMPORTANT

**Analyse :** tant que `diabeteLeger`, `pertePoids`, intolérances, etc. restent en localStorage sans transmission, l'éditeur ne « traite » pas ces données au sens du RGPD (il n'y a pas de responsable côté serveur). Le risque naît **au moment du backend V3** : synchroniser ces préférences = traitement de données concernant la santé → **consentement explicite** (art. 9.2.a), case dédiée, non pré-cochée, distincte des CGU.

**Texte prêt pour la V3** (à garder de côté — traduction NL/EN requise) :

> ☐ J'accepte que mes préférences alimentaires et de santé (p. ex. diabète léger, perte de poids, intolérances) soient synchronisées avec mon compte VitaScan pour les retrouver sur mes appareils. Je peux retirer ce consentement à tout moment dans Paramètres → Confidentialité ; mes préférences resteront alors uniquement sur mon appareil.

**Dès maintenant :** le point 4 de la politique de confidentialité (B2) couvre la situation actuelle.

---

### I3 — Allégations nutritionnelles « riche en… » — 🟠 IMPORTANT

**Analyse :** le règlement 1924/2006 encadre les allégations dans les communications commerciales relatives aux denrées. VitaScan informe le consommateur sur des produits de tiers : le risque d'application directe est faible, **mais** utiliser les libellés réglementés « Riche en fibres » / « Riche en protéines » avec des seuils différents de l'annexe (fibres ≥ 6 g/100 g ; protéines ≥ 20 % de l'énergie) crée un risque de confusion et fragiliserait l'app si elle nouait un jour des partenariats commerciaux (là, le règlement s'appliquerait pleinement).

**Deux corrections possibles :**
1. **Aligner les seuils** dans `config.js` (fibres : n'afficher `richeFibres` qu'à partir de 6 g/100 g ; en l'état, `score.js` l. 129 l'affiche dès le niveau ≤ 1, soit ~4 g/100 g) ; ou
2. **Changer les libellés** dans `js/i18n.js` (`positifs.richeFibres`, `positifs.richeProteines`) pour éviter les termes réglementés :
   - FR : `richeFibres: 'Bonne teneur en fibres'` — `richeProteines: 'Bonne teneur en protéines'`
   - NL : `richeFibres: 'Goed vezelgehalte'` — `richeProteines: 'Goed eiwitgehalte'`
   - EN : `richeFibres: 'Good fibre content'` — `richeProteines: 'Good protein content'`

L'option 2 est la plus simple et suffit. Les préférences (`prefs.plusFibres` « Riche en fibres ») décrivent l'objectif de l'utilisateur, pas un produit : elles peuvent rester telles quelles.

---

### I4 — Additifs « Sans risque » — 🟠 IMPORTANT

**Analyse :** affirmer qu'un additif est « Sans risque » (FR) / « Zonder risico » (NL) / « Risk-free » (EN) est une garantie de sécurité absolue que même l'EFSA ne donne pas. En cas de litige (réaction allergique aux sulfites « risque limité », etc.), ce wording est indéfendable.

**Correction dans `js/i18n.js`, clé `niveauxAdditifs.sans` (3 langues) :**
- FR : `sans: 'Pas de risque identifié'`
- NL : `sans: 'Geen risico vastgesteld'`
- EN : `sans: 'No identified risk'`

**Et ajouter une note sous la section Additifs de la fiche produit** (`renduProduit()`, clé `additifsNote` — traduction NL/EN requise) :

> Évaluation indicative VitaScan, fondée sur les avis publics disponibles (EFSA notamment). Elle ne constitue ni un avis scientifique ni un avis médical.

---

### I5 — Accessibilité (EAA / WCAG) — 🟠 IMPORTANT

**Analyse d'applicabilité :** la directive 2019/882 s'applique depuis le 28 juin 2025 aux services de **commerce électronique** B2C — ce que VitaScan deviendra dès que Premium sera réellement payant. **Exemption :** les micro-entreprises prestataires de services (< 10 personnes et CA ou bilan ≤ 2 M€) sont exemptées des obligations de services (art. 4.5 de la directive, repris dans la transposition belge). L'entreprise du traiteur Zaouli en relève très probablement → pas d'obligation formelle aujourd'hui, mais l'exemption tombe si l'entreprise grandit, et les corrections ci-dessous sont peu coûteuses et attendues par les stores.

**Corrections concrètes (dans `index.html` et `js/app.js`) :**
1. `index.html` l. 5 : supprimer `maximum-scale=1.0, user-scalable=no` → `content="width=device-width, initial-scale=1.0, viewport-fit=cover"` (le blocage du zoom viole WCAG 1.4.4 et pénalise les malvoyants).
2. Changer dynamiquement `document.documentElement.lang` quand la langue change (`renduParametres()` / onboarding) — WCAG 3.1.1.
3. Ajouter des `aria-label` aux boutons purement iconiques : boutons retour « ← » (`aria-label="Retour"`), onglets, bouton favori, torche.
4. Le score ne doit pas reposer sur la seule couleur : c'est déjà largement le cas (libellé « Très bon choix » affiché) ✔ — conserver ce principe.
5. Vérifier les contrastes du thème (`css/style.css`) avec un outil (objectif AA : 4,5:1).

**Texte « déclaration d'accessibilité » (recommandé, clé `legal.accessibilite`, écran Paramètres — traduction NL/EN requise) :**

> VitaScan vise la conformité au niveau AA des WCAG 2.1. Si tu rencontres un obstacle d'accessibilité, écris-nous à contact@traiteurzaouli.com : nous corrigerons ou fournirons l'information sous une forme accessible.

---

### R1 — Avertissement médical sur la fiche produit — 🟡 RECOMMANDÉ

L'avertissement `avertissementMedical` (très bien rédigé, déjà en 3 langues ✔) apparaît dans les Préférences et les Paramètres, et `disclaimerDiabete` sur la fiche produit **seulement** si la préférence diabète est cochée. Ajouter systématiquement en pied de fiche produit (`renduProduit()`, l. 536, à côté de `param.transparenceDonnees`) :

```
<p class="aide">${t('avertissementMedical')}</p>
```

Aucun nouveau texte à traduire (clé existante ✔).

### R2 — Transparence sur le classement — 🟡 RECOMMANDÉ

Ajouter à la politique de confidentialité (B2) ou à l'écran Alternatives une phrase (clé `legal.classement` — traduction NL/EN requise) :

> Le classement des alternatives est calculé localement sur ton appareil, uniquement à partir du score VitaScan et de tes préférences. Aucune marque ne paie pour être mieux classée.

### R3 — ODbL et futur backend — 🟡 RECOMMANDÉ (V3)

Si le backend V3 stocke des fiches OpenFoodFacts (même enrichies du score) et les **redistribue publiquement** (par ex. entre utilisateurs, API), la base constituée est une base dérivée → elle doit être proposée sous ODbL (partage à l'identique), avec attribution. Le simple cache technique par utilisateur (actuel `offline.js`) ne pose pas de problème. À arbitrer avant de construire l'architecture V3 : garder les données OFF côté client, ou assumer la republication ODbL du référentiel serveur.

### R4 — Distinction avec le Nutri-Score — 🟡 RECOMMANDÉ

Ajouter (fiche produit ou écran « À propos », clé `legal.scoreOriginal` — traduction NL/EN requise) :

> Le score VitaScan (0-100) est un indicateur original et indépendant, calculé par VitaScan. Il est distinct du Nutri-Score officiel et ne constitue pas un étiquetage réglementaire.

### R5 — Appareil partagé — 🟡 RECOMMANDÉ

Couvert par le point 6 de la politique de confidentialité (B2). Optionnel : proposer la suppression des données au moment de la déconnexion (case à cocher dans la confirmation).

---

## 3. Ce qui est déjà conforme (à conserver)

| Point | Où | Appréciation |
|---|---|---|
| **Stockage 100 % local, zéro cookie tiers, zéro traceur, zéro analytics** | architecture (`store.js`, `offline.js`) | Excellent choix « privacy by design » ; aucune bannière de consentement requise (exemption ePrivacy « strictement nécessaire ») |
| **Export des données (JSON)** | `Store.exporter()`, bouton Paramètres | Droit à la portabilité (art. 20 RGPD) opérationnel |
| **Suppression totale des données** | `Store.toutSupprimer()`, bouton Paramètres avec confirmation | Droit à l'effacement (art. 17 RGPD) opérationnel, inclut le cache hors ligne ✔ |
| **Information de base sur les données** | `rgpdInfo` + `param.confidentialiteTexte`, en 3 langues | Bon socle honnête — à intégrer dans la politique complète (B2) |
| **Avertissement médical général** | `avertissementMedical` (3 langues), Préférences + Paramètres | Bien rédigé (« ne remplace pas un avis médical ») |
| **Disclaimer spécifique diabète** | `disclaimerDiabete`, toast à l'activation + fiche produit si préférence active | Très bonne pratique, au-delà du minimum |
| **Prudence du wording santé** | « alternatives plus saines de la même catégorie », `transparenceDonnees` (données parfois incomplètes), `dispoVariable` (disponibilité non garantie) | Évite les allégations de santé (art. 10 règl. 1924/2006) et les promesses trompeuses |
| **Mode hors ligne honnête** | `offline.js` + README (« on ne peut pas analyser un produit jamais vu sans internet ») | Conforme à l'interdiction des pratiques trompeuses |
| **Paywall non bloquant, sans dark patterns** | `premium.js` (« jamais bloquant »), pas de Premium pendant l'onboarding, bouton « Pas maintenant » visible | Conforme à l'esprit Omnibus / lignes directrices sur les interfaces truquées |
| **Prix affiché en €/an de manière cohérente partout** | `prem.premiumPrix`, paywall, profil, paramètres | Base saine — il ne manque que la mention TVA (B5) |
| **Message d'indépendance** | `prem.premiumIndependant` (« sans publicité, sans vente de données, sans classement payé ») | Engagement fort et loyal — attention : il devient contractuellement opposable, ne jamais y déroger |
| **Attribution OFF embryonnaire + lien openfoodfacts.org** | pied des Paramètres, écran « non trouvé » | Bon réflexe, à compléter (I1) |
| **Note « connexion de démonstration »** | `auth.simulationNote` (3 langues), écran Connexion | Bonne transparence — à répliquer sur l'onboarding (B4) |
| **Mot de passe non stocké** | `auth.js` (commentaire l. 45) | Bonne hygiène (mais voir B4 : ne pas le demander du tout serait mieux) |
| **Trilinguisme FR/NL/EN complet des textes existants** | `i18n.js` | Adapté au marché belge (exigence pratique pour l'information du consommateur) |

---

## 4. Checklist avant mise en production réelle (backend + paiement)

### Phase 1 — Publiable dès maintenant (app gratuite, compte simulé assumé)
- [ ] **B1** Ajouter les mentions légales complètes (BCE à compléter — même point en attente que pour le site traiteur).
- [ ] **B2** Ajouter la politique de confidentialité complète (FR + NL, EN recommandé).
- [ ] **B3** Rendre e-mail / nom / mot de passe facultatifs (ou supprimer le mot de passe) + bouton « Continuer sans compte ».
- [ ] **B4** Afficher `auth.simulationNote` sur l'onboarding ; masquer ou griser les boutons Google/Apple simulés.
- [ ] **I1** Attribution ODbL complète (fiche produit + paramètres, avec liens).
- [ ] **I3/I4** Corriger « Riche en fibres/protéines » et « Sans risque » dans les 3 langues.
- [ ] **I5** Réactiver le zoom (viewport), `lang` dynamique, `aria-label` sur les boutons iconiques.
- [ ] **R1** Avertissement médical en pied de chaque fiche produit.
- [ ] Faire traduire en NL (obligatoire en pratique) et EN tous les nouveaux textes juridiques.

### Phase 2 — Avant d'activer le vrai paiement (Stripe / stores)
- [ ] Décider de l'entité juridique : activité couverte par la BCE du traiteur ou création d'une entité/activité dédiée ; vérifier le régime TVA (franchise ou 21 %).
- [ ] **B5** Prix « TVA comprise » partout + bloc d'informations précontractuelles + CGV complètes (faire relire par un juriste).
- [ ] **B6** Choisir : remboursement 14 jours inconditionnel (simple) **ou** case de renonciation expresse au droit de rétractation + preuve conservée.
- [ ] **B6** Bouton final de paiement avec obligation de paiement explicite.
- [ ] **B7** Choisir le modèle de renouvellement (recommandé pour démarrer : **sans reconduction tacite** — zéro obligation de préavis/rappel) et l'afficher ; si reconduction tacite : information + résiliation en 1 clic + préavis ≤ 2 mois après reconduction.
- [ ] E-mail de confirmation de commande sur support durable (prix, durée, rétractation, mentions) — nécessite le backend.
- [ ] Facturation conforme (TVA belge, n° de facture) ; si vente via App Store / Play Store, vérifier qui est le marchand officiel (Apple agit en commissionnaire — cela simplifie TVA et rétractation).
- [ ] Mentionner le Service de Médiation pour le Consommateur et la plateforme ODR dans les CGV.
- [ ] Retirer le bouton « Désactiver Premium (test) » de la version de production.

### Phase 3 — Avant d'activer le vrai backend (comptes, synchronisation)
- [ ] Mettre à jour la politique de confidentialité (nouveau responsable/sous-traitants, hébergeur, durées serveur, droits exercés par e-mail).
- [ ] **I2** Consentement explicite distinct pour la synchronisation des préférences santé (art. 9 RGPD).
- [ ] Registre des traitements (art. 30 RGPD) ; DPIA à évaluer (données santé à grande échelle → probablement requise si succès).
- [ ] Contrats de sous-traitance (art. 28) avec l'hébergeur, Stripe, e-mailing ; vérifier les transferts hors UE.
- [ ] Sécurité : hachage des mots de passe (bcrypt/argon2), HTTPS, procédure de notification de violation (72 h à l'APD).
- [ ] Vrai OAuth Google/Apple conforme aux règles de marque des plateformes.
- [ ] **R3** Arbitrer l'architecture des données OFF côté serveur (cache privé vs base dérivée ODbL à republier).
- [ ] Vérifier l'exemption micro-entreprise EAA à chaque changement de taille de l'entreprise.

---

*Rapport établi par analyse du code source (`index.html`, `README.md`, `js/config.js`, `js/store.js`, `js/i18n.js`, `js/auth.js`, `js/premium.js`, `js/offline.js`, `js/score.js`, `js/api.js`, `js/app.js`). Aucun fichier de l'application n'a été modifié.*
