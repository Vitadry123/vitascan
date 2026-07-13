/* ============================================================
   BACKEND.JS — Base de données clients (Supabase).
   ------------------------------------------------------------
   S'active UNIQUEMENT si CONFIG.supabase.url et cleAnon sont
   renseignés (voir docs/supabase-setup.sql pour la mise en
   place). Sinon, l'app reste en mode simulation locale.

   Sécurité : la clé « anon public » est faite pour être dans le
   navigateur ; les règles RLS de la base garantissent que chaque
   client ne peut lire/modifier que sa propre ligne.

   Les préférences (données pouvant concerner la santé) ne sont
   synchronisées QUE si l'utilisateur a coché le consentement
   explicite (sync_consenti) — art. 9 RGPD.
   ============================================================ */

const Backend = {
  client: null,
  _timerSync: null,
  recuperationMdp: false, // vrai quand l'utilisateur arrive via un lien « mot de passe oublié »

  get actif() { return !!this.client; },

  get simulationVisible() {
    return !!(CONFIG.supabase && CONFIG.supabase.simulationVisible);
  },

  /* Charge la librairie Supabase EMBARQUÉE (js/vendor/supabase.min.js,
     générée par `npm run vendor`) et crée le client. Aucun CDN : l'app
     native n'exécute pas de code téléchargé à distance. */
  async init() {
    const c = CONFIG.supabase || {};
    if (!c.url || !c.cleAnon) return false;
    if (!window.supabase) {
      const ok = await new Promise(res => {
        const s = document.createElement('script');
        s.src = 'js/vendor/supabase.min.js';
        s.onload = () => res(!!window.supabase);
        s.onerror = () => res(false);
        document.head.appendChild(s);
      });
      if (!ok) return false; // lib absente / hors ligne → simulation locale
    }
    try {
      this.client = window.supabase.createClient(c.url, c.cleAnon);
      // Lien « mot de passe oublié » : supabase-js lit le jeton dans l'URL
      // et émet PASSWORD_RECOVERY (parfois après App.init, d'où le double
      // branchement : drapeau + appel direct de l'écran si App est prêt).
      this.client.auth.onAuthStateChange((evenement) => {
        if (evenement === 'PASSWORD_RECOVERY') {
          this.recuperationMdp = true;
          if (typeof App !== 'undefined' && App.renduNouveauMdp) App.renduNouveauMdp();
        }
      });
      return true;
    } catch (e) { return false; }
  },

  /* ---------- Authentification ---------- */
  async inscrire(email, motDePasse, prenom, nom) {
    const { data, error } = await this.client.auth.signUp({
      email, password: motDePasse,
      options: { data: { prenom, nom } },
    });
    return { session: data ? data.session : null, utilisateur: data ? data.user : null, erreur: error };
  },

  async connecter(email, motDePasse) {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password: motDePasse });
    return { session: data ? data.session : null, erreur: error };
  },

  async deconnecter() {
    try { await this.client.auth.signOut(); } catch (e) { /* réseau */ }
  },

  /* Envoie l'email « mot de passe oublié ». L'URL de retour doit être
     autorisée dans Supabase → Authentication → URL Configuration. */
  async reinitialiserMotDePasse(email) {
    try {
      const { error } = await this.client.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + location.pathname,
      });
      return { erreur: error };
    } catch (e) { return { erreur: e }; }
  },

  /* Change le mot de passe de la session en cours (après le lien de
     récupération, l'utilisateur est temporairement authentifié). */
  async majMotDePasse(motDePasse) {
    try {
      const { error } = await this.client.auth.updateUser({ password: motDePasse });
      return { erreur: error };
    } catch (e) { return { erreur: e }; }
  },

  async sessionActuelle() {
    try {
      const { data } = await this.client.auth.getSession();
      return data ? data.session : null;
    } catch (e) { return null; }
  },

  /* ---------- Fiche client ---------- */
  async chargerProfil() {
    try {
      const { data } = await this.client.from('profils').select('*').maybeSingle();
      return data || null;
    } catch (e) { return null; }
  },

  async sauverProfil() {
    // En mode test visible, on n'utilise pas la table profils/Auth.
    if (this.simulationVisible) return;
    if (!this.actif || !Profil.utilisateur.connecte) return;
    const u = Profil.utilisateur;
    const ligne = {
      prenom: u.prenom, nom: u.nom, langue: Profil.langue,
      sync_consenti: !!Profil.syncConsenti,
      // le contenu de l'app n'est envoyé qu'avec le consentement explicite
      donnees: Profil.syncConsenti ? {
        objectif: Profil.objectif, prefs: Profil.prefs,
        historique: Profil.historique, favoris: Profil.favoris,
        listes: Profil.listes, stats: Profil.stats,
      } : null,
    };
    // upsert : recrée la ligne si le trigger d'inscription a échoué
    try { await this.client.from('profils').upsert({ id: u.id, email: u.email, ...ligne }); } catch (e) { /* réessaiera */ }
  },

  /* Applique la fiche serveur au profil local (à la connexion). */
  appliquerProfil(ligne) {
    if (!ligne) return;
    const u = Profil.utilisateur;
    if (ligne.prenom) u.prenom = ligne.prenom;
    if (ligne.nom) u.nom = ligne.nom;
    if (ligne.email) u.email = ligne.email;
    if (ligne.langue) Profil.langue = ligne.langue;
    u.premium = !!ligne.premium;
    u.plan = u.premium ? 'premium' : 'free';
    u.premiumExpireLe = ligne.premium_expire_le || null;
    Profil.syncConsenti = !!ligne.sync_consenti;
    if (ligne.sync_consenti && ligne.donnees) {
      const d = ligne.donnees;
      if (d.objectif) Profil.objectif = d.objectif;
      if (d.prefs) Profil.prefs = d.prefs;
      if (Array.isArray(d.historique) && d.historique.length >= Profil.historique.length) Profil.historique = d.historique;
      if (Array.isArray(d.favoris) && d.favoris.length >= Profil.favoris.length) Profil.favoris = d.favoris;
      if (Array.isArray(d.listes) && d.listes.length >= Profil.listes.length) Profil.listes = d.listes;
      if (d.stats && (d.stats.scans || 0) >= Profil.stats.scans) Profil.stats = { ...Profil.stats, ...d.stats };
    }
    Store.sauver();
  },

  /* Synchronisation différée (2,5 s après la dernière modification) */
  planifierSync() {
    // En mode test visible, Store.sauver() ne doit pas essayer
    // de synchroniser vers la table profils, car l'utilisateur
    // n'est pas un vrai auth.users Supabase.
    if (this.simulationVisible) return;
    if (!this.actif || !Profil.utilisateur.connecte) return;
    clearTimeout(this._timerSync);
    this._timerSync = setTimeout(() => this.sauverProfil(), 2500);
  },

  /* Suppression de la fiche client (RGPD, appelée par
     « Supprimer toutes mes données ») */
  async supprimerProfil() {
    if (this.simulationVisible) return { ok: true, compteSupprime: true };
    if (!this.actif || !Profil.utilisateur.connecte) return { ok: true, compteSupprime: true };
    try {
      const { data, error } = await this.client.functions.invoke('delete-account', { body: {} });
      if (error) throw error;
      await this.client.auth.signOut();
      return {
        ok: !!(data && data.ok),
        compteSupprime: !!(data && data.account_deleted),
      };
    } catch (e) {
      // Repli prudent : on ferme au minimum la session locale, mais on ne
      // prétend jamais que le compte Auth a été supprimé si la fonction
      // serveur n'est pas déployée ou a échoué.
      try { await this.client.auth.signOut(); } catch (_) {}
      console.warn('Suppression complète du compte indisponible', e);
      return { ok: false, compteSupprime: false, erreur: e };
    }
  },

  /* ---------- Base produits VitaScan ---------- */
  async chercherProduitVitaScan(barcode) {
    if (!this.actif) return null;
    const code = typeof normalizeBarcode === 'function'
      ? normalizeBarcode(barcode)
      : String(barcode || '').trim();
    if (!code) return null;

    const { data, error } = await this.client
      .from('vitascan_products')
      .select('*')
      .eq('barcode', code)
      .eq('status', 'validated')
      .maybeSingle();

    if (error) throw error;
    return data || null;
  },

  async sauverProduitVitaScan(ligne) {
    if (!this.actif || !ligne) return false;
    const barcode = typeof normalizeBarcode === 'function'
      ? normalizeBarcode(ligne.barcode)
      : String(ligne.barcode || '').trim();
    if (!barcode) return false;

    // Le navigateur n'envoie jamais la fiche à valider : une Edge Function
    // retélécharge le produit depuis Open Food Facts à partir du seul code.
    // Cela empêche un client de falsifier source='openfoodfacts'.
    try {
      const { data, error } = await this.client.functions.invoke('cache-openfoodfacts-product', {
        body: { barcode },
      });
      if (error) throw error;
      return !!(data && data.saved);
    } catch (e) {
      console.warn('Cache VitaScan indisponible, la fiche reste utilisable sans sauvegarde', e);
      return false;
    }
  },

  async appelerFonctionRecherche(nomFonction, payload) {
    if (!this.actif || !nomFonction || !this.client.functions) return null;
    const { data, error } = await this.client.functions.invoke(nomFonction, { body: payload });
    if (error) throw error;
    return data || null;
  },

  async rechercherImagesProduitInternet(searchedName) {
    const cfg = CONFIG.rechercheInternet || {};
    if (cfg.SEARCH_PROVIDER !== 'supabase_functions') return null;
    return this.appelerFonctionRecherche(cfg.imageSearchFunction, { searched_name: searchedName });
  },

  async rechercherInfosProduitInternet(payload) {
    const cfg = CONFIG.rechercheInternet || {};
    if (cfg.SEARCH_PROVIDER !== 'supabase_functions') return null;
    return this.appelerFonctionRecherche(cfg.productResearchFunction, payload);
  },

  async creerResearchJob(ligne) {
    if (!this.actif || !ligne) return null;
    const barcode = typeof normalizeBarcode === 'function'
      ? normalizeBarcode(ligne.barcode)
      : String(ligne.barcode || '').trim();
    if (!barcode) return null;

    const payload = {
      barcode,
      searched_name: ligne.searched_name || null,
      selected_image_url: ligne.selected_image_url || null,
      status: ligne.status || 'pending',
      created_by: this._uuidUtilisateurActuel(),
    };

    try {
      const { data, error } = await this.client
        .from('product_research_jobs')
        .insert(payload)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data || null;
    } catch (e) {
      console.warn('Job de recherche produit non cree dans Supabase', e);
      return null;
    }
  },

  async mettreAJourResearchJob(id, patch) {
    if (!this.actif || !id || !patch) return false;
    try {
      const ligne = {
        status: patch.status || undefined,
        confidence_score: Number.isFinite(patch.confidence_score) ? patch.confidence_score : undefined,
        sources: patch.sources || undefined,
        research_result: patch.research_result || patch.researchResult || undefined,
      };
      Object.keys(ligne).forEach(cle => ligne[cle] === undefined && delete ligne[cle]);
      const { error } = await this.client.from('product_research_jobs').update(ligne).eq('id', id);
      if (error) throw error;
      return true;
    } catch (e) {
      console.warn('Job de recherche produit non mis a jour dans Supabase', e);
      return false;
    }
  },

  async sauverProduitRechercheInternet(ligne) {
    // Une recherche à vérifier reste dans product_research_jobs. Seule la
    // fonction serveur de recherche peut publier une fiche validée.
    return false;
  },

  _uuidUtilisateurActuel() {
    const id = Profil && Profil.utilisateur ? Profil.utilisateur.id : null;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id || '')
      ? id
      : null;
  },

  _nomFichierSoumission(fichier, type) {
    const brut = fichier && fichier.name ? fichier.name : type + '.jpg';
    return String(brut).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || (type + '.jpg');
  },

  async televerserImageSoumission(fichier, barcode, type) {
    if (!fichier) return null;
    const userId = this._uuidUtilisateurActuel();
    const prefix = userId || 'anonymous';
    const nom = this._nomFichierSoumission(fichier, type);
    const chemin = `${prefix}/${barcode}/${Date.now()}-${type}-${nom}`;
    const options = {
      cacheControl: '3600',
      upsert: false,
      contentType: fichier.type || 'application/octet-stream',
    };

    const { error } = await this.client
      .storage
      .from('product-submissions')
      .upload(chemin, fichier, options);

    if (error) throw error;
    return `storage://product-submissions/${chemin}`;
  },

  async enregistrerSoumissionProduit(donnees) {
    if (!this.actif || !donnees) return { ok: false };
    const barcode = typeof normalizeBarcode === 'function'
      ? normalizeBarcode(donnees.barcode)
      : String(donnees.barcode || '').trim();
    if (!barcode) return { ok: false };

    try {
      const [frontImage, ingredientsImage, nutritionImage] = await Promise.all([
        this.televerserImageSoumission(donnees.frontImage, barcode, 'front'),
        this.televerserImageSoumission(donnees.ingredientsImage, barcode, 'ingredients'),
        this.televerserImageSoumission(donnees.nutritionImage, barcode, 'nutrition'),
      ]);

      const ligne = {
        barcode,
        product_name: donnees.productName || null,
        brand: donnees.brand || null,
        quantity: donnees.quantity || null,
        front_image_url: frontImage,
        ingredients_image_url: ingredientsImage,
        nutrition_image_url: nutritionImage,
        notes: donnees.notes || null,
        user_id: this._uuidUtilisateurActuel(),
        status: 'pending',
      };

      const { error } = await this.client.from('product_submissions').insert(ligne);
      if (error) throw error;
      return { ok: true };
    } catch (e) {
      console.warn('Soumission produit non enregistree dans Supabase', e);
      return { ok: false, erreur: e };
    }
  },

  /* Enregistre un compte de simulation dans Supabase.
     Le mot de passe n'est jamais stocké. */
  async enregistrerCompteSimulation({ email, prenom, nom, provider = 'email' }) {
    if (!this.actif || !email) return;

    const ligne = {
      email,
      prenom: prenom || null,
      nom: nom || null,
      provider,
      langue: Profil.langue || 'fr',
      objectif: Profil.objectif || null,
      source: 'vitascan-simulation',
      user_agent: navigator.userAgent || null,
      donnees: {
        date_locale: new Date().toISOString(),
        plan: Profil.utilisateur.plan || 'free',
      },
    };

    try {
      await this.client.from('comptes_simulation').insert(ligne);
    } catch (e) {
      console.warn('Compte simulation non enregistré dans Supabase', e);
    }
  },
};
