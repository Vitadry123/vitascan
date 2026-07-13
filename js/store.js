/* ============================================================
   STORE.JS — Profil utilisateur local (localStorage, RGPD :
   tout reste sur l'appareil, export et suppression possibles).
   La synchronisation avec un vrai backend (V3) se branchera ici.
   ============================================================ */

const Store = {
  cle: 'vitascan_profil_v1',

  defaut() {
    return {
      langue: 'fr',
      prefs: {},               // { idPreference: true }
      objectif: null,          // objectif principal choisi à l'onboarding
      historique: [],          // [{code, nom, marque, image, score, bande, date}]
      favoris: [],
      listes: [],              // Premium : [{id, nom, produits: [resume]}]
      stats: { scans: 0, alternativesVues: 0, comparaisons: 0, bonsChoix: 0 },
      badges: [],
      notifications: false,
      suggestionPremiumVue: false, // petite carte après 3 scans (1 seule fois)
      syncConsenti: false, // consentement explicite pour synchroniser les préférences (art. 9 RGPD)

      // Compte (connexion simulée pour l'instant — backend en V3)
      utilisateur: {
        id: null,
        prenom: '',
        nom: '',
        email: '',
        provider: null,        // 'email' | 'google' | 'apple' | null
        connecte: false,
        dateConnexion: null,
        onboardingTermine: false,
        premium: false,
        plan: 'free',          // 'free' | 'premium'
        premiumExpireLe: null, // date ISO
      },
    };
  },

  charger() {
    try {
      const brut = localStorage.getItem(this.cle);
      if (!brut) return this.defaut();
      const def = this.defaut();
      const data = JSON.parse(brut);
      const profil = {
        ...def, ...data,
        prefs: { ...(data.prefs || {}) },
        stats: { ...def.stats, ...(data.stats || {}) },
        utilisateur: { ...def.utilisateur, ...(data.utilisateur || {}) },
        listes: data.listes || [],
      };
      // migration douce : les anciens champs "magasin" sont simplement ignorés
      delete profil.magasin;
      delete profil.magasinFavori;
      return profil;
    } catch (e) {
      return this.defaut();
    }
  },

  sauver() {
    try { localStorage.setItem(this.cle, JSON.stringify(Profil)); } catch (e) { /* stockage plein */ }
    if (typeof Backend !== 'undefined') Backend.planifierSync(); // sync différée si Supabase actif
  },

  async toutSupprimer() {
    const resultatServeur = typeof Backend !== 'undefined'
      ? await Backend.supprimerProfil()
      : { ok: true, compteSupprime: true };
    localStorage.removeItem(this.cle);
    localStorage.removeItem('vitascan_custom_products_v1');
    localStorage.removeItem('vitascan_pending_products_v1');
    if (typeof Offline !== 'undefined') Offline.viderCache();
    if (window.VitaScanCustomProducts && typeof window.VitaScanCustomProducts.clear === 'function') {
      window.VitaScanCustomProducts.clear();
    }
    Profil = this.defaut();
    return resultatServeur;
  },

  exporter() { // télécharge un fichier JSON avec toutes les données (RGPD)
    const donnees = { profil: Profil };
    if (typeof Offline !== 'undefined') donnees.cacheHorsLigne = Offline.tout();
    const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'vitascan-mes-donnees.json';
    a.click();
    URL.revokeObjectURL(a.href);
  },

  /* ---------- Historique & favoris ---------- */
  resume(produit, analyse) {
    return {
      code: produit.code,
      nom: produit.nom, marque: produit.marque, image: produit.imagePetite,
      score: analyse.notable ? analyse.score : null,
      bande: analyse.notable ? analyse.bande.id : 'inconnu',
      completude: analyse.completude ? analyse.completude.pourcentage : null,
      date: new Date().toISOString().slice(0, 10),
    };
  },

  ajouterHistorique(produit, analyse) {
    Profil.historique = Profil.historique.filter(h => h.code !== produit.code);
    Profil.historique.unshift(this.resume(produit, analyse));
    // gratuit : on ne garde que les X derniers ; Premium (ou V1 gratuite
    // App Store, tout débloqué) : garde-fou technique uniquement
    const limite = Premium.fonctionsDebloquees() ? CONFIG.premium.historiquePremiumMax : CONFIG.premium.historiqueGratuit;
    Profil.historique = Profil.historique.slice(0, limite);
    Profil.stats.scans++;
    if (analyse.notable && analyse.score >= 80) Profil.stats.bonsChoix++;
    this.verifierBadges();
    this.sauver();
  },

  estFavori(code) { return Profil.favoris.some(f => f.code === code); },

  // retourne { ok, estFavori, limiteAtteinte }
  basculerFavori(produit, analyse) {
    if (this.estFavori(produit.code)) {
      Profil.favoris = Profil.favoris.filter(f => f.code !== produit.code);
      this.sauver();
      return { ok: true, estFavori: false };
    }
    if (!Premium.fonctionsDebloquees() && Profil.favoris.length >= CONFIG.premium.favorisGratuits) {
      return { ok: false, estFavori: false, limiteAtteinte: true };
    }
    Profil.favoris.unshift(this.resume(produit, analyse));
    this.sauver();
    return { ok: true, estFavori: true };
  },

  /* ---------- Listes personnalisées (Premium) ---------- */
  creerListe(nom) {
    const liste = { id: 'l' + Date.now(), nom, produits: [] };
    Profil.listes.push(liste);
    this.sauver();
    return liste;
  },

  supprimerListe(id) {
    Profil.listes = Profil.listes.filter(l => l.id !== id);
    this.sauver();
  },

  ajouterAListe(idListe, produit, analyse) {
    const liste = Profil.listes.find(l => l.id === idListe);
    if (!liste) return;
    liste.produits = liste.produits.filter(p => p.code !== produit.code);
    liste.produits.unshift(this.resume(produit, analyse));
    this.sauver();
  },

  retirerDeListe(idListe, code) {
    const liste = Profil.listes.find(l => l.id === idListe);
    if (!liste) return;
    liste.produits = liste.produits.filter(p => p.code !== code);
    this.sauver();
  },

  /* ---------- Badges ---------- */
  verifierBadges() {
    const nouveaux = [];
    for (const b of CONFIG.badges) {
      if (!Profil.badges.includes(b.id) && b.condition(Profil)) {
        Profil.badges.push(b.id);
        nouveaux.push(b);
      }
    }
    return nouveaux;
  },
};

let Profil = Store.charger();
