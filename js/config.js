/* ============================================================
   CONFIG.JS — VitaScan : réglages du score, enseignes,
   additifs et ingrédients controversés. Tout se modifie ici.
   ------------------------------------------------------------
   Le score VitaScan (0 à 100) est un système ORIGINAL :
   - Nutriments        : 55 pts (sucre, sel, graisses saturées,
                                  calories, fibres, protéines)
   - Additifs          : 20 pts (chaque additif retire des points
                                  selon son niveau de risque)
   - Transformation    : 15 pts (groupe NOVA 1 à 4)
   - Simplicité        : 10 pts (longueur de la liste d'ingrédients)
   - Malus             : huile de palme…
   ============================================================ */

const CONFIG = {

  /* ---------- Distribution App Store (version 1.0 gratuite) ----------
     APP_STORE_FREE_V1 = true (build App Store iOS v1) :
       - masque TOUT ce qui touche au Premium : boutons, prix, promotions,
         paywall, cartes « Découvre Premium », mentions « bientôt » payantes ;
       - débloque toutes les fonctionnalités (aucune limite artificielle
         d'historique / favoris / listes / hors ligne / recherche) ;
       - n'affiche et ne simule aucun achat.
     La version gratuite est ainsi complète et cohérente.
     Le code Premium reste en place : repasser ce drapeau à false réactive
     l'expérience freemium. Un futur abonnement devra passer par les achats
     intégrés Apple (StoreKit / IAP), jamais par un paiement simulé. */
  appStore: {
    APP_STORE_FREE_V1: true,
  },

  /* ---------- Pondération du score ---------- */
  score: {
    nutriments: {
      // points max par nutriment + seuils (pour 100 g)
      // 'moins' : en dessous du 1er seuil = tous les points
      // 'plus'  : au-dessus du dernier seuil = tous les points
      sucre:     { cle: 'sugars_100g',        max: 12, sens: 'moins', seuils: [5, 10, 18, 27] },
      sel:       { cle: 'salt_100g',          max: 10, sens: 'moins', seuils: [0.3, 0.8, 1.5, 2.3] },
      satures:   { cle: 'saturated-fat_100g', max: 10, sens: 'moins', seuils: [1.5, 3, 6, 10] },
      calories:  { cle: 'energy-kcal_100g',   max: 8,  sens: 'moins', seuils: [160, 280, 400, 520] },
      fibres:    { cle: 'fiber_100g',         max: 8,  sens: 'plus',  seuils: [1, 2.5, 4, 6] },
      proteines: { cle: 'proteins_100g',      max: 7,  sens: 'plus',  seuils: [2.5, 5, 8, 12] },
    },
    additifs: {
      max: 20,
      malusParNiveau: { sans: 0, limite: 2, inconnu: 2, modere: 5, eleve: 10 },
    },
    transformation: { max: 15, parNova: { 1: 15, 2: 11, 3: 6, 4: 0 }, inconnu: 8 },
    simplicite: { max: 10, seuils: [5, 10, 16], points: [10, 7, 4, 1], inconnu: 5 },
    malusHuileDePalme: 6,
  },

  /* ---------- Bandes du score ---------- */
  bandes: [
    { min: 80, id: 'tresbon', couleur: '#0e8a5f' },
    { min: 60, id: 'bon',     couleur: '#7cb342' },
    { min: 40, id: 'moyen',   couleur: '#f6a323' },
    { min: 20, id: 'limiter', couleur: '#ef6c35' },
    { min: 0,  id: 'mauvais', couleur: '#d94141' },
  ],

  /* ---------- Alternatives ---------- */
  alternatives: {
    nombre: 5,               // 3 à 5 alternatives affichées
    ecartsProgressifs: [8, 4, 1], // écart de score exigé : on assouplit
    tailleRequete: 50,       //   progressivement si rien n'est trouvé
  },

  /* ---------- Premium & limites du gratuit ---------- */
  premium: {
    prixTexte: '15 €/an TVA comprise',
    dureeJours: 365,
    // Le statut Premium est une autorisation serveur. Il ne doit jamais
    // pouvoir être attribué par le JavaScript exécuté dans le navigateur.
    historiqueGratuit: 20,   // nb de produits gardés dans l'historique gratuit
    favorisGratuits: 10,     // nb de favoris en gratuit
    historiquePremiumMax: 500, // garde-fou technique (localStorage)
    scansAvantSuggestion: 3, // après X scans : petite carte "Découvre Premium"
    cacheHorsLigneMax: 300,  // nb de produits gardés dans le cache hors ligne
  },

  /* ---------- Objectifs principaux (onboarding) ----------
     Chaque objectif pré-coche des préférences existantes. */
  objectifs: [
    { id: 'sain',     icone: '🥗', prefs: ['equilibre'] },
    { id: 'sucre',    icone: '🍬', prefs: ['moinsSucre'] },
    { id: 'enfants',  icone: '🧒', prefs: ['enfants', 'moinsSucre'] },
    { id: 'sport',    icone: '🏃', prefs: ['sport', 'plusProteines'] },
    { id: 'poids',    icone: '🎯', prefs: ['pertePoids', 'moinsSucre', 'moinsGras'] },
    { id: 'additifs', icone: '🧪', prefs: ['sansAdditifsRisque', 'sansColorant'] },
  ],

  /* ---------- Préférences utilisateur ----------
     type 'eviter'  : signale le produit et filtre les alternatives
     type 'objectif': influence le classement des alternatives */
  preferences: [
    { id: 'moinsSucre',    groupe: 'nutrition', icone: '🍬' },
    { id: 'moinsSel',      groupe: 'nutrition', icone: '🧂' },
    { id: 'moinsGras',     groupe: 'nutrition', icone: '🧈' },
    { id: 'plusFibres',    groupe: 'nutrition', icone: '🌾' },
    { id: 'plusProteines', groupe: 'nutrition', icone: '💪' },
    { id: 'sansGluten',    groupe: 'regime',    icone: '🚫🌾' },
    { id: 'sansLactose',   groupe: 'regime',    icone: '🥛' },
    { id: 'vegan',         groupe: 'regime',    icone: '🌱' },
    { id: 'vegetarien',    groupe: 'regime',    icone: '🥗' },
    { id: 'bio',           groupe: 'regime',    icone: '🌿' },
    { id: 'sansPalme',     groupe: 'compo',     icone: '🌴' },
    { id: 'sansEdulcorant',groupe: 'compo',     icone: '🧪' },
    { id: 'sansColorant',  groupe: 'compo',     icone: '🎨' },
    { id: 'sansAdditifsRisque', groupe: 'compo', icone: '⚠️' },
    { id: 'enfants',       groupe: 'objectif',  icone: '🧒' },
    { id: 'sport',         groupe: 'objectif',  icone: '🏃' },
    { id: 'equilibre',     groupe: 'objectif',  icone: '⚖️' },
    { id: 'pertePoids',    groupe: 'objectif',  icone: '🎯' },
    { id: 'diabeteLeger',  groupe: 'objectif',  icone: '🩺' },
  ],

  /* ---------- Additifs édulcorants / colorants (pour les filtres) ---------- */
  edulcorants: ['e950', 'e951', 'e952', 'e954', 'e955', 'e957', 'e959', 'e960', 'e961', 'e962', 'e965', 'e966', 'e967', 'e968'],

  /* ---------- Base des additifs ----------
     Niveaux : sans / limite / modere / eleve.
     Un additif absent de la liste est affiché "non évalué".
     SOURCES : classification interne VitaScan établie d'après les
     avis publics des autorités scientifiques — EFSA (réévaluations
     des additifs, ex. E171 2021), ANSES, CIRC/IARC (ex. nitrites
     2A/2B, aspartame 2B 2023) et règlement (CE) 1333/2008.
     Ce n'est PAS une copie d'une classification propriétaire. */
  additifs: {
    e100: { nom: 'Curcumine', niveau: 'sans' },
    e101: { nom: 'Riboflavine', niveau: 'sans' },
    e102: { nom: 'Tartrazine', niveau: 'eleve' },
    e104: { nom: 'Jaune de quinoléine', niveau: 'eleve' },
    e110: { nom: 'Jaune orangé S', niveau: 'eleve' },
    e120: { nom: 'Cochenille', niveau: 'modere' },
    e122: { nom: 'Azorubine', niveau: 'eleve' },
    e124: { nom: 'Rouge cochenille A', niveau: 'eleve' },
    e129: { nom: 'Rouge allura AC', niveau: 'eleve' },
    e131: { nom: 'Bleu patenté V', niveau: 'modere' },
    e132: { nom: 'Indigotine', niveau: 'limite' },
    e133: { nom: 'Bleu brillant FCF', niveau: 'limite' },
    e140: { nom: 'Chlorophylles', niveau: 'sans' },
    e141: { nom: 'Chlorophylles cuivriques', niveau: 'limite' },
    e150a: { nom: 'Caramel ordinaire', niveau: 'limite' },
    e150b: { nom: 'Caramel de sulfite caustique', niveau: 'modere' },
    e150c: { nom: 'Caramel ammoniacal', niveau: 'modere' },
    e150d: { nom: 'Caramel au sulfite d\'ammonium', niveau: 'modere' },
    e153: { nom: 'Charbon végétal', niveau: 'limite' },
    e160a: { nom: 'Carotènes', niveau: 'sans' },
    e160b: { nom: 'Rocou', niveau: 'limite' },
    e160c: { nom: 'Extrait de paprika', niveau: 'sans' },
    e162: { nom: 'Rouge de betterave', niveau: 'sans' },
    e163: { nom: 'Anthocyanes', niveau: 'sans' },
    e170: { nom: 'Carbonate de calcium', niveau: 'sans' },
    e171: { nom: 'Dioxyde de titane', niveau: 'eleve' },
    e172: { nom: 'Oxydes de fer', niveau: 'limite' },
    e200: { nom: 'Acide sorbique', niveau: 'limite' },
    e202: { nom: 'Sorbate de potassium', niveau: 'limite' },
    e211: { nom: 'Benzoate de sodium', niveau: 'modere' },
    e212: { nom: 'Benzoate de potassium', niveau: 'modere' },
    e220: { nom: 'Dioxyde de soufre', niveau: 'modere' },
    e221: { nom: 'Sulfite de sodium', niveau: 'modere' },
    e222: { nom: 'Bisulfite de sodium', niveau: 'modere' },
    e223: { nom: 'Métabisulfite de sodium', niveau: 'modere' },
    e224: { nom: 'Métabisulfite de potassium', niveau: 'modere' },
    e228: { nom: 'Bisulfite de potassium', niveau: 'modere' },
    e234: { nom: 'Nisine', niveau: 'limite' },
    e235: { nom: 'Natamycine', niveau: 'modere' },
    e249: { nom: 'Nitrite de potassium', niveau: 'eleve' },
    e250: { nom: 'Nitrite de sodium', niveau: 'eleve' },
    e251: { nom: 'Nitrate de sodium', niveau: 'eleve' },
    e252: { nom: 'Nitrate de potassium', niveau: 'eleve' },
    e260: { nom: 'Acide acétique', niveau: 'sans' },
    e262: { nom: 'Acétates de sodium', niveau: 'sans' },
    e270: { nom: 'Acide lactique', niveau: 'sans' },
    e280: { nom: 'Acide propionique', niveau: 'modere' },
    e281: { nom: 'Propionate de sodium', niveau: 'modere' },
    e282: { nom: 'Propionate de calcium', niveau: 'modere' },
    e290: { nom: 'Dioxyde de carbone', niveau: 'sans' },
    e296: { nom: 'Acide malique', niveau: 'sans' },
    e300: { nom: 'Vitamine C', niveau: 'sans' },
    e301: { nom: 'Ascorbate de sodium', niveau: 'sans' },
    e302: { nom: 'Ascorbate de calcium', niveau: 'sans' },
    e304: { nom: 'Palmitate d\'ascorbyle', niveau: 'sans' },
    e306: { nom: 'Vitamine E (tocophérols)', niveau: 'sans' },
    e307: { nom: 'Alpha-tocophérol', niveau: 'sans' },
    e322: { nom: 'Lécithines', niveau: 'sans' },
    e325: { nom: 'Lactate de sodium', niveau: 'sans' },
    e326: { nom: 'Lactate de potassium', niveau: 'sans' },
    e327: { nom: 'Lactate de calcium', niveau: 'sans' },
    e330: { nom: 'Acide citrique', niveau: 'sans' },
    e331: { nom: 'Citrates de sodium', niveau: 'sans' },
    e332: { nom: 'Citrates de potassium', niveau: 'sans' },
    e333: { nom: 'Citrates de calcium', niveau: 'sans' },
    e336: { nom: 'Tartrates de potassium', niveau: 'sans' },
    e338: { nom: 'Acide phosphorique', niveau: 'modere' },
    e339: { nom: 'Phosphates de sodium', niveau: 'modere' },
    e340: { nom: 'Phosphates de potassium', niveau: 'modere' },
    e341: { nom: 'Phosphates de calcium', niveau: 'modere' },
    e392: { nom: 'Extraits de romarin', niveau: 'sans' },
    e400: { nom: 'Acide alginique', niveau: 'limite' },
    e401: { nom: 'Alginate de sodium', niveau: 'limite' },
    e402: { nom: 'Alginate de potassium', niveau: 'limite' },
    e404: { nom: 'Alginate de calcium', niveau: 'limite' },
    e405: { nom: 'Alginate de propylène glycol', niveau: 'modere' },
    e406: { nom: 'Agar-agar', niveau: 'sans' },
    e407: { nom: 'Carraghénanes', niveau: 'modere' },
    e410: { nom: 'Gomme de caroube', niveau: 'sans' },
    e412: { nom: 'Gomme guar', niveau: 'sans' },
    e413: { nom: 'Gomme adragante', niveau: 'sans' },
    e414: { nom: 'Gomme arabique', niveau: 'sans' },
    e415: { nom: 'Gomme xanthane', niveau: 'sans' },
    e416: { nom: 'Gomme karaya', niveau: 'limite' },
    e417: { nom: 'Gomme tara', niveau: 'limite' },
    e418: { nom: 'Gomme gellane', niveau: 'limite' },
    e422: { nom: 'Glycérol', niveau: 'limite' },
    e428: { nom: 'Gélatine', niveau: 'sans' },
    e433: { nom: 'Polysorbate 80', niveau: 'modere' },
    e440: { nom: 'Pectines', niveau: 'sans' },
    e441: { nom: 'Gélatine', niveau: 'sans' },
    e450: { nom: 'Diphosphates', niveau: 'modere' },
    e451: { nom: 'Triphosphates', niveau: 'modere' },
    e452: { nom: 'Polyphosphates', niveau: 'modere' },
    e460: { nom: 'Cellulose', niveau: 'limite' },
    e461: { nom: 'Méthylcellulose', niveau: 'modere' },
    e463: { nom: 'Hydroxypropylcellulose', niveau: 'limite' },
    e464: { nom: 'Hypromellose', niveau: 'modere' },
    e466: { nom: 'Carboxyméthylcellulose', niveau: 'modere' },
    e471: { nom: 'Mono/diglycérides d\'acides gras', niveau: 'modere' },
    e472a: { nom: 'Esters acétiques', niveau: 'modere' },
    e472b: { nom: 'Esters lactiques', niveau: 'modere' },
    e472c: { nom: 'Esters citriques', niveau: 'modere' },
    e472e: { nom: 'Esters monoacétyltartriques', niveau: 'modere' },
    e473: { nom: 'Sucroesters', niveau: 'modere' },
    e475: { nom: 'Esters polyglycériques', niveau: 'modere' },
    e476: { nom: 'Polyricinoléate de polyglycérol', niveau: 'limite' },
    e481: { nom: 'Stéaroyl-2-lactylate de sodium', niveau: 'modere' },
    e482: { nom: 'Stéaroyl-2-lactylate de calcium', niveau: 'modere' },
    e491: { nom: 'Monostéarate de sorbitane', niveau: 'modere' },
    e500: { nom: 'Bicarbonate de sodium', niveau: 'sans' },
    e501: { nom: 'Carbonates de potassium', niveau: 'sans' },
    e503: { nom: 'Carbonates d\'ammonium', niveau: 'sans' },
    e504: { nom: 'Carbonates de magnésium', niveau: 'sans' },
    e507: { nom: 'Acide chlorhydrique', niveau: 'sans' },
    e509: { nom: 'Chlorure de calcium', niveau: 'sans' },
    e511: { nom: 'Chlorure de magnésium', niveau: 'sans' },
    e524: { nom: 'Hydroxyde de sodium', niveau: 'sans' },
    e551: { nom: 'Dioxyde de silicium', niveau: 'modere' },
    e552: { nom: 'Silicate de calcium', niveau: 'limite' },
    e570: { nom: 'Acides gras', niveau: 'sans' },
    e572: { nom: 'Stéarate de magnésium', niveau: 'limite' },
    e575: { nom: 'Glucono-delta-lactone', niveau: 'limite' },
    e620: { nom: 'Acide glutamique', niveau: 'modere' },
    e621: { nom: 'Glutamate monosodique', niveau: 'modere' },
    e622: { nom: 'Glutamate monopotassique', niveau: 'modere' },
    e627: { nom: 'Guanylate disodique', niveau: 'modere' },
    e631: { nom: 'Inosinate disodique', niveau: 'modere' },
    e635: { nom: 'Ribonucléotides', niveau: 'modere' },
    e640: { nom: 'Glycine', niveau: 'sans' },
    e900: { nom: 'Diméthylpolysiloxane', niveau: 'limite' },
    e901: { nom: 'Cire d\'abeille', niveau: 'sans' },
    e903: { nom: 'Cire de carnauba', niveau: 'sans' },
    e904: { nom: 'Shellac', niveau: 'limite' },
    e920: { nom: 'L-cystéine', niveau: 'limite' },
    e938: { nom: 'Argon', niveau: 'sans' },
    e941: { nom: 'Azote', niveau: 'sans' },
    e948: { nom: 'Oxygène', niveau: 'sans' },
    e950: { nom: 'Acésulfame K', niveau: 'modere' },
    e951: { nom: 'Aspartame', niveau: 'eleve' },
    e952: { nom: 'Cyclamates', niveau: 'eleve' },
    e954: { nom: 'Saccharine', niveau: 'modere' },
    e955: { nom: 'Sucralose', niveau: 'modere' },
    e960: { nom: 'Stévia (glycosides de stéviol)', niveau: 'sans' },
    e965: { nom: 'Maltitol', niveau: 'limite' },
    e967: { nom: 'Xylitol', niveau: 'limite' },
    e968: { nom: 'Érythritol', niveau: 'limite' },
    e1400: { nom: 'Dextrines', niveau: 'limite' },
    e1404: { nom: 'Amidon oxydé', niveau: 'limite' },
    e1412: { nom: 'Phosphate de diamidon', niveau: 'limite' },
    e1414: { nom: 'Phosphate de diamidon acétylé', niveau: 'limite' },
    e1422: { nom: 'Adipate de diamidon acétylé', niveau: 'limite' },
    e1442: { nom: 'Phosphate de diamidon hydroxypropylé', niveau: 'limite' },
    e1450: { nom: 'Octényle succinate d\'amidon', niveau: 'limite' },
    e1518: { nom: 'Triacétate de glycéryle', niveau: 'limite' },
    e1520: { nom: 'Propylène glycol', niveau: 'modere' },
  },

  niveauxAdditifs: {
    sans:    { couleur: '#0e8a5f' },
    limite:  { couleur: '#7cb342' },
    inconnu: { couleur: '#9e9e9e' },
    modere:  { couleur: '#f6a323' },
    eleve:   { couleur: '#d94141' },
  },

  /* ---------- Allergènes courants (tags OpenFoodFacts) ---------- */
  allergenes: {
    'en:gluten': '🌾 Gluten', 'en:milk': '🥛 Lait', 'en:eggs': '🥚 Œufs',
    'en:nuts': '🥜 Fruits à coque', 'en:peanuts': '🥜 Arachides', 'en:soybeans': '🫘 Soja',
    'en:fish': '🐟 Poisson', 'en:crustaceans': '🦐 Crustacés', 'en:molluscs': '🐚 Mollusques',
    'en:celery': '🥬 Céleri', 'en:mustard': '🌭 Moutarde', 'en:sesame-seeds': '🫘 Sésame',
    'en:sulphur-dioxide-and-sulphites': '🧪 Sulfites', 'en:lupin': '🌸 Lupin',
  },

  /* ---------- API OpenFoodFacts ---------- */
  api: {
    produit: 'https://world.openfoodfacts.org/api/v0/product/',
    recherche: 'https://world.openfoodfacts.org/cgi/search.pl',
    rechercheV2: 'https://world.openfoodfacts.org/api/v2/search',
    champs: 'code,product_name,product_name_fr,brands,image_front_url,image_front_small_url,image_url,' +
      'nutrition_grades,nova_group,ecoscore_grade,additives_tags,labels,labels_tags,nutriments,' +
      'categories,categories_tags,quantity,ingredients_n,ingredients_text,ingredients_text_fr,' +
      'allergens,allergens_tags,ingredients_analysis_tags,stores_tags',
  },

  /* ---------- Recherche intelligente des produits introuvables ----------
     Les recherches web/images doivent passer par une API autorisee ou une
     fonction serveur. Ne mets pas de cle secrete ici : utilise plutot les
     secrets d'une Supabase Edge Function. */
  rechercheInternet: {
    SEARCH_PROVIDER: 'supabase_functions',
    IMAGE_SEARCH_API_KEY: '',
    WEB_SEARCH_API_KEY: '',
    // ⚠️ Nom exact déployé dans Supabase (sensible à la casse) : la fonction
    // s'appelle « Product-image-search- » (P majuscule + tiret final). Si tu la
    // renommes un jour en « product-image-search », mets ça à jour ici.
    imageSearchFunction: 'Product-image-search-',
    productResearchFunction: 'product-internet-research',
    minConfidenceAutoValidate: 75,
    minSourcesAutoValidate: 2,
    enableOpenFoodFactsFallback: true,
    clientCanInsertValidated: false,
  },

  /* ---------- Supabase (base de données clients) ----------
     Comptes RÉELS via Supabase Auth (inscription email + mot de
     passe, hachage géré par Supabase, réinitialisation par email).
     Table public.profils + RLS : voir docs/supabase-setup.sql.

     simulationVisible: true = ancien mode démo (comptes locaux
     journalisés dans public.comptes_simulation) — pour tests only.

     IMPORTANT : la clé anon / publishable peut être utilisée
     dans le navigateur. Ne mets jamais la clé service_role ici. */
  supabase: {
    url: 'https://pxsxanxtcxlkkgivwtbw.supabase.co',
    cleAnon: 'sb_publishable_K3K3l30DYjAobnlFOer1zg_P-yaDRUD',
    simulationVisible: false,
  },

  historiqueMax: 100,

  /* ---------- Badges ---------- */
  badges: [
    { id: 'scan1',    icone: '🎉', condition: p => p.stats.scans >= 1 },
    { id: 'scan10',   icone: '🔍', condition: p => p.stats.scans >= 10 },
    { id: 'scan50',   icone: '🏆', condition: p => p.stats.scans >= 50 },
    { id: 'alt10',    icone: '🌱', condition: p => p.stats.alternativesVues >= 10 },
    { id: 'compare3', icone: '⚖️', condition: p => p.stats.comparaisons >= 3 },
    { id: 'sain5',    icone: '💚', condition: p => p.stats.bonsChoix >= 5 },
  ],
};
