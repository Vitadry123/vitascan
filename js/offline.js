/* ============================================================
   OFFLINE.JS — Mode hors ligne (fonctionnalité Premium).
   Principe honnête : on ne peut PAS analyser un produit jamais
   vu sans internet. Mais tous les produits déjà scannés en
   Premium sont sauvegardés localement (fiche complète +
   alternatives déjà trouvées) et restent consultables hors
   connexion.
   ============================================================ */

const Offline = {
  cle: 'vitascan_cache_v1',
  _cache: null,

  estEnLigne() {
    return navigator.onLine !== false;
  },

  _charger() {
    if (this._cache) return this._cache;
    try {
      this._cache = JSON.parse(localStorage.getItem(this.cle)) || {};
    } catch (e) { this._cache = {}; }
    return this._cache;
  },

  _ecrire() {
    try {
      localStorage.setItem(this.cle, JSON.stringify(this._cache));
    } catch (e) {
      // stockage plein : on retire les plus anciens produits
      const codes = Object.keys(this._cache);
      for (const code of codes.slice(0, 30)) delete this._cache[code];
      try { localStorage.setItem(this.cle, JSON.stringify(this._cache)); } catch (e2) { /* tant pis */ }
    }
  },

  /* Sauvegarde la fiche complète (produit + alternatives déjà
     trouvées). L'analyse est recalculée à la lecture (le moteur
     de score fonctionne hors ligne). */
  sauvegarderProduit(produit, alternativesProduits) {
    const cache = this._charger();
    const existant = cache[produit.code] || {};
    cache[produit.code] = {
      produit,
      alternatives: alternativesProduits || existant.alternatives || null,
      date: Date.now(),
    };
    // garde-fou : on limite la taille du cache
    const codes = Object.keys(cache);
    if (codes.length > CONFIG.premium.cacheHorsLigneMax) {
      codes.sort((a, b) => cache[a].date - cache[b].date);
      for (const code of codes.slice(0, codes.length - CONFIG.premium.cacheHorsLigneMax)) delete cache[code];
    }
    this._ecrire();
  },

  chargerProduitCache(code) {
    return this._charger()[code] || null;
  },

  produitDisponible(code) {
    return !!this._charger()[code];
  },

  listerProduitsDisponibles() {
    const cache = this._charger();
    return Object.values(cache)
      .sort((a, b) => b.date - a.date)
      .map(e => e.produit);
  },

  viderCache() {
    this._cache = {};
    localStorage.removeItem(this.cle);
  },

  tailleCache() {
    return Object.keys(this._charger()).length;
  },

  tout() { // pour l'export RGPD
    return this._charger();
  },
};
