# Rapport d'originalité — VitaScan

**Date :** 6 juillet 2026
**Périmètre :** `app-vitascan/` (index.html, css/style.css, img/logo.svg, js/config.js, js/i18n.js, js/score.js, js/api.js, js/app.js, README.md)
**Applications de référence :** Yuka, Open Food Facts (app officielle), Foodvisor, MyFitnessPal, ScanUp, Siga, Innit / Nutri-Score.

---

## 1. Verdict global : RISQUE FAIBLE (avec 2 points moyens à corriger)

VitaScan est une création largement originale : formule de score propre, 5 bandes au lieu de 4,
seuils différents, libellés différents, logo sans aucun rapport avec la carotte Yuka, palette
crème/vert profond opposée au blanc/orange de Yuka, textes rédigés et non copiés, attribution
OpenFoodFacts présente. **Aucun élément ne constitue une copie servile.**

Deux points sortent du « risque faible » et doivent être traités :

1. **Libellés de risque des additifs** (`i18n.js` → `niveauxAdditifs`) : « Sans risque /
   Risque limité / Risque modéré / Risque élevé » — c'est mot pour mot la terminologie
   affichée par Yuka pour ses 4 niveaux d'additifs. Pris isolément c'est un vocabulaire
   descriptif faiblement protégeable, mais combiné aux 4 pastilles de couleur
   vert / vert clair / orange / rouge, c'est l'élément le plus « Yuka » de l'app.
   → **Risque MOYEN, à reformuler (correction facile, voir §4).**
2. **Le nom « VitaScan »** : aucune collision avec Yuka, mais des antériorités existent
   dans le domaine médical/scan (notamment « VitaScan » de Vitacon, échographes vésicaux
   portables commercialisés en Europe, et d'autres usages « VitaScan » en bien-être/analyse
   corporelle). Classes différentes (dispositif médical vs app logicielle), mais une app
   qui « scanne » avec un disclaimer santé peut être jugée proche.
   → **Risque MOYEN, recherche d'antériorité obligatoire avant lancement (voir §5).**

---

## 2. Tableau comparatif élément par élément

