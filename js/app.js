/* ============================================================
   APP.JS — Navigation, onboarding, scanner, rendu des écrans.
   Tous les textes visibles passent par t() (i18n.js).
   ------------------------------------------------------------
   VERSION v2.1 (2026-07-07) — corrections :
   1. Écran "Produit non trouvé" robuste (plus de crash null)
   2. Faille XSS corrigée (echapperHTML partout)
   3. Nutri-Score + Eco-Score affichés
   4. Détail de la note VitaScan affiché
   5. prompt()/confirm() remplacés par Modal.*
   ============================================================ */

const App = {
  produit: null, analyse: null,
  produitScanne: null, analyseScanne: null,
  comparateur: { A: null, B: null },
  ecranPrecedent: 'accueil',
  filtreHisto: 'tous',
  rechercheHisto: '',
  etapeOnboarding: 'langue',

  /* ---------- Démarrage ---------- */
  async init() {
    await Backend.init();          // s'active si CONFIG.supabase est rempli
    await Auth.restaurerSession(); // vraie session Supabase ou session locale

    document.querySelectorAll('.tab').forEach(tab => {
      tab.onclick = () => this.ecran(tab.dataset.ecran);
    });
    document.querySelectorAll('.btn-retour').forEach(b => b.onclick = () => this.ecran(this.ecranPrecedent || 'accueil'));
    this._lier('scanner-fermer', () => Scanner.arreter());
    this._lier('scanner-torche', () => Scanner.torche());

    // paywall
    this._lier('paywall-acheter', () => Premium.acheter());
    this._lier('paywall-fermer', () => Premium.fermerPaywall());

    // statut en ligne / hors ligne
    window.addEventListener('online', () => this.majStatut());
    window.addEventListener('offline', () => this.majStatut());

    this.appliquerTextes();

    // Arrivée via un lien « mot de passe oublié » → choisir le nouveau mot de passe
    if (Backend.recuperationMdp) { this.renduNouveauMdp(); return; }

    // Compte FACULTATIF (règle Apple : les fonctions principales marchent sans
    // compte). Premier lancement → onboarding ; ensuite → accueil, connecté ou
    // en mode invité. La connexion reste accessible depuis Profil / Paramètres.
    if (!Profil.utilisateur.onboardingTermine) this.ecran('onboarding');
    else this.ecran('accueil');
  },

  /* Petit utilitaire : lie un handler seulement si l'élément existe
     (évite les "Cannot read properties of null"). */
  _lier(id, action) {
    const el = document.getElementById(id);
    if (el) el.onclick = action;
    return el;
  },
  _texte(id, valeur) {
    const el = document.getElementById(id);
    if (el) el.textContent = valeur;
  },

  appliquerTextes() {
    document.documentElement.lang = Profil.langue; // accessibilité (WCAG 3.1.1)
    this._texte('scanner-fermer', t('arreterScan'));
    this._texte('scanner-torche', t('torche'));
    this._texte('scanner-aide', t('viserCode'));
    document.querySelectorAll('.tab').forEach(tab => {
      const span = tab.querySelector('span');
      if (span) span.textContent = t('onglets.' + tab.dataset.ecran2);
    });
    // paywall
    this._texte('paywall-titre', t('prem.premiumTitre'));
    const av = document.getElementById('paywall-avantages');
    if (av) {
      const avantages = (I18N[Profil.langue] || I18N.fr).prem.avantages;
      av.innerHTML = avantages.map(a => '<div>✔ ' + this.echapperHTML(a) + '</div>').join('');
    }
    this._texte('paywall-acheter', t('prem.passerPremium'));
    this._texte('paywall-fermer', t('prem.pasMaintenant'));
    this._texte('paywall-independant', t('prem.premiumIndependant'));
    this._texte('paywall-legal', t('legal.finAuto'));
    document.querySelectorAll('.btn-retour').forEach(b => b.setAttribute('aria-label', 'Retour'));
  },

  /* ---------- Navigation ---------- */
  ecran(id) {
    const actuel = document.querySelector('.ecran.actif');
    if (actuel && !['produit', 'alternatives', 'nontrouve'].includes(actuel.id.replace('ecran-', ''))) {
      this.ecranPrecedent = actuel.id.replace('ecran-', '');
    }
    document.querySelectorAll('.ecran').forEach(e => e.classList.remove('actif'));
    const cible = document.getElementById('ecran-' + id);
    if (cible) cible.classList.add('actif');
    document.querySelectorAll('.tab').forEach(tab =>
      tab.classList.toggle('actif', tab.dataset.ecran === id));
    const tabs = document.querySelector('.tabs');
    if (tabs) tabs.style.display = ['onboarding', 'connexion'].includes(id) ? 'none' : 'flex';

    if (id === 'onboarding') this.renduOnboarding();
    if (id === 'accueil') this.renduAccueil();
    if (id === 'connexion') this.renduConnexion();
    if (id === 'prefs') this.renduPrefs();
    if (id === 'historique') this.renduHistorique();
    if (id === 'profil') this.renduProfil();
    if (id === 'parametres') this.renduParametres();
    if (id === 'comparer') this.renduComparateur();
    if (id === 'premium') this.renduPremium();
    if (id === 'listes') this.renduListes();
    if (id === 'horsligne') this.renduHorsLigne();
  },

  chargement(visible, message) {
    const overlay = document.getElementById('chargement');
    if (overlay) overlay.style.display = visible ? 'flex' : 'none';
    const texte = document.getElementById('chargement-message');
    if (texte) texte.textContent = message || t('chargement');
  },

  toast(texte) {
    const zone = document.getElementById('toasts');
    if (!zone) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = texte; // textContent = pas d'injection HTML
    zone.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  },

  echapperHTML(texte) {
    return String(texte ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
    }[c]));
  },

  /* ============================================================
     ONBOARDING (premier lancement)
     ============================================================ */
  renduOnboarding() {
    const zone = document.getElementById('onboarding-contenu');
    if (!zone) return;
    const etape = this.etapeOnboarding;

    if (etape === 'langue') {
      zone.innerHTML = `
        <img src="img/logo.svg" alt="VitaScan" class="ob-logo-img">
        <h1>Vita<span>Scan</span></h1>
        <h2 class="ob-titre">${t('ob.choisirLangue')}</h2>
        <div class="ob-langues">
          <button data-langue="fr" class="btn">Français</button>
          <button data-langue="nl" class="btn">Nederlands</button>
          <button data-langue="en" class="btn">English</button>
        </div>`;
      zone.querySelectorAll('[data-langue]').forEach(b => b.onclick = () => {
        Profil.langue = b.dataset.langue;
        Store.sauver();
        this.appliquerTextes();
        this.etapeOnboarding = 'bienvenue';
        this.renduOnboarding();
      });
      return;
    }

    if (etape === 'bienvenue') {
      zone.innerHTML = `
        <img src="img/logo.svg" alt="VitaScan" class="ob-logo-img grande">
        <h1>Vita<span>Scan</span></h1>
        <p class="ob-slogan">${t('ob.bienvenue')}</p>
        <p class="aide">${t('ob.scannerComparerAlternatives')}</p>
        <div class="ob-boutons">
          <button id="ob-creer" class="btn principal">${t('ob.creerProfil')}</button>
          <button id="ob-connexion" class="btn">${t('ob.dejaCompte')}</button>
          <button id="ob-invite" class="btn discret">${t('ob.continuerSansCompte')}</button>
        </div>
        <p class="aide">${t('ob.inviteInfo')}</p>`;
      this._lier('ob-creer', () => { this.etapeOnboarding = 'slides'; this.renduOnboarding(); });
      this._lier('ob-connexion', () => this.ecran('connexion'));
      this._lier('ob-invite', () => this.commencerEnInvite());
      return;
    }

    if (etape === 'slides') {
      zone.innerHTML = `
        <div class="ob-slides">
          ${[1, 2, 3].map(i => `
            <div class="ob-slide">
              <span class="ob-slide-icone">${['📷', '⚖️', '🌱'][i - 1]}</span>
              <b>${t('ob.slide' + i + 'Titre')}</b>
              <p>${t('ob.slide' + i + 'Texte')}</p>
            </div>`).join('')}
        </div>
        <button id="ob-continuer" class="btn principal">${t('ob.continuer')}</button>`;
      this._lier('ob-continuer', () => { this.etapeOnboarding = 'profilcrea'; this.renduOnboarding(); });
      return;
    }

    // étape 'profilcrea' — Compte OBLIGATOIRE : prénom + nom + email + mot de passe
    zone.innerHTML = `
      <h2 class="ob-titre">${t('ob.personnalise')}</h2>
      <div class="ligne-form">
        <input id="ob-prenom" class="champ" placeholder="${t('ob.prenom')}" autocomplete="given-name" value="${this.echapperHTML(Profil.utilisateur.prenom || '')}">
        <input id="ob-nom" class="champ" placeholder="${t('ob.nom')}" autocomplete="family-name" value="${this.echapperHTML(Profil.utilisateur.nom || '')}">
      </div>
      <input id="ob-email" class="champ" type="email" placeholder="Email" autocomplete="email" value="${this.echapperHTML(Profil.utilisateur.email || '')}">
      <input id="ob-mdp" class="champ" type="password" placeholder="${t('auth.motDePasse')}" autocomplete="new-password">
      ${Backend.actif
        ? `<label class="pref consent"><span>${t('auth.consentSync')}</span><input type="checkbox" id="ob-consent"${Profil.syncConsenti ? ' checked' : ''}></label>`
        : `<p class="aide">${Auth.backendConfigure ? t('auth.erreurServeur') : t('auth.simulationNote')}</p>`}
      <p class="aide">${t('legal.minimisation')}</p>
      <p class="aide">${t('ob.prefsPlusTard')}</p>
      <button id="ob-commencer" class="btn principal grand">${t('ob.commencer')}</button>`;

    this._lier('ob-commencer', async () => {
      const prenom = document.getElementById('ob-prenom').value.trim();
      const nom = document.getElementById('ob-nom').value.trim();
      const email = document.getElementById('ob-email').value.trim();
      const mdp = document.getElementById('ob-mdp').value;

      if (!prenom || !nom || !email || !mdp) { this.toast(t('auth.champsRequis')); return; }
      if (!Auth.emailValide(email)) { this.toast(t('auth.emailInvalide')); return; }
      if (!Auth.motDePasseValide(mdp)) { this.toast(t('auth.mdpCourt')); return; }

      const consent = document.getElementById('ob-consent');
      Profil.syncConsenti = !!(consent && consent.checked);

      this.chargement(true);
      const r = await Auth.creerCompte(email, mdp, prenom, nom);
      this.chargement(false);

      if (r.verifieEmail) {
        // Compte créé, mais Supabase attend la confirmation par e-mail :
        // on garde les infos pour préremplir l'écran de connexion.
        Object.assign(Profil.utilisateur, { email, prenom, nom, onboardingTermine: true });
        Store.sauver();
        await Modal.info(t('auth.creerCompte'), r.message);
        this.ecran('connexion');
        return;
      }
      if (!r.ok) { this.toast(r.message); return; }

      Profil.utilisateur.onboardingTermine = true;
      Store.sauver();
      this.ecran('accueil');
    });
  },

  /* Mode invité : l'utilisateur entre sans compte. On ne collecte AUCUNE
     donnée personnelle (ni prénom, ni nom, ni email). Le scan, la recherche,
     l'analyse, le comparateur, l'historique et les favoris fonctionnent en
     local. La création de compte reste proposée dans Profil / Paramètres. */
  commencerEnInvite() {
    Profil.utilisateur.onboardingTermine = true;
    Store.sauver();
    this.toast('👋 ' + t('ob.inviteBienvenue'));
    this.ecran('accueil');
  },

  /* ---------- Connexion ---------- */
  renduConnexion() {
    const zone = document.getElementById('connexion-contenu');
    if (!zone) return;
    // Ancien compte simulé (id local, pas d'UUID Supabase) : on propose
    // d'activer un vrai compte avec l'email déjà connu, sans rien perdre.
    const migration = Backend.actif && Auth.estCompteSimule() && !Auth.estConnecte();
    zone.innerHTML = `
      <img src="img/logo.svg" alt="VitaScan" class="ob-logo-img">
      <h2 class="ob-titre">${t('auth.connexion')}</h2>
      ${migration ? `
      <div class="carte-suggestion">
        <p>🔐 ${t('auth.migrationNote')}</p>
        <button id="connexion-migrer" class="btn petit principal">${t('auth.activerCompte')}</button>
      </div>` : ''}
      <form id="form-connexion" class="liste">
        <input id="connexion-email" class="champ" type="email" placeholder="Email" autocomplete="email" required value="${this.echapperHTML(Profil.utilisateur.email || '')}">
        <input id="connexion-mdp" class="champ" type="password" placeholder="${t('auth.motDePasse')}" autocomplete="current-password" required>
        <button class="btn principal">${t('auth.connecterEmail')}</button>
      </form>
      ${Backend.actif ? `<button id="connexion-oubli" class="btn discret">${t('auth.mdpOublie')}</button>` : ''}
      <button id="connexion-creer" class="btn discret">${t('auth.creerCompte')}</button>
      ${Backend.actif ? '' : `<p class="aide">${Auth.backendConfigure ? t('auth.erreurServeur') : t('auth.simulationNote')}</p>`}`;

    const terminer = () => {
      Profil.utilisateur.onboardingTermine = true;
      Store.sauver();
      this.toast('👋 ' + t('acc.bonjour') + ' ' + (Profil.utilisateur.prenom || ''));
      this.ecran('accueil');
    };
    const form = document.getElementById('form-connexion');
    if (form) form.onsubmit = async (e) => {
      e.preventDefault();
      const email = document.getElementById('connexion-email').value.trim();
      const mdp = document.getElementById('connexion-mdp').value;
      if (!Auth.emailValide(email)) { this.toast(t('auth.emailInvalide')); return; }
      if (!Auth.motDePasseValide(mdp)) { this.toast(t('auth.mdpCourt')); return; }
      this.chargement(true);
      const r = await Auth.connecterAvecEmail(email, mdp);
      this.chargement(false);
      if (!r.ok) { this.toast(r.message); return; }
      terminer();
    };
    this._lier('connexion-creer', () => { this.etapeOnboarding = 'profilcrea'; this.ecran('onboarding'); });
    this._lier('connexion-migrer', () => { this.etapeOnboarding = 'profilcrea'; this.ecran('onboarding'); });
    this._lier('connexion-oubli', async () => {
      const emailChamp = document.getElementById('connexion-email');
      const email = await Modal.prompt(t('auth.resetTitre'), t('auth.resetInfo'), {
        valeur: (emailChamp && emailChamp.value.trim()) || Profil.utilisateur.email || '',
        placeholder: 'Email',
        okTexte: t('auth.resetTitre'),
      });
      if (!email) return;
      this.chargement(true);
      const r = await Auth.reinitialiserMotDePasse(email.trim());
      this.chargement(false);
      this.toast(r.message);
    });
  },

  /* ---------- Nouveau mot de passe (retour du lien email) ---------- */
  renduNouveauMdp() {
    this.ecran('connexion'); // affiche l'écran plein + masque les onglets
    const zone = document.getElementById('connexion-contenu');
    if (!zone) return;
    zone.innerHTML = `
      <img src="img/logo.svg" alt="VitaScan" class="ob-logo-img">
      <h2 class="ob-titre">${t('auth.nouveauMdpTitre')}</h2>
      <form id="form-nouveau-mdp" class="liste">
        <input id="nouveau-mdp" class="champ" type="password" placeholder="${t('auth.nouveauMdp')}" autocomplete="new-password" required>
        <input id="nouveau-mdp2" class="champ" type="password" placeholder="${t('auth.confirmerMdp')}" autocomplete="new-password" required>
        <button class="btn principal">${t('auth.changerMdp')}</button>
      </form>`;
    const form = document.getElementById('form-nouveau-mdp');
    if (form) form.onsubmit = async (e) => {
      e.preventDefault();
      const mdp = document.getElementById('nouveau-mdp').value;
      const mdp2 = document.getElementById('nouveau-mdp2').value;
      if (!Auth.motDePasseValide(mdp)) { this.toast(t('auth.mdpCourt')); return; }
      if (mdp !== mdp2) { this.toast(t('auth.mdpDifferents')); return; }
      this.chargement(true);
      const r = await Auth.changerMotDePasse(mdp);
      if (r.ok) await Auth.restaurerSession(); // le lien de récupération a ouvert la session
      this.chargement(false);
      this.toast(r.message);
      if (r.ok) {
        Backend.recuperationMdp = false;
        Profil.utilisateur.onboardingTermine = true;
        Store.sauver();
        this.ecran('accueil');
      }
    };
  },

  /* ============================================================
     ACCUEIL
     ============================================================ */
  majStatut() {
    const chip = document.getElementById('accueil-statut');
    if (!chip) return;
    if (!Offline.estEnLigne()) {
      chip.textContent = t('acc.statutHorsLigne');
      chip.className = 'statut-chip horsligne';
    } else if (Premium.premiumMasque()) {
      // Version gratuite App Store : aucune distinction Gratuit / Premium.
      chip.textContent = '';
      chip.className = 'statut-chip';
    } else if (Premium.estPremium()) {
      chip.textContent = t('acc.statutPremium');
      chip.className = 'statut-chip premium';
    } else {
      chip.textContent = t('acc.statutGratuit');
      chip.className = 'statut-chip';
    }
    const banniere = document.getElementById('accueil-horsligne');
    if (banniere) banniere.style.display = Offline.estEnLigne() ? 'none' : 'flex';
  },

  renduAccueil() {
    const zone = document.getElementById('accueil-contenu');
    if (!zone) return;
    const u = Profil.utilisateur;
    const bonjour = t('acc.bonjour') + (u.prenom ? ' ' + this.echapperHTML(u.prenom) : '') + ' 👋';

    zone.innerHTML = `
      <div class="accueil-haut">
        <div>
          <p class="accueil-bonjour">${bonjour}</p>
          <h2>${t('acc.analyserAujourdHui')}</h2>
          <p class="aide">${t('ob.bienvenue')}</p>
        </div>
        <span id="accueil-statut" class="statut-chip"></span>
      </div>

      <div id="accueil-horsligne" class="horsligne-banniere">
        <p>${Premium.fonctionsDebloquees() ? t('off.horsLigneActif') : t('off.horsLigneGratuit')}</p>
        <button id="accueil-horsligne-btn" class="btn petit">
          ${Premium.fonctionsDebloquees() ? t('acc.voirProduitsHorsLigne') : t('acc.voirHistoriqueRecent')}
        </button>
      </div>

      <button id="acc-scan" class="carte-action principale">
        <span class="carte-action-icone">📷</span>
        <span><b>${t('scanner')}</b></span>
      </button>
      <div class="grille-actions">
        <button id="acc-chercher" class="carte-action"><span class="carte-action-icone">🔍</span><b>${t('acc.chercherProduit')}</b></button>
        <button id="acc-comparer" class="carte-action"><span class="carte-action-icone">⚖️</span><b>${t('acc.comparerProduits')}</b></button>
      </div>
      <button id="acc-historique" class="carte-action ligne"><span class="carte-action-icone">🕘</span><b>${t('acc.voirHistorique')}</b></button>

      <div id="accueil-recherche" style="display:none" class="liste">
        <form id="form-code" class="ligne-form">
          <input id="champ-code" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="${t('codeManuel')}">
          <button class="btn carre">→</button>
        </form>
        <form id="form-nom" class="ligne-form">
          <input id="champ-nom" type="search" autocomplete="off" placeholder="${t('rechercherNom')}">
          <button class="btn carre">🔍</button>
        </form>
        <div id="resultats-nom" class="liste"></div>
      </div>

      <div id="accueil-suggestion"></div>`;

    this._lier('acc-scan', () => this.demarrerScan(code => this.chargerProduit(code)));
    this._lier('acc-chercher', () => {
      const r = document.getElementById('accueil-recherche');
      r.style.display = r.style.display === 'none' ? 'flex' : 'none';
      if (r.style.display === 'flex') document.getElementById('champ-nom').focus();
    });
    this._lier('acc-comparer', () => this.ecran('comparer'));
    this._lier('acc-historique', () => this.ecran('historique'));
    this._lier('accueil-horsligne-btn', () =>
      Premium.fonctionsDebloquees() ? this.ecran('horsligne') : this.ecran('historique'));
    const formCode = document.getElementById('form-code');
    if (formCode) formCode.onsubmit = (e) => {
      e.preventDefault();
      const code = document.getElementById('champ-code').value.trim();
      if (code) this.chargerProduit(code);
    };
    const formNom = document.getElementById('form-nom');
    if (formNom) formNom.onsubmit = (e) => {
      e.preventDefault();
      this.rechercherNom(document.getElementById('champ-nom').value.trim());
    };

    // suggestion Premium douce (1 seule fois, après 3 scans)
    // — jamais affichée en version gratuite App Store.
    if (!Premium.premiumMasque() && !Premium.estPremium() && !Profil.suggestionPremiumVue
      && Profil.stats.scans >= CONFIG.premium.scansAvantSuggestion) {
      const sug = document.getElementById('accueil-suggestion');
      if (sug) {
        sug.innerHTML = `
          <div class="carte-suggestion">
            <p>💡 ${t('prem.suggestion')}</p>
            <div class="ligne-form">
              <button id="sug-decouvrir" class="btn petit principal">${t('prem.decouvrir')}</button>
              <button id="sug-plustard" class="btn petit">${t('prem.plusTard')}</button>
            </div>
          </div>`;
        const vu = () => { Profil.suggestionPremiumVue = true; Store.sauver(); sug.innerHTML = ''; };
        this._lier('sug-decouvrir', () => { vu(); this.ecran('premium'); });
        this._lier('sug-plustard', vu);
      }
    }

    this.majStatut();
  },

  /* ============================================================
     SCAN & CHARGEMENT PRODUIT
     ============================================================ */
  demarrerScan(surCode) {
    Scanner.demarrer(surCode, (message) => this.toast(message || t('scanIndisponible')));
  },

  async chargerProduit(code, pourComparateur) {
    const codeNormalise = normalizeBarcode(code);
    if (!codeNormalise) { this.toast(t('barcodeInvalide')); return; }

    // ---- HORS LIGNE ----
    if (!Offline.estEnLigne()) {
      const entree = Offline.chargerProduitCache(codeNormalise);
      if (entree && Premium.fonctionsDebloquees()) {
        const produit = entree.produit;
        const analyse = Score.analyser(produit);
        this._afficherProduit(produit, analyse, pourComparateur, entree);
        return;
      }
      this.toast(Premium.fonctionsDebloquees() ? t('off.produitNonDisponible') : t('off.horsLigneGratuit'));
      return;
    }

    // ---- EN LIGNE ----
    this.chargement(true, t('rechercheProduit'));
    try {
      const produit = await Api.chargerProduit(codeNormalise);
      this.chargement(false);
      if (!produit) { this.afficherProduitIntrouvable(codeNormalise); return; }
      const analyse = Score.analyser(produit);
      if (Premium.fonctionsDebloquees()) Offline.sauvegarderProduit(produit);
      if (produit._origineRecherche === 'vitascan') this.toast(t('produitTrouveVitaScan'));
      else if (produit._origineRecherche === 'openfoodfacts_saved') this.toast(t('produitTrouveAjouteVitaScan'));
      else this.toast(t('produitTrouveOpenFoodFacts'));
      this._afficherProduit(produit, analyse, pourComparateur, null);
    } catch (e) {
      this.chargement(false);
      this.toast(t('verificationProduitImpossible'));
    }
  },

  /* ------------------------------------------------------------
     ÉCRAN "PRODUIT NON TROUVÉ" — CORRIGÉ.
     L'ancien code appelait des éléments absents du HTML
     (nontrouve-form-zone, nontrouve-ajouter) → crash null.
     On construit désormais tout le contenu de façon défensive
     dans #ecran-nontrouve, et product-search-vitascan.js vient
     compléter avec son moteur de recherche (via son observer).
     ------------------------------------------------------------ */
  afficherProduitIntrouvable(code) {
    const ecran = document.getElementById('ecran-nontrouve');
    if (!ecran) { this.toast(t('nonTrouve')); return; }

    // Titre de l'entête (si présent)
    const h2 = ecran.querySelector('.entete h2');
    if (h2) h2.textContent = t('nonTrouve');

    // Zone de contenu : on cible .carte-info, sinon on la crée
    let carte = ecran.querySelector('.carte-info');
    if (!carte) {
      carte = document.createElement('div');
      carte.className = 'carte-info';
      ecran.appendChild(carte);
    }

    // product-search-vitascan.js fournit son propre moteur de recherche
    // (branché sur #nontrouve-chercher). S'il est chargé, on ne construit
    // PAS notre formulaire natif pour éviter deux moteurs en double ;
    // sinon, on affiche notre formulaire de repli (nom + marque).
    const rechercheExterne = !!window.VitaScanCustomProducts;

    const codeSafe = this.echapperHTML(code);
    carte.innerHTML = `
      <p style="font-size:44px">🔍</p>
      <p><b id="nontrouve-code">${codeSafe}</b></p>
      <p id="nontrouve-aide" class="aide">${t('nonTrouveAide')}</p>

      <button id="nontrouve-chercher" class="btn principal">
        🔍 ${t('rechercherProduitIntrouvable')}
      </button>

      <button id="nontrouve-rescan" class="btn">📷 ${t('scanner')}</button>

      <div id="nontrouve-form-zone"></div>

      <a class="btn discret" href="https://world.openfoodfacts.org" target="_blank" rel="noopener">
        openfoodfacts.org ↗
      </a>`;

    if (rechercheExterne) {
      // Le module externe gère l'affichage via son observer + le bouton.
      // On masque juste notre zone de repli.
      const zoneRepli = document.getElementById('nontrouve-form-zone');
      if (zoneRepli) zoneRepli.style.display = 'none';
    } else {
      // Repli natif VitaScan (nom + marque) : le bouton ouvre/ferme le formulaire.
      this._lier('nontrouve-chercher', () => {
        const z = document.getElementById('nontrouve-form-zone');
        if (!z) return;
        z.style.display = (z.style.display === 'none' || !z.innerHTML) ? 'block' : 'none';
        if (z.style.display === 'block' && !z.innerHTML) this.renduFormulaireSoumissionProduit(code);
      });
    }

    // Bouton "revenir au scanner" (toujours disponible)
    this._lier('nontrouve-rescan', () => this.demarrerScan(c => this.chargerProduit(c)));

    this.ecran('nontrouve');
  },

  renduFormulaireSoumissionProduit(code) {
    const zone = document.getElementById('nontrouve-form-zone');
    if (!zone) return;
    zone.innerHTML = `
      <form id="form-recherche-introuvable" class="soumission-produit">
        <label class="champ-label"><span>${t('soumission.nom')}</span>
          <input id="recherche-produit-nom" class="champ" autocomplete="off"
            placeholder="${t('placeholderNomProduitIntrouvable')}">
        </label>
        <label class="champ-label"><span>${t('soumission.marque')}</span>
          <input id="recherche-produit-marque" class="champ" autocomplete="off"
            placeholder="${t('soumission.marque')}">
        </label>
        <button class="btn principal">${t('rechercherProduitIntrouvable')}</button>
        <p class="aide">${t('rechercheProduitIntrouvableAide')}</p>
      </form>`;

    const form = document.getElementById('form-recherche-introuvable');
    if (form) form.onsubmit = (e) => {
      e.preventDefault();
      this.lancerRechercheImagesProduit(code);
    };
  },

  async lancerRechercheImagesProduit(code) {
    const zone = document.getElementById('nontrouve-form-zone');
    if (!zone) return;
    const champNom = document.getElementById('recherche-produit-nom');
    const nom = champNom ? champNom.value.trim() : '';
    if (!nom) { this.toast(t('nomProduitRequis')); return; }

    zone.innerHTML = `<div class="recherche-progression"><b>${t('rechercheEtapeImages')}</b></div>`;
    try {
      const images = await Api.rechercherImagesProduit(nom);
      if (!images.length) {
        zone.innerHTML = `
          <div class="confirmation-soumission alerte">${t('aucuneImageProduit')}</div>
          <button id="recherche-retour-nom" class="btn">${t('modifierRecherche')}</button>`;
        this._lier('recherche-retour-nom', () => this.renduFormulaireSoumissionProduit(code));
        return;
      }
      this.renduImagesProduitIntrouvable(code, nom, images);
    } catch (e) {
      zone.innerHTML = `<div class="confirmation-soumission alerte">${t('rechercheProduitErreur')}</div>`;
    }
  },

  renduImagesProduitIntrouvable(code, nom, images) {
    const zone = document.getElementById('nontrouve-form-zone');
    if (!zone) return;
    zone.innerHTML = `
      <p class="aide">${t('selectionImageProduit')}</p>
      <div class="grille-images-produit"></div>
      <button id="recherche-autre-nom" class="btn">${t('modifierRecherche')}</button>`;

    const grille = zone.querySelector('.grille-images-produit');
    images.forEach((image, index) => {
      const btn = document.createElement('button');
      btn.className = 'image-produit-option';
      btn.type = 'button';
      btn.innerHTML = `
        <img src="${this.echapperHTML(image.thumbnail_url || image.image_url)}" alt="">
        <span><b>${this.echapperHTML(image.title)}</b><small>${this.echapperHTML(image.source_name)}</small></span>`;
      btn.onclick = () => this.renduConfirmationImageProduit(code, nom, images[index], images);
      grille.appendChild(btn);
    });
    this._lier('recherche-autre-nom', () => this.renduFormulaireSoumissionProduit(code));
  },

  renduConfirmationImageProduit(code, nom, image, images) {
    const zone = document.getElementById('nontrouve-form-zone');
    if (!zone) return;
    zone.innerHTML = `
      <div class="confirmation-image-produit">
        <p><b>${t('confirmerImageProduit')}</b></p>
        <img src="${this.echapperHTML(image.image_url)}" alt="">
        <p>${this.echapperHTML(nom)}</p>
        <p class="aide">${t('soumission.barcode')} : <b>${this.echapperHTML(code)}</b></p>
      </div>
      <button id="confirmer-image-produit" class="btn principal">${t('ouiBonProduit')}</button>
      <button id="changer-image-produit" class="btn">${t('nonChoisirAutreImage')}</button>`;

    this._lier('confirmer-image-produit', () => this.confirmerRechercheInternetProduit(code, nom, image));
    this._lier('changer-image-produit', () => this.renduImagesProduitIntrouvable(code, nom, images));
  },

  async confirmerRechercheInternetProduit(code, nom, image) {
    const zone = document.getElementById('nontrouve-form-zone');
    if (!zone) return;
    zone.innerHTML = `
      <div class="recherche-progression">
        <b id="recherche-intelligente-etape">${t('rechercheEtapeAnalyseImage')}</b>
        <p class="aide">${t('rechercheProduitPatience')}</p>
      </div>`;

    try {
      const resultat = await Api.enrichirProduitIntrouvable({
        barcode: code,
        searchedName: nom,
        selectedImage: image,
        onStep: (cle) => {
          const el = document.getElementById('recherche-intelligente-etape');
          if (el) el.textContent = t(cle);
        },
      });
      this.renduResultatRechercheInternetProduit(code, resultat);
    } catch (e) {
      zone.innerHTML = `<div class="confirmation-soumission alerte">${t('rechercheProduitErreur')}</div>`;
    }
  },

  renduResultatRechercheInternetProduit(code, resultat) {
    const zone = document.getElementById('nontrouve-form-zone');
    if (!zone) return;
    if (resultat.status === 'validated') {
      zone.innerHTML = `
        <div class="confirmation-soumission">${t('produitAjouteVitaScanSucces')}</div>
        <p class="aide">${t('confidenceScore')} : ${this.echapperHTML(resultat.confidence_score)}/100</p>
        <button id="ouvrir-produit-ajoute" class="btn principal">${t('voirProduit')}</button>`;
      this._lier('ouvrir-produit-ajoute', () => this.chargerProduit(code));
      return;
    }

    if (resultat.status === 'needs_review') {
      zone.innerHTML = `
        <div class="confirmation-soumission">${t('produitEnvoyeVerification')}</div>
        <p class="aide">${t('confidenceScore')} : ${this.echapperHTML(resultat.confidence_score)}/100</p>
        <p class="aide">${t('sourcesAnalysees')} : ${(resultat.sources || []).length}</p>`;
      return;
    }

    zone.innerHTML = `<div class="confirmation-soumission alerte">${t('infosFiablesIntrouvables')}</div>`;
  },

  _afficherProduit(produit, analyse, pourComparateur, entreeCache) {
    if (pourComparateur) {
      this.comparateur[pourComparateur] = { produit, analyse };
      this.ecran('comparer');
      return;
    }
    this.produit = this.produitScanne = produit;
    this.analyse = this.analyseScanne = analyse;
    this._alternativesCache = entreeCache ? entreeCache.alternatives : null;
    Store.ajouterHistorique(produit, analyse);
    const nouveauxBadges = Store.verifierBadges();
    this.renduProduit(produit, analyse);
    this.ecran('produit');
    for (const b of nouveauxBadges) this.toast(b.icone + ' Badge : ' + t('badgesNoms.' + b.id));
  },

  async rechercherNom(texte) {
    if (!texte) return;
    if (!Offline.estEnLigne()) { this.toast(t('off.horsLigneGratuit')); return; }
    this.chargement(true);
    try {
      const resultats = await Api.rechercherParNom(texte);
      this.chargement(false);
      const zone = document.getElementById('resultats-nom');
      if (!zone) return;
      zone.innerHTML = '';
      for (const p of resultats.slice(0, 12)) {
        const a = Score.analyser(p);
        zone.appendChild(this.ligneProduit(p, a, () => this.chargerProduit(p.code)));
      }
    } catch (e) {
      this.chargement(false);
      this.toast(t('erreurReseau'));
    }
  },

  /* ---------- Composants ---------- */
  pastilleScore(analyse, grande) {
    if (!analyse || !analyse.notable) {
      return `<span class="score-pastille${grande ? ' grande' : ''} score-inconnu" aria-label="${this.echapperHTML(t('noteIndisponible'))}">—</span>`;
    }
    return `<span class="score-pastille${grande ? ' grande' : ''}" style="background:${analyse.bande.couleur}">${analyse.score}</span>`;
  },

  ligneProduit(produit, analyse, action) {
    const el = document.createElement('button');
    el.className = 'ligne-produit';
    el.innerHTML = `
      ${produit.imagePetite ? `<img src="${this.echapperHTML(produit.imagePetite)}" alt="" loading="lazy">` : '<span class="img-vide">🛒</span>'}
      <span class="ligne-infos"><b>${this.echapperHTML(produit.nom)}</b><small>${this.echapperHTML(produit.marque || '')}</small></span>
      ${this.pastilleScore(analyse)}`;
    el.onclick = action;
    return el;
  },

  cercleScore(analyse) {
    if (!analyse || !analyse.notable) {
      return `<div class="cercle-score cercle-score-inconnu" aria-label="${this.echapperHTML(t('noteIndisponible'))}">
        <div class="cercle-texte"><b>—</b><small>/100</small></div>
      </div>`;
    }
    const r = 52, c = 2 * Math.PI * r;
    return `
      <div class="cercle-score">
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="${r}" class="cercle-fond"/>
          <circle cx="60" cy="60" r="${r}" class="cercle-valeur"
            style="stroke:${analyse.bande.couleur};stroke-dasharray:${c};stroke-dashoffset:${c * (1 - analyse.score / 100)}"/>
        </svg>
        <div class="cercle-texte"><b>${analyse.score}</b><small>/100</small></div>
      </div>`;
  },

  /* ---------- Nutri-Score / Eco-Score (données officielles OFF) ---------- */
  blocScoresOfficiels(produit) {
    const ns = (produit.nutriscore || '').toString().trim().toLowerCase();
    const es = (produit.ecoscore || '').toString().trim().toLowerCase();
    const nova = produit.nova || null;

    const badgeLettre = (valeur, prefixe) => {
      const ok = /^[a-e]$/.test(valeur);
      if (!ok) return `<span class="vts-score-off-badge vide">—</span>`;
      return `<span class="vts-score-off-badge ${prefixe}-${valeur}">${valeur.toUpperCase()}</span>`;
    };

    const novaBadge = nova
      ? `<span class="vts-score-off-badge nova-${nova}" style="background:${['','#0e8a5f','#7cb342','#f6a323','#d94141'][nova] || '#9e9e9e'}">${nova}</span>`
      : `<span class="vts-score-off-badge vide">—</span>`;

    return `
      <div class="vts-scores-officiels">
        <div class="vts-score-off">
          <span class="vts-score-off-label">Nutri-Score</span>
          ${badgeLettre(ns, 'ns')}
          <span class="vts-score-off-sous">${/^[a-e]$/.test(ns) ? '' : t('nonDisponibleCourt')}</span>
        </div>
        <div class="vts-score-off">
          <span class="vts-score-off-label">Eco-Score</span>
          ${badgeLettre(es, 'es')}
          <span class="vts-score-off-sous">${/^[a-e]$/.test(es) ? '' : t('nonDisponibleCourt')}</span>
        </div>
        <div class="vts-score-off">
          <span class="vts-score-off-label">NOVA</span>
          ${novaBadge}
          <span class="vts-score-off-sous">${nova ? t('nova.' + nova) : t('nonDisponibleCourt')}</span>
        </div>
      </div>`;
  },

  /* ---------- Détail de la note VitaScan ---------- */
  blocDetailNote(analyse) {
    if (!analyse || !analyse.detail) return '';
    const d = analyse.detail;
    // [clé detail, libellé i18n, max points]
    const lignes = [
      ['nutrition', t('detailNote.nutrition'), CONFIG.score ? 55 : 55],
      ['additifs', t('detailNote.additifs'), 20],
      ['transformation', t('detailNote.transformation'), 15],
      ['simplicite', t('detailNote.simplicite'), 10],
    ];
    const couleur = (ratio) =>
      ratio >= 0.75 ? '#0e8a5f' : ratio >= 0.5 ? '#7cb342' : ratio >= 0.3 ? '#f6a323' : '#d94141';

    const corps = lignes.map(([cle, nom, max]) => {
      const valeur = d[cle];
      if (valeur === undefined || valeur === null || isNaN(valeur)) return '';
      const arrondi = Math.round(valeur);
      const ratio = Math.max(0, Math.min(1, valeur / max));
      return `
        <div class="vts-detail-ligne">
          <span class="vts-detail-nom">${nom}</span>
          <span class="vts-detail-val">${arrondi} / ${max}</span>
          <div class="vts-detail-barre">
            <div class="vts-detail-remplissage" style="width:${Math.round(ratio * 100)}%;background:${couleur(ratio)}"></div>
          </div>
        </div>`;
    }).join('');

    if (!corps) return '';
    return `
      <div class="section vts-detail-note">
        <h3>${t('detailNote.titre')}</h3>
        ${corps}
        <p class="aide">${t('detailNote.explication')}</p>
      </div>`;
  },

  /* ============================================================
     FICHE PRODUIT
     ============================================================ */
  renduProduit(produit, analyse) {
    const zone = document.getElementById('produit-contenu');
    if (!zone) return;
    const favori = Store.estFavori(produit.code);
    const horsLigneDispo = Offline.produitDisponible(produit.code);
    const esc = (v) => this.echapperHTML(v);

    const nutriments = analyse.nutriments
      .filter(n => n.valeur !== null)
      .map(n => {
        const couleurs = ['#0e8a5f', '#7cb342', '#f6a323', '#d94141'];
        const libelle = n.niveau === null ? '—'
          : t('niveauxNut.' + (['bon', 'ok', 'moyen', 'mauvais'][n.niveau]) + (n.sens === 'plus' ? 'Plus' : ''));
        return `<div class="nut-ligne">
          <span class="nut-point" style="background:${n.niveau === null ? '#bbb' : couleurs[n.niveau]}"></span>
          <span class="nut-nom">${t('nutrimentsNoms.' + n.id)}</span>
          <span class="nut-val">${(Math.round(n.valeur * 10) / 10) + ' ' + esc(n.unite)}</span>
          <span class="nut-label">${libelle}</span>
        </div>`;
      }).join('');

    const additifs = !analyse.completude.compositionConnue
      ? `<p class="aide">${t('additifsNonRenseignes')}</p>`
      : analyse.additifs.length
      ? analyse.additifs.map(a => `<div class="additif" style="border-color:${CONFIG.niveauxAdditifs[a.niveau].couleur}">
          <b>${esc(a.code.toUpperCase())}</b> ${esc(a.nom)}
          <span style="color:${CONFIG.niveauxAdditifs[a.niveau].couleur}">${t('niveauxAdditifs.' + a.niveau)}</span>
        </div>`).join('')
      : `<p class="ok">${t('aucunAdditif')}</p>`;

    const allergenes = produit.allergenes.length
      ? produit.allergenes.map(tag => esc(CONFIG.allergenes[tag] || tag.replace('en:', ''))).join(' · ')
      : t('aucunAllergene');

    zone.innerHTML = `
      <div class="produit-entete">
        ${produit.image ? `<img src="${esc(produit.image)}" alt="" class="produit-photo">` : '<div class="produit-photo vide">🛒</div>'}
        <div class="produit-titre">
          <h2>${esc(produit.nom)}</h2>
          <p>${esc(produit.marque)}${produit.quantite ? ' · ' + esc(produit.quantite) : ''}</p>
          ${horsLigneDispo ? `<span class="badge-horsligne">📴 ${t('off.produitDisponible')}</span>` : ''}
          <button id="btn-favori" class="btn-lien">${favori ? t('retirerFavori') : t('ajouterFavori')}</button>
        </div>
      </div>

      <div class="score-bloc" style="border-color:${analyse.bande.couleur}">
        ${this.cercleScore(analyse)}
        <div class="score-infos">
          <b style="color:${analyse.bande.couleur}">${analyse.notable ? t('bandes.' + analyse.bande.id) : t('noteIndisponible')}</b>
          <p>${esc(analyse.explication)}</p>
          <p class="aide">${t('completudeDonnees')} : ${analyse.completude.pourcentage}%</p>
        </div>
      </div>

      ${this.blocScoresOfficiels(produit)}

      ${analyse.alertes.length ? `<div class="alerte-prefs">⚠️ ${t('alertePref')} : ${analyse.alertes.map(esc).join(' · ')}</div>` : ''}
      ${Profil.prefs.diabeteLeger ? `<div class="note-medicale">${t('disclaimerDiabete')}</div>` : ''}

      <div class="deux-colonnes">
        <div class="carte-liste positive">
          <h3>✅ ${t('pointsPositifs')}</h3>
          ${analyse.positifs.map(p => '<div>• ' + esc(p) + '</div>').join('') || '<div>—</div>'}
        </div>
        <div class="carte-liste negative">
          <h3>❌ ${t('pointsNegatifs')}</h3>
          ${analyse.negatifs.map(n => '<div>• ' + esc(n) + '</div>').join('') || '<div>—</div>'}
        </div>
      </div>

      ${this.blocDetailNote(analyse)}

      <button id="btn-alternatives" class="btn principal" ${analyse.notable ? '' : 'disabled'}>${analyse.notable ? t('voirAlternatives') : t('alternativesIndisponibles')}</button>
      <button id="btn-liste" class="btn">${t('listes.ajouter')}${Premium.fonctionsDebloquees() ? '' : ' ⭐'}</button>

      <div class="section"><h3>${t('nutriments')}</h3>${nutriments}</div>

      <div class="section">
        <h3>${t('transformation')}</h3>
        <p class="nova nova-${produit.nova || 0}">${produit.nova ? 'NOVA ' + produit.nova + ' — ' : ''}${t('nova.' + (produit.nova || 'inconnu'))}</p>
      </div>

      <div class="section"><h3>${t('additifs')} (${analyse.additifs.length})</h3>${additifs}
        <p class="aide">${t('legal.additifsNote')}</p></div>
      <div class="section"><h3>${t('allergenes')}</h3><p>${allergenes}</p></div>
      ${produit.ingredientsTexte ? `<div class="section"><h3>${t('ingredients')}</h3><p class="ingredients">${esc(produit.ingredientsTexte)}</p></div>` : ''}
      <p class="aide">${t('legal.scoreOriginal')}</p>
      <p class="aide">${t('param.transparenceDonnees')} ${t('avertissementMedical')}</p>
      <p class="aide">${t('legal.sourceDonneesHTML')}</p>`;

    this._lier('btn-favori', () => {
      const r = Store.basculerFavori(produit, analyse);
      if (r.limiteAtteinte) { Premium.afficherPaywall('favoris'); return; }
      this._texte('btn-favori', r.estFavori ? t('retirerFavori') : t('ajouterFavori'));
    });
    this._lier('btn-alternatives', () => this.renduAlternatives());
    this._lier('btn-liste', () => {
      if (!Premium.fonctionsDebloquees()) { Premium.afficherPaywall('listes'); return; }
      this.choisirListePour(produit, analyse);
    });
  },

  /* ============================================================
     ALTERNATIVES
     ============================================================ */
  async renduAlternatives() {
    const produit = this.produitScanne, analyse = this.analyseScanne;
    this.ecran('alternatives');
    const zone = document.getElementById('alternatives-contenu');
    if (!zone) return;
    if (!analyse || !analyse.notable) {
      zone.innerHTML = `<div class="carte-info">${t('alternativesIndisponibles')}</div>`;
      return;
    }
    const esc = (v) => this.echapperHTML(v);
    zone.innerHTML = `<p class="attente">🔎 ${t('rechercheAlternatives')}</p>`;

    Profil.stats.alternativesVues++;
    const badges = Store.verifierBadges();
    Store.sauver();

    try {
      let candidats;
      if (!Offline.estEnLigne()) {
        candidats = (Premium.fonctionsDebloquees() && this._alternativesCache) ? this._alternativesCache : [];
      } else {
        candidats = await Api.chercherMemeCategorie(produit);
      }
      let alternatives = Score.choisirAlternatives(produit, analyse, candidats);

      if (Offline.estEnLigne() && Premium.fonctionsDebloquees() && alternatives.length) {
        Offline.sauvegarderProduit(produit, alternatives.map(a => a.produit));
      }

      const limite = Premium.fonctionsDebloquees() ? CONFIG.alternatives.nombre : 3;
      const tronque = alternatives.length > limite;
      alternatives = alternatives.slice(0, limite);

      if (!alternatives.length) {
        zone.innerHTML = `<div class="carte-info">🌟 ${t('aucuneAlternative')}</div>
          <p class="aide">${t('dispoVariable')}</p>`;
        return;
      }

      zone.innerHTML = `
        <div class="alt-reference">
          <span>${t('produitScanne')} :</span>
          <b>${esc(produit.nom)}</b> ${this.pastilleScore(analyse)}
        </div>
        ${alternatives.map((alt, i) => `
        <div class="carte-alt" data-i="${i}">
          <div class="carte-alt-haut">
            ${alt.produit.imagePetite ? `<img src="${esc(alt.produit.imagePetite)}" alt="" loading="lazy">` : '<span class="img-vide">🛒</span>'}
            <div class="carte-alt-titre">
              <b>${esc(alt.produit.nom)}</b>
              <small>${esc(alt.produit.marque || '')}</small>
            </div>
            ${this.pastilleScore(alt.analyse, true)}
          </div>
          <div class="carte-alt-raisons">
            <span>${t('pourquoiMieux')}</span>
            ${alt.raisons.map(r => `<span class="raison">✔ ${esc(r)}</span>`).join('')}
          </div>
          <div class="carte-alt-compare">${this.miniComparaison(produit, alt.produit)}</div>
        </div>`).join('')}
        ${tronque && !Premium.fonctionsDebloquees() ? `
          <button id="alt-premium" class="btn">⭐ ${t('prem.decouvrirPremium')}</button>` : ''}
        <p class="aide">${t('dispoVariable')}</p>
        <p class="aide">${t('legal.classement')}</p>`;

      zone.querySelectorAll('.carte-alt').forEach(carte => {
        carte.onclick = () => {
          const alt = alternatives[carte.dataset.i];
          this.produit = alt.produit; this.analyse = alt.analyse;
          this.renduProduit(alt.produit, alt.analyse);
          this.ecran('produit');
        };
      });
      this._lier('alt-premium', () => this.ecran('premium'));
      for (const b of badges) this.toast(b.icone + ' Badge : ' + t('badgesNoms.' + b.id));
    } catch (e) {
      zone.innerHTML = `<div class="carte-info">${t('erreurReseau')}</div>`;
    }
  },

  miniComparaison(pRef, pAlt) {
    const lignes = [['sucre', 'sugars_100g', 'g'], ['fibres', 'fiber_100g', 'g'], ['sel', 'salt_100g', 'g']];
    const fmt = v => (v === undefined || isNaN(v)) ? '?' : (Math.round(v * 10) / 10);
    return `<table><tr><th></th><th>${t('produitScanne')}</th><th>→</th><th>Alt.</th></tr>` +
      lignes.map(([id, cle, u]) => {
        const a = pRef.nutriments[cle], b = pAlt.nutriments[cle];
        const mieux = (id === 'fibres') ? b > a : b < a;
        return `<tr><td>${t('nutrimentsNoms.' + id)}</td><td>${fmt(a)} ${u}</td><td></td>
          <td class="${mieux ? 'mieux' : ''}">${fmt(b)} ${u}</td></tr>`;
      }).join('') +
      `<tr><td>${t('additifs')}</td><td>${pRef.additifs.length}</td><td></td>
       <td class="${pAlt.additifs.length < pRef.additifs.length ? 'mieux' : ''}">${pAlt.additifs.length}</td></tr></table>`;
  },

  /* ============================================================
     PRÉFÉRENCES
     ============================================================ */
  renduPrefs() {
    this._texte('prefs-info', t('prefsInfo'));
    this.renduPrefsDans(document.getElementById('prefs-contenu'));
  },

  renduPrefsDans(zone) {
    if (!zone) return;
    zone.innerHTML = '';
    let groupeActuel = '';
    for (const pref of CONFIG.preferences) {
      if (pref.groupe !== groupeActuel) {
        groupeActuel = pref.groupe;
        const titre = document.createElement('h3');
        titre.textContent = t('groupesPrefs.' + pref.groupe);
        zone.appendChild(titre);
      }
      const el = document.createElement('label');
      el.className = 'pref' + (Profil.prefs[pref.id] ? ' actif' : '');
      el.innerHTML = `<span>${pref.icone} ${t('prefs.' + pref.id)}</span><input type="checkbox" ${Profil.prefs[pref.id] ? 'checked' : ''}>`;
      el.querySelector('input').onchange = (e) => {
        Profil.prefs[pref.id] = e.target.checked;
        if (!e.target.checked) delete Profil.prefs[pref.id];
        Store.sauver();
        el.classList.toggle('actif', e.target.checked);
        if (pref.id === 'diabeteLeger' && e.target.checked) this.toast(t('disclaimerDiabete'));
      };
      zone.appendChild(el);
    }
    const note = document.createElement('p');
    note.className = 'aide';
    note.textContent = t('avertissementMedical');
    zone.appendChild(note);
  },

  /* ============================================================
     COMPARATEUR
     ============================================================ */
  renduComparateur() {
    const zone = document.getElementById('comparer-contenu');
    if (!zone) return;
    this._texte('titre-comparer', '⚖️ ' + t('comparerTitre'));
    const esc = (v) => this.echapperHTML(v);
    const slot = (lettre) => {
      const s = this.comparateur[lettre];
      if (!s) return `<div class="slot vide" data-slot="${lettre}">
          <b>${t('produit' + lettre)}</b>
          <button class="btn petit" data-scan="${lettre}">📷 ${t('scanner')}</button>
          <form data-form="${lettre}"><input inputmode="numeric" placeholder="${t('codeManuel')}"><button class="btn petit">OK</button></form>
        </div>`;
      return `<div class="slot" data-slot="${lettre}">
          <b>${t('produit' + lettre)}</b>
          ${s.produit.imagePetite ? `<img src="${esc(s.produit.imagePetite)}" alt="">` : '<span class="img-vide">🛒</span>'}
          <small>${esc(s.produit.nom)}</small>
          ${this.pastilleScore(s.analyse, true)}
          <button class="btn-lien" data-retirer="${lettre}">✕</button>
        </div>`;
    };

    let resultat = '';
    const { A, B } = this.comparateur;
    if (A && B) {
      const comp = Score.comparer(A.produit, A.analyse, B.produit, B.analyse);
      const gagnant = comp.gagnant ? this.comparateur[comp.gagnant] : null;
      resultat = `
        <div class="compare-tableau">${this.tableauComparaison(A, B)}</div>
        <div class="compare-conclusion" style="border-color:${gagnant ? gagnant.analyse.bande.couleur : '#999'}">
          ${!comp.comparable
            ? t('comparaisonIndisponible')
            : gagnant
            ? `🏆 <b>${t('recommande')} : ${esc(gagnant.produit.nom)}</b><br>${comp.raisons.map(r => '✔ ' + esc(r)).join(' · ')}`
            : t('egalite')}
        </div>`;
      if (!this._comparaisonComptee) {
        Profil.stats.comparaisons++;
        this._comparaisonComptee = true;
        const badges = Store.verifierBadges();
        Store.sauver();
        for (const b of badges) this.toast(b.icone + ' Badge : ' + t('badgesNoms.' + b.id));
      }
    } else {
      this._comparaisonComptee = false;
    }

    zone.innerHTML = `<div class="slots">${slot('A')}<span class="vs">${t('vs')}</span>${slot('B')}</div>` + resultat;

    zone.querySelectorAll('[data-scan]').forEach(b => {
      b.onclick = () => this.demarrerScan(code => this.chargerProduit(code, b.dataset.scan));
    });
    zone.querySelectorAll('[data-form]').forEach(f => {
      f.onsubmit = (e) => {
        e.preventDefault();
        const code = f.querySelector('input').value.trim();
        if (code) this.chargerProduit(code, f.dataset.form);
      };
    });
    zone.querySelectorAll('[data-retirer]').forEach(b => {
      b.onclick = () => { this.comparateur[b.dataset.retirer] = null; this.renduComparateur(); };
    });
  },

  tableauComparaison(A, B) {
    const lignes = [
      ['sucre', 'sugars_100g'], ['sel', 'salt_100g'], ['satures', 'saturated-fat_100g'],
      ['fibres', 'fiber_100g'], ['proteines', 'proteins_100g'], ['calories', 'energy-kcal_100g'],
    ];
    const fmt = v => (v === undefined || isNaN(v)) ? '?' : Math.round(v * 10) / 10;
    return `<table>
      <tr><th></th><th>A</th><th>B</th></tr>
      <tr><td>Score</td>
        <td style="color:${A.analyse.bande.couleur}"><b>${A.analyse.notable ? A.analyse.score : '—'}</b></td>
        <td style="color:${B.analyse.bande.couleur}"><b>${B.analyse.notable ? B.analyse.score : '—'}</b></td></tr>
      ${lignes.map(([id, cle]) => {
        const a = A.produit.nutriments[cle], b = B.produit.nutriments[cle];
        const plusEstMieux = (id === 'fibres' || id === 'proteines');
        const mieuxA = plusEstMieux ? a > b : a < b;
        return `<tr><td>${t('nutrimentsNoms.' + id)}</td>
          <td class="${mieuxA && a !== b ? 'mieux' : ''}">${fmt(a)}</td>
          <td class="${!mieuxA && a !== b ? 'mieux' : ''}">${fmt(b)}</td></tr>`;
      }).join('')}
      <tr><td>${t('additifs')}</td>
        <td class="${A.produit.additifs.length < B.produit.additifs.length ? 'mieux' : ''}">${A.produit.additifs.length}</td>
        <td class="${B.produit.additifs.length < A.produit.additifs.length ? 'mieux' : ''}">${B.produit.additifs.length}</td></tr>
    </table>`;
  },

  /* ============================================================
     HISTORIQUE
     ============================================================ */
  renduHistorique() {
    const zone = document.getElementById('historique-contenu');
    if (!zone) return;
    this._texte('titre-historique', '🕘 ' + t('historique'));
    const h = Profil.historique;
    const premium = Premium.fonctionsDebloquees();
    const esc = (v) => this.echapperHTML(v);

    const notes = h.filter(x => Number.isFinite(x.score));
    const scoreMoyen = notes.length ? Math.round(notes.reduce((s, x) => s + x.score, 0) / notes.length) : '—';
    const bons = notes.filter(x => x.score >= 60).length;
    const mauvais = notes.filter(x => x.score < 40).length;

    const filtres = ['tous', ...CONFIG.bandes.map(b => b.id), 'favoris'];
    const nomFiltre = (f) => f === 'tous' ? t('histo.filtres.tous') : (f === 'favoris' ? t('histo.filtres.favoris') : t('bandes.' + f));

    zone.innerHTML = `
      <div class="stats-grille">
        <div><b>${Profil.stats.scans}</b><small>${t('histo.scannes')}</small></div>
        <div><b>${scoreMoyen}</b><small>${t('histo.scoreMoyen')}</small></div>
        <div><b>${bons}</b><small>${t('histo.bonsChoix')}</small></div>
        <div><b>${mauvais}</b><small>${t('histo.aLimiter')}</small></div>
      </div>
      <div class="filtres-histo">
        ${filtres.map(f => `<button class="filtre${this.filtreHisto === f ? ' actif' : ''}" data-filtre="${f}">${nomFiltre(f)}</button>`).join('')}
      </div>
      <div class="ligne-form">
        <input id="histo-recherche" type="search" class="champ" placeholder="${t('histo.rechercher')}"
          value="${premium ? esc(this.rechercheHisto) : ''}" ${premium ? '' : 'readonly'}>
        ${premium ? '' : '<button id="histo-recherche-lock" class="btn carre">⭐</button>'}
      </div>
      <div id="histo-liste" class="liste"></div>
      ${!premium && h.length >= CONFIG.premium.historiqueGratuit ? `
        <div class="carte-suggestion">
          <p>${t('histo.limiteGratuite')}</p>
          <button id="histo-premium" class="btn petit principal">${t('prem.decouvrirPremium')}</button>
        </div>` : ''}
      ${h.length ? `<button id="btn-vider-histo" class="btn danger">${t('viderHistorique')}</button>` : `<p class="aide">${t('historiqueVide')}</p>`}`;

    this._remplirHistoListe();

    zone.querySelectorAll('[data-filtre]').forEach(b => b.onclick = () => {
      this.filtreHisto = b.dataset.filtre;
      this.renduHistorique();
    });
    const champ = document.getElementById('histo-recherche');
    if (premium && champ) {
      // on ne rafraîchit que la liste : le champ (et son curseur) reste intact
      champ.oninput = () => { this.rechercheHisto = champ.value; this._remplirHistoListe(); };
    } else if (champ) {
      champ.onclick = () => Premium.afficherPaywall('recherche');
      this._lier('histo-recherche-lock', () => Premium.afficherPaywall('recherche'));
    }
    this._lier('histo-premium', () => this.ecran('premium'));
    this._lier('btn-vider-histo', async () => {
      const ok = await Modal.confirm(t('viderHistorique'), t('confirmations.viderHistorique'),
        { okTexte: t('viderHistorique'), danger: true });
      if (ok) { Profil.historique = []; Store.sauver(); this.renduHistorique(); }
    });
  },

  _filtrerHistorique() {
    const h = Profil.historique;
    let liste = h;
    if (this.filtreHisto === 'favoris') liste = h.filter(x => Store.estFavori(x.code));
    else if (this.filtreHisto !== 'tous') liste = h.filter(x => x.bande === this.filtreHisto);
    if (Premium.fonctionsDebloquees() && this.rechercheHisto) {
      const q = this.rechercheHisto.toLowerCase();
      liste = liste.filter(x => (x.nom + ' ' + x.marque).toLowerCase().includes(q));
    }
    return liste;
  },

  _remplirHistoListe() {
    const listeZone = document.getElementById('histo-liste');
    if (!listeZone) return;
    const esc = (v) => this.echapperHTML(v);
    listeZone.innerHTML = '';
    for (const x of this._filtrerHistorique()) {
      const el = document.createElement('button');
      el.className = 'ligne-produit';
      el.innerHTML = `
        ${x.image ? `<img src="${esc(x.image)}" alt="" loading="lazy">` : '<span class="img-vide">🛒</span>'}
        <span class="ligne-infos"><b>${esc(x.nom)}</b>
          <small>${esc(x.marque || '')} · ${esc(x.date)}${Offline.produitDisponible(x.code) ? ' · 📴' : ''}</small></span>
        <span class="score-pastille${Number.isFinite(x.score) ? '' : ' score-inconnu'}" style="background:${(CONFIG.bandes.find(b => b.id === x.bande) || {}).couleur || '#70817b'}">${Number.isFinite(x.score) ? x.score : '—'}</span>`;
      el.onclick = () => this.chargerProduit(x.code);
      listeZone.appendChild(el);
    }
  },

  /* ============================================================
     LISTES PERSONNALISÉES (Premium)
     ============================================================ */
  renduListes() {
    const zone = document.getElementById('listes-contenu');
    if (!zone) return;
    this._texte('titre-listes', '📋 ' + t('listes.titre'));
    const esc = (v) => this.echapperHTML(v);
    if (!Premium.fonctionsDebloquees()) {
      zone.innerHTML = `<div class="carte-info"><p>⭐</p><p>${t('prem.listesPremium')}</p>
        <button id="listes-premium" class="btn principal">${t('prem.decouvrirPremium')}</button></div>`;
      this._lier('listes-premium', () => this.ecran('premium'));
      return;
    }
    zone.innerHTML = `
      <form id="form-liste" class="ligne-form">
        <input id="champ-liste" class="champ" placeholder="${t('listes.nomListe')}" maxlength="40">
        <button class="btn carre">＋</button>
      </form>
      <p class="aide">${t('listes.exemples')}</p>
      <div id="listes-zone" class="liste"></div>
      ${Profil.listes.length ? '' : `<p class="aide">${t('listes.vide')}</p>`}`;

    const form = document.getElementById('form-liste');
    if (form) form.onsubmit = (e) => {
      e.preventDefault();
      const nom = document.getElementById('champ-liste').value.trim();
      if (!nom) return;
      Store.creerListe(nom);
      this.toast('✔ ' + t('listes.creee'));
      this.renduListes();
    };

    const zoneListes = document.getElementById('listes-zone');
    for (const liste of Profil.listes) {
      const bloc = document.createElement('div');
      bloc.className = 'section';
      bloc.innerHTML = `<div class="entete-liste"><h3>${esc(liste.nom)} (${liste.produits.length})</h3>
        <button class="btn-lien" data-suppr="${esc(liste.id)}">✕</button></div>`;
      for (const p of liste.produits) {
        const ligne = document.createElement('div');
        ligne.className = 'ligne-produit';
        ligne.innerHTML = `
          ${p.image ? `<img src="${esc(p.image)}" alt="">` : '<span class="img-vide">🛒</span>'}
          <span class="ligne-infos"><b>${esc(p.nom)}</b><small>${esc(p.marque || '')}</small></span>
          <span class="score-pastille${Number.isFinite(p.score) ? '' : ' score-inconnu'}" style="background:${(CONFIG.bandes.find(b => b.id === p.bande) || {}).couleur || '#70817b'}">${Number.isFinite(p.score) ? p.score : '—'}</span>
          <button class="btn-lien" data-retirer="${esc(liste.id)}|${esc(p.code)}">✕</button>`;
        ligne.querySelector('[data-retirer]').onclick = (e) => {
          e.stopPropagation();
          Store.retirerDeListe(liste.id, p.code);
          this.renduListes();
        };
        bloc.appendChild(ligne);
      }
      bloc.querySelector('[data-suppr]').onclick = async () => {
        const ok = await Modal.confirm(t('listes.titre'), t('confirmations.supprimerListe'),
          { okTexte: t('supprimer'), danger: true });
        if (ok) { Store.supprimerListe(liste.id); this.renduListes(); }
      };
      zoneListes.appendChild(bloc);
    }
  },

  async choisirListePour(produit, analyse) {
    if (!Profil.listes.length) {
      const nom = await Modal.prompt(t('listes.titre'), t('listes.nomListe'),
        { placeholder: t('listes.nomListe'), okTexte: t('listes.creerEtAjouter'), maxlength: 40 });
      if (!nom) return;
      const liste = Store.creerListe(nom.trim());
      Store.ajouterAListe(liste.id, produit, analyse);
      this.toast('✔ ' + t('listes.ajoute'));
      return;
    }
    // Choix d'une liste existante via modale à boutons
    this._modaleChoisirListe(produit, analyse);
  },

  _modaleChoisirListe(produit, analyse) {
    const esc = (v) => this.echapperHTML(v);
    const zone = Modal._assurerZone();
    const boutons = Profil.listes.map((l, i) =>
      `<button class="vts-modal-btn discret vts-liste-choix" data-liste="${esc(l.id)}" type="button" style="width:100%;justify-content:flex-start;text-align:left;margin-bottom:8px">
        ${esc(l.nom)} <small style="opacity:.6">(${l.produits.length})</small>
      </button>`).join('');
    zone.innerHTML = `
      <div class="vts-modal" role="dialog" aria-modal="true">
        <button class="vts-modal-x" type="button" aria-label="Fermer">✕</button>
        <h3 class="vts-modal-titre">${t('listes.choisirListe')}</h3>
        <div style="max-height:50vh;overflow:auto">${boutons}</div>
        <button class="vts-modal-btn principal vts-liste-nouvelle" type="button" style="width:100%;margin-top:6px">＋ ${t('listes.nouvelle')}</button>
      </div>`;
    requestAnimationFrame(() => zone.classList.add('ouvert'));
    zone.onclick = (e) => { if (e.target === zone) Modal._fermer(); };
    zone.querySelector('.vts-modal-x').onclick = () => Modal._fermer();
    zone.querySelectorAll('.vts-liste-choix').forEach(b => b.onclick = () => {
      Store.ajouterAListe(b.dataset.liste, produit, analyse);
      Modal._fermer();
      this.toast('✔ ' + t('listes.ajoute'));
    });
    zone.querySelector('.vts-liste-nouvelle').onclick = async () => {
      Modal._fermer();
      const nom = await Modal.prompt(t('listes.titre'), t('listes.nomListe'),
        { placeholder: t('listes.nomListe'), okTexte: t('listes.creerEtAjouter'), maxlength: 40 });
      if (!nom) return;
      const liste = Store.creerListe(nom.trim());
      Store.ajouterAListe(liste.id, produit, analyse);
      this.toast('✔ ' + t('listes.ajoute'));
    };
  },

  /* ============================================================
     PREMIUM
     ============================================================ */
  renduPremium() {
    const zone = document.getElementById('premium-contenu');
    if (!zone) return;
    // Version gratuite App Store : pas d'écran Premium (aucune entrée n'y mène,
    // mais on protège le cas où l'écran serait atteint autrement).
    if (Premium.premiumMasque()) { this.ecran(this.ecranPrecedent || 'accueil'); return; }
    const u = Profil.utilisateur;
    const esc = (v) => this.echapperHTML(v);
    const avantages = (I18N[Profil.langue] || I18N.fr).prem.avantages;
    if (Premium.estPremium()) {
      zone.innerHTML = `
        <div class="carte-premium">
          <span class="badge-premium">⭐ ${t('acc.statutPremium')}</span>
          <h2>${t('prem.premiumTitre')}</h2>
          <p class="ok">${t('prem.premiumActif')}</p>
          <p class="aide">${t('prem.premiumExpireLe')} ${esc(u.premiumExpireLe)}</p>
          <div class="avantages">${avantages.map(a => '<div>✔ ' + esc(a) + '</div>').join('')}</div>
        </div>`;
      return;
    }
    zone.innerHTML = `
      <div class="carte-premium">
        <h2>⭐ ${t('prem.premiumTitre')}</h2>
        <p class="prix">${t('prem.premiumPrix')}</p>
        <p>${t('prem.premiumIntro')}</p>
        <div class="avantages">${avantages.map(a => '<div>✔ ' + esc(a) + '</div>').join('')}</div>
        <button id="premium-acheter" class="btn principal grand">${t('prem.passerPremium')}</button>
        <button id="premium-plustard" class="btn discret">${t('prem.pasMaintenant')}</button>
        <p class="aide">${t('prem.premiumIndependant')}</p>
        <p class="aide texte-legal">${t('legal.infosLegales')}</p>
      </div>`;
    this._lier('premium-acheter', () => Premium.acheter());
    this._lier('premium-plustard', () => this.ecran(this.ecranPrecedent || 'accueil'));
  },

  /* ============================================================
     MODE HORS LIGNE
     ============================================================ */
  renduHorsLigne() {
    const zone = document.getElementById('horsligne-contenu');
    if (!zone) return;
    this._texte('titre-horsligne', '📴 ' + t('off.modeHorsLigne'));
    const produits = Offline.listerProduitsDisponibles();
    zone.innerHTML = `<p class="aide">${t('off.produitsDisponibles')} : <b>${produits.length}</b></p>`;
    for (const p of produits) {
      const a = Score.analyser(p);
      zone.appendChild(this.ligneProduit(p, a, () => {
        this._afficherProduit(p, a, null, Offline.chargerProduitCache(p.code));
      }));
    }
  },

  /* ============================================================
     PROFIL
     ============================================================ */
  renduProfil() {
    const zone = document.getElementById('profil-contenu');
    if (!zone) return;
    const u = Profil.utilisateur;
    const premium = Premium.estPremium();       // vrai abonné (statut serveur)
    const complet = Premium.fonctionsDebloquees(); // fonctions débloquées (dont V1 gratuite)
    const masque = Premium.premiumMasque();     // version gratuite App Store : masquer le Premium
    const esc = (v) => this.echapperHTML(v);

    const carteUtilisateur = u.connecte ? `
      <div class="carte-utilisateur">
        <span class="avatar">${esc((u.prenom || '?')[0].toUpperCase())}</span>
        <div class="carte-utilisateur-infos">
          <b>${esc(u.prenom || '—')}${u.nom ? ' ' + esc(u.nom) : ''}</b>
          <small>${esc(u.email || '')}</small>
          <small class="ok">✔ ${t('auth.compteConnecte')}${u.provider ? ' (' + esc(u.provider) + ')' : ''}</small>
        </div>
        ${(!masque && premium) ? `<span class="badge-premium">⭐</span>` : ''}
      </div>` : `
      <div class="carte-utilisateur">
        <span class="avatar">👤</span>
        <div class="carte-utilisateur-infos">
          <b>${esc(u.prenom || t('auth.nonConnecte'))}</b>
          <small>${t('auth.creeCompteInvite')}</small>
        </div>
      </div>
      <button id="p-creer-compte" class="btn principal">${t('auth.creerCompte')}</button>`;

    zone.innerHTML = `
      ${carteUtilisateur}
      ${masque
        ? ''
        : (premium
          ? `<div class="carte-suggestion premium"><p>⭐ ${t('acc.statutPremium')} — ${t('prem.premiumExpireLe')} ${esc(u.premiumExpireLe)}</p></div>`
          : `<button id="p-premium" class="btn dore">⭐ ${t('prem.decouvrirPremium')} — ${t('prem.premiumPrix')}</button>`)}

      <div class="section">
        <h3>${t('statistiques')}</h3>
        <div class="stats-grille">
          <div><b>${Profil.stats.scans}</b><small>${t('scans')}</small></div>
          <div><b>${Profil.stats.alternativesVues}</b><small>🌱</small></div>
          <div><b>${Profil.stats.comparaisons}</b><small>⚖️</small></div>
          <div><b>${Profil.stats.bonsChoix}</b><small>💚</small></div>
        </div>
      </div>
      <button id="p-listes" class="btn">📋 ${t('listes.titre')}${complet ? ' (' + Profil.listes.length + ')' : ' ⭐'}</button>
      <button id="p-prefs" class="btn">⚙️ ${t('mesPreferences')}</button>
      <div class="section"><h3>${t('favoris')} (${Profil.favoris.length}${complet ? '' : '/' + CONFIG.premium.favorisGratuits})</h3><div id="p-favoris"></div></div>
      ${u.connecte ? `<button id="p-deconnexion" class="btn">🚪 ${t('auth.deconnexion')}</button>` : ''}
      <button id="p-parametres" class="btn">🔧 ${t('parametres')}</button>`;

    this._lier('p-creer-compte', () => this.ecran('connexion'));
    this._lier('p-premium', () => this.ecran('premium'));
    this._lier('p-listes', () => this.ecran('listes'));
    this._lier('p-prefs', () => this.ecran('prefs'));
    this._lier('p-parametres', () => this.ecran('parametres'));
    this._lier('p-deconnexion', () => {
      Auth.deconnecter();
      this.toast(t('auth.deconnecteOk'));
      this.ecran('connexion');
    });

    const favZone = document.getElementById('p-favoris');
    if (favZone) {
      if (!Profil.favoris.length) favZone.innerHTML = `<p class="aide">${t('aucunFavori')}</p>`;
      else for (const f of Profil.favoris) {
        const el = document.createElement('button');
        el.className = 'ligne-produit';
        el.innerHTML = `${f.image ? `<img src="${esc(f.image)}" alt="">` : '<span class="img-vide">🛒</span>'}
          <span class="ligne-infos"><b>${esc(f.nom)}</b><small>${esc(f.marque || '')}</small></span>
          <span class="score-pastille${Number.isFinite(f.score) ? '' : ' score-inconnu'}" style="background:${(CONFIG.bandes.find(b => b.id === f.bande) || {}).couleur || '#70817b'}">${Number.isFinite(f.score) ? f.score : '—'}</span>`;
        el.onclick = () => this.chargerProduit(f.code);
        favZone.appendChild(el);
      }
    }
  },

  /* ============================================================
     PARAMÈTRES
     ============================================================ */
  renduParametres() {
    const zone = document.getElementById('parametres-contenu');
    if (!zone) return;
    this._texte('titre-parametres', '🔧 ' + t('parametres'));
    const u = Profil.utilisateur;
    const premium = Premium.estPremium();
    const complet = Premium.fonctionsDebloquees();
    const masque = Premium.premiumMasque();
    const esc = (v) => this.echapperHTML(v);

    zone.innerHTML = `
      <label class="opt">${t('langue')}
        <select id="opt-langue">
          <option value="fr">Français</option>
          <option value="nl">Nederlands</option>
          <option value="en">English</option>
        </select>
      </label>

      <div class="section">
        <h3>${t('param.compte')}</h3>
        <p class="aide">${u.connecte ? '✔ ' + t('auth.compteConnecte') + (u.email ? ' — ' + esc(u.email) : '') : t('auth.nonConnecte')}</p>
        ${u.connecte
          ? `<button id="opt-deconnexion" class="btn">🚪 ${t('auth.deconnexion')}</button>`
          : `<button id="opt-connexion" class="btn">🔑 ${t('auth.connexion')}</button>`}
      </div>

      ${masque ? '' : `
      <div class="section">
        <h3>⭐ ${t('param.premiumSection')}</h3>
        ${premium
          ? `<p class="ok">${t('prem.premiumActif')} — ${t('prem.premiumExpireLe')} ${esc(u.premiumExpireLe)}</p>
             <p class="aide">${t('legal.finAuto')}</p>`
          : `<button id="opt-premium" class="btn dore">${t('prem.decouvrirPremium')} — ${t('prem.premiumPrix')}</button>`}
      </div>`}

      <div class="section">
        <h3>📴 ${t('param.horsLigneSection')}</h3>
        <p class="aide">${complet ? t('off.infoPremium') : t('off.infoGratuit')}</p>
        <p class="aide">${t('off.produitsDisponibles')} : <b>${Offline.tailleCache()}</b></p>
        ${complet ? `
          <button id="opt-telecharger" class="btn">${t('off.telecharger')}</button>
          <button id="opt-vider-cache" class="btn">${t('off.viderCache')}</button>` : ''}
      </div>

      <div class="section">
        <h3>${t('confidentialite')}</h3>
        <p class="aide">${t('param.confidentialiteTexte')}</p>
        <p class="aide">${t('rgpdInfo')}</p>
        ${Backend.actif && u.connecte ? `
        <label class="pref consent"><span>${t('auth.consentSync')}</span>
          <input type="checkbox" id="opt-sync"${Profil.syncConsenti ? ' checked' : ''}></label>` : ''}
        <a class="btn discret" href="confidentialite.html?lang=${Profil.langue}" target="_blank" rel="noopener">🔒 ${t('legal.politiqueTitre')} ↗</a>
        <a class="btn discret" href="mentions.html?lang=${Profil.langue}" target="_blank" rel="noopener">📄 ${t('legal.mentionsTitre')} ↗</a>
      </div>

      <div class="section">
        <h3>${t('param.donnees')}</h3>
        <button id="opt-export" class="btn">${t('exporterDonnees')}</button>
        <button id="opt-supprimer" class="btn danger">${t('supprimerDonnees')}</button>
      </div>

      <div class="section">
        <h3>${t('param.sante')}</h3>
        <p class="aide">${t('avertissementMedical')}</p>
        <p class="aide">${t('param.transparenceDonnees')}</p>
        <p class="aide">${t('legal.scoreOriginal')}</p>
        <p class="aide">${t('legal.accessibilite')}</p>
      </div>
      <p class="aide">VitaScan v2 — ${t('legal.sourceDonneesHTML')}</p>`;

    const selLangue = document.getElementById('opt-langue');
    if (selLangue) {
      selLangue.value = Profil.langue;
      selLangue.onchange = (e) => {
        Profil.langue = e.target.value;
        Store.sauver();
        this.appliquerTextes();
        this.renduParametres();
      };
    }
    this._lier('opt-connexion', () => this.ecran('connexion'));
    this._lier('opt-deconnexion', () => { Auth.deconnecter(); this.toast(t('auth.deconnecteOk')); this.ecran('connexion'); });
    this._lier('opt-premium', () => this.ecran('premium'));
    const optSync = document.getElementById('opt-sync');
    if (optSync) optSync.onchange = (e) => {
      Profil.syncConsenti = e.target.checked;
      Store.sauver();
      Backend.sauverProfil(); // envoie les données, ou les retire du serveur si décoché
      this.toast(e.target.checked ? '✔ ' + t('param.syncActive') : t('param.syncDesactive'));
    };
    this._lier('opt-vider-cache', () => { Offline.viderCache(); this.toast(t('off.cacheVide')); this.renduParametres(); });
    this._lier('opt-telecharger', () => this.telechargerHorsLigne());
    this._lier('opt-export', () => Store.exporter());
    this._lier('opt-supprimer', async () => {
      const ok = await Modal.confirm(t('supprimerDonnees'), t('confirmations.supprimerDonnees'),
        { okTexte: t('supprimer'), danger: true });
      if (ok) {
        this.chargement(true, t('suppressionEnCours'));
        const resultat = await Store.toutSupprimer();
        this.chargement(false);
        this.toast(resultat && resultat.compteSupprime
          ? t('donneesSupprimees')
          : t('donneesLocalesSupprimeesCompteConserve'));
        this.appliquerTextes();
        this.ecran('onboarding');
      }
    });
  },

  async telechargerHorsLigne() {
    if (!Offline.estEnLigne()) { this.toast(t('erreurReseau')); return; }
    const manquants = Profil.historique.filter(h => !Offline.produitDisponible(h.code)).slice(0, 15);
    this.chargement(true);
    let ok = 0;
    for (const h of manquants) {
      try {
        const produit = await Api.chargerProduit(h.code);
        if (produit) { Offline.sauvegarderProduit(produit); ok++; }
      } catch (e) { break; }
    }
    this.chargement(false);
    this.toast('📴 ' + ok + ' ' + t('off.telechargeOk'));
    this.renduParametres();
  },
};

/* ============================================================
   SCANNER — objet de base. L'implémentation complète (caméra,
   BarcodeDetector optimisé sur Android, html5-qrcode sur
   iPhone/Safari, torche) est fournie par
   js/scanner-fix-vitascan-ios.js, chargé juste après ce fichier,
   qui complète cet objet via Object.assign.
   ============================================================ */
const Scanner = {
  flux: null, timer: null, detecteur: null, html5: null, mode: null,

  /* Repli affiché uniquement si le correctif scanner n'a pas chargé. */
  demarrer(surCode, surErreur) {
    if (typeof surErreur === 'function') surErreur(t('scanIndisponible'));
  },
  arreter() {},
  torche() {},
};

window.addEventListener('DOMContentLoaded', () => App.init());