| Élément | VitaScan (constaté dans le code) | Yuka | Standard du secteur | Risque |
|---|---|---|---|---|
| **Nom** | « VitaScan » | « Yuka » | noms en -scan très courants (ScanUp, CodeCheck…) | Faible vs Yuka ; **Moyen** vs marques médicales « VitaScan » existantes |
| **Logo** | 2 feuilles + code-barres dans un cercle, verts #2e6b45/#9ab87a (`img/logo.svg`) | carotte orange stylisée sur blanc | feuille + code-barres = trope générique du secteur (proche esprit du logo Open Food Facts, sans copie) | Faible |
| **Palette** | fond crème #faf8f4, vert profond #0e5d4e, menthe (`style.css`) | fond blanc, orange/vert | blanc + vert dominant chez la plupart | Faible — identité distincte |
| **Échelle de score** | /100 | /100 | /100 (Yuka, ScanUp) ou lettres A-E (Nutri-Score) ou 0-100 Siga inversé | Faible — une échelle n'est pas protégeable |
| **Bandes** | **5 bandes** : 80+ / 60 / 40 / 20 / 0 | **4 bandes** : 75 / 50 / 25 | variable | Faible — nombre, seuils différents |
| **Libellés des bandes** | « Très bon choix / Bon choix / Choix moyen / À limiter / Mauvais choix » | « Excellent / Bon / Médiocre / Mauvais » | descriptif | Faible — formulations distinctes |
| **Couleurs des bandes** | #0e8a5f / #7cb342 / #f6a323 / #ef6c35 / #d94141 (5 couleurs) | vert foncé / vert clair / orange / rouge (4) | vert→rouge = code universel (Nutri-Score, feux tricolores) | Faible |
| **Formule** | 55 nutriments + 20 additifs + **15 NOVA + 10 simplicité** + malus palme, **pas de bonus bio** (`config.js`) | 60 % Nutri-Score + 30 % additifs + 10 % bio | Siga = NOVA seul ; ScanUp ≈ Nutri-Score+NOVA | Faible — structure réellement différente (NOVA + simplicité originaux, interpolation par seuils propre dans `score.js`) ; une méthode de calcul n'est de toute façon pas protégée par le droit d'auteur |
| **Libellés additifs** | « Sans risque / Risque limité / Risque modéré / Risque élevé » (`i18n.js`) | **identique** (ses 4 niveaux publics) | EFSA parle de DJA/évaluation, pas de « risque limité » | **MOYEN — à reformuler** |
| **Base d'additifs** | ~150 additifs, 4 niveaux, cohérente avec les avis publics EFSA/ANSES/CIRC (E171 élevé, nitrites élevés, aspartame élevé, E330 sans…) (`config.js`) | base propriétaire non publiée | classements publics (EFSA, UFC, ANSES) | Faible — impossible d'y voir une copie de la base Yuka (non publiée) ; les convergences reflètent la littérature publique. Documenter les sources (voir §4) |
| **Pastille ronde de score** | cercle coloré avec le chiffre /100 (`--score-pastille`, `style.css`) | petite pastille pleine + texte « 72/100 » à côté | pastilles/badges colorés = standard UI (Nutri-Score, CodeCheck, stores) | Faible — élément fonctionnel standard, exécution différente (chiffre DANS la pastille) |
| **Historique avec pastilles** | liste produits + pastille score | idem | présent dans toutes les apps de scan | Faible — fonctionnalité non protégeable |
| **Alternatives « plus saines »** | même catégorie, avec raisons chiffrées (« −45 % de sucre ») | « recommandations » similaires | Open Food Facts, ScanUp le font aussi | Faible — les raisons chiffrées sont même un différenciateur |
| **Textes UI (i18n.js)** | tutoiement, formulations propres, aucune phrase Yuka identifiée (hors libellés additifs ci-dessus) | — | — | Faible |
| **Discours d'indépendance** | « sans publicité, sans vente de données, sans classement payé par les marques » | « projet 100 % indépendant » (argument central de Yuka) | revendication courante | Faible — idée non protégeable, formulation différente ; éviter de copier la page « indépendance » de Yuka à l'avenir |
| **Premium** | 15 €/an : historique/favoris illimités, **hors ligne**, **recherche historique**, listes | ~15-20 €/an « prix libre » : **hors ligne**, **recherche illimitée**, alertes | freemium généralisé | Faible juridiquement (un modèle d'affaires n'est pas protégeable) ; noter que le trio prix ≈ 15 €/an + hors ligne + recherche est le décalque du bundle Yuka — différenciation commerciale conseillée, pas obligatoire |
| **Source de données** | OpenFoodFacts (ODbL), citée (`app.js` l.1109, `rgpdInfo`, lien openfoodfacts.org) | OpenFoodFacts aussi (historiquement) | Open Food Facts = base commune du secteur | Faible — attribution présente mais à compléter (§4) |

**Autres apps :** aucun point de contact significatif avec Foodvisor (photo de repas + IA),
MyFitnessPal (journal calorique), Siga (indice de transformation seul), Innit ; Nutri-Score
n'est pas imité (pas de lettres A-E, pas de bandeau à 5 lettres — attention justement à ne
jamais afficher une échelle à 5 lettres colorées qui évoquerait le Nutri-Score, marque
déposée de Santé publique France dont l'usage est réglementé. VitaScan ne l'affiche pas : bien).

---

## 3. Analyse détaillée par question

### 3.1 Nom et logo
- **Vs Yuka :** aucune similitude phonétique, visuelle ou conceptuelle. Risque de confusion nul.
- **Vs autres :** « VitaScan » combine deux éléments très banals (« Vita » santé + « Scan »).
  Conséquence : marque faiblement distinctive, difficile à défendre, ET antériorités probables.
  Usage connu : **Vitacon « VitaScan »** (scanners vésicaux à ultrasons, présents en Europe,
  classe 10) ; d'autres usages « Vitascan » existent en analyse corporelle/bien-être.
  Une app santé/nutrition (classes 9 et 42, éventuellement 44) n'est pas dans la même classe,
  mais le champ « santé » crée une proximité que l'examinateur ou un opposant pourrait retenir.
- **Logo :** feuilles + code-barres = combinaison descriptive du secteur ; l'exécution
  (deux feuilles nervurées asymétriques, cercle ouvert, code-barres en base) est propre.
  Aucun risque vs la carotte Yuka ni vs le logo Open Food Facts (pas de copie de tracé).

### 3.2 Formule de score
Suffisamment différente : ni les composantes (Yuka n'utilise ni NOVA ni la simplicité de la
liste d'ingrédients ; VitaScan n'a pas de bonus bio), ni les pondérations, ni la mécanique
(interpolation entre 4 seuils par nutriment dans `score.js`, malus additif par niveau,
malus huile de palme dédié) ne recoupent la formule 60/30/10 de Yuka. De plus, une formule
est une méthode : non protégeable par le droit d'auteur ; seul un décalque servile combiné
à une imitation d'ensemble poserait un problème de parasitisme. Ce n'est pas le cas.

### 3.3 Bandes, seuils, couleurs, libellés
- 5 bandes (80/60/40/20/0) vs 4 chez Yuka (75/50/25) : structure différente.
- Libellés tous différents et orientés « choix » (« Très bon choix ») vs qualificatifs Yuka.
- Couleurs : le dégradé vert→rouge est un standard sémiotique universel ; les codes hexa de
  VitaScan ne reproduisent pas ceux de Yuka. RAS.

### 3.4 Textes (i18n.js)
Relecture complète FR/NL/EN : formulations originales, ton tutoyé propre, slogans propres
(« Nous t'aidons à faire le bon choix », « Scanne ton produit et trouve une alternative plus
saine dans ton magasin ») sans équivalent chez Yuka (« l'appli qui scanne votre alimentation
et vos cosmétiques »). **Seule exception : les 4 libellés `niveauxAdditifs`** (§1). Le mot
« recommande » (`recommande: 'VitaScan recommande'`) est générique, pas de problème.

### 3.5 UI/UX
La pastille ronde colorée est un standard du secteur (et de l'UI mobile en général), pas une
signature protégée de Yuka ; l'exécution VitaScan (chiffre à l'intérieur, 5 couleurs, carte
crème) diffère. Le « trade dress » global (crème + vert profond + cartes arrondies + emojis)
ne ressemble pas à Yuka (blanc + illustration carotte + pastille pleine). L'enchaînement
scan → fiche → alternatives est fonctionnel et commun à toutes les apps du secteur.
Aucune saisie d'écran, icône ou illustration de Yuka n'est présente dans le code.

### 3.6 Attribution OpenFoodFacts (ODbL)
Présente à trois endroits : paramètres (`app.js` l.1109 « données produits : OpenFoodFacts
(ODbL) »), texte RGPD (`rgpdInfo`), lien openfoodfacts.org (écran produit non trouvé).
C'est le bon esprit, mais l'ODbL demande une attribution qui permette de retrouver la base
**et la licence** : ajouter les liens cliquables (voir §4). Attention aussi : si un jour
VitaScan **redistribue** une base dérivée (ex. export enrichi des scores par produit),
la clause share-alike de l'ODbL s'appliquera. Le cache hors-ligne local et l'export des
données personnelles de l'utilisateur ne posent pas de problème.

### 3.7 Base des additifs
Quatre niveaux comme Yuka, mais : (a) la base Yuka n'est pas publique, une copie est donc
matériellement improbable et invérifiable ; (b) les évaluations de `config.js` correspondent
aux positions publiques EFSA/ANSES/CIRC (nitrites E249-252 « élevé », E171 « élevé » —
interdit UE 2022, aspartame E951 « élevé » — CIRC 2B 2023, colorants azoïques « élevé » —
étiquetage Southampton, acide citrique « sans »…) ; (c) la granularité diffère (VitaScan a un
niveau « limite » intermédiaire + « inconnu » affiché « non évalué »). Classification de type
générique/EFSA : **risque faible**. Reste à documenter les sources pour pouvoir le prouver.

---

## 4. Modifications recommandées (par priorité)

1. **[PRIORITAIRE] Reformuler les 4 libellés d'additifs** dans `i18n.js`
   (`niveauxAdditifs`, les 3 langues) pour rompre l'identité mot à mot avec Yuka.
   Proposition FR : `sans` → « Aucun signalement », `limite` → « Vigilance faible »,
   `modere` → « Controversé », `eleve` → « À éviter » (garder « Non évalué » pour `inconnu`).
   NL : « Geen bezwaar / Lage waakzaamheid / Omstreden / Te vermijden ».
   EN : « No concern / Low concern / Controversial / Best avoided ».
2. **[PRIORITAIRE] Compléter l'attribution ODbL** (écran Paramètres, `app.js`) :
   « Données produits : © contributeurs [Open Food Facts](https://world.openfoodfacts.org),
   sous licence [ODbL](https://opendatacommons.org/licenses/odbl/1.0/) » — avec les deux liens
   cliquables. Ajouter la même mention dans le README et, plus tard, sur la fiche store.
3. **Documenter les sources de la base d'additifs** : ajouter en tête du bloc `additifs` de
   `config.js` un commentaire « Classification établie à partir des avis publics EFSA, ANSES
   et CIRC/IARC (réévaluations 2010-2025) » et conserver un document interne listant, pour
   chaque niveau « élevé », l'avis public correspondant. C'est la meilleure défense contre
   toute accusation de copie de la base Yuka.
4. **Horodater la création** : mettre le dossier sous git avec commits datés (ou dépôt e-Soleau
   / dépôt notarié du code) pour prouver la création indépendante.
5. **(Optionnel, commercial)** Différencier le bundle Premium du décalque Yuka : garder le prix,
   mais mettre en avant les éléments que Yuka n'a pas (listes personnalisées, comparateur,
   raisons chiffrées des alternatives) plutôt que « hors ligne + recherche ».
6. **(Garde-fou)** Ne jamais introduire : une échelle A-E à 5 lettres colorées (marque
   Nutri-Score, usage réglementé), le mot « Yuka » dans l'app ou le marketing, des
   comparatifs publicitaires « comme Yuka mais… » sans conseil juridique préalable.

---

## 5. Points de vigilance juridique

| Sujet | Action | Où |
|---|---|---|
| **Recherche d'antériorité « VitaScan »** | À faire AVANT tout lancement/dépôt : recherche à l'identique et par similarité, classes de Nice **9** (app), **42** (SaaS), **44** (info santé/nutrition), et vérifier la classe **10** (Vitacon VitaScan, dispositifs médicaux) pour évaluer le risque d'opposition | BOIP (Benelux, ~244 € 1 classe), EUIPO/eSearch (UE, 850 €), WIPO Global Brand DB ; idéalement via conseil en marques |
| **Dépôt de la marque** | Si la recherche est propre : déposer au BOIP (marché belge) ou EUIPO (UE) — semi-figurative (nom + logo feuilles/code-barres) pour compenser la faible distinctivité du nom. Prévoir un plan B de nommage si opposition (le nom est banal, des tiers « Vita*scan » existent probablement) | BOIP / EUIPO |
| **Nom de domaine / stores** | Vérifier vitascan.be/.com et la disponibilité du nom sur App Store / Play Store (les stores refusent les noms en conflit) | registrars, App Store Connect, Play Console |
| **ODbL** | Attribution complète (voir §4.2) ; share-alike si redistribution d'une base dérivée ; respecter les conditions d'usage de l'API OFF (User-Agent identifiant l'app, pas de scraping massif) | app + backend V3 |
| **Disclaimer santé** | Déjà présent (`avertissementMedical`, `disclaimerDiabete`) — bien. Le conserver visible ; ne jamais formuler de promesse thérapeutique (risque de qualification « dispositif médical » MDR, surtout avec l'option « diabète léger ») | i18n.js |
| **RGPD** | Approche locale-only + export + suppression : conforme dans l'esprit. À la V3 (compte réel, email), prévoir politique de confidentialité et base légale | auth.js V3 |
| **Parasitisme (concurrence déloyale, art. VI.104 CDE / 1240 C. civ. fr.)** | C'est le vrai terrain de Yuka (pas le droit d'auteur) : le risque naît d'un FAISCEAU de similitudes. Après la correction §4.1, le faisceau est très mince. Maintenir la trajectoire de différenciation (bandes, libellés, palette, logo, fonctionnalités propres) | — |

---

## 6. Conclusion

**Risque global : FAIBLE** après application des deux corrections prioritaires
(libellés d'additifs + attribution ODbL enrichie), **sous réserve** du résultat de la
recherche d'antériorité sur le nom « VitaScan », qui est le seul point susceptible de
requalifier le risque en MOYEN/ÉLEVÉ — non pas vis-à-vis de Yuka, mais vis-à-vis de
marques « VitaScan » préexistantes du domaine médical. Aucune copie de code, de texte,
de visuel ou de base de données de Yuka ou d'un autre acteur n'a été constatée.

*Ce rapport est une analyse technique et documentaire ; il ne remplace pas l'avis d'un
conseil en propriété intellectuelle pour le dépôt de marque et la recherche d'antériorité.*
