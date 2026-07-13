/* ============================================================
   AUTH.JS — Compte utilisateur.
   Avec Supabase configuré (CONFIG.supabase) : vrais comptes via
   Supabase Auth (inscription, connexion, réinitialisation du mot
   de passe par email). Le mot de passe n'est jamais stocké par
   l'app : il part directement vers Supabase (hachage côté serveur).
   Sans Supabase : simulation locale (mode démo historique).
   La session reste ouverte tant que l'utilisateur ne se
   déconnecte pas.
   ============================================================ */

const Auth = {

  /* Supabase est-il configuré ? (même si le client n'a pas pu
     se charger : dans ce cas on refuse de simuler un compte) */
  get backendConfigure() {
    return !!(CONFIG.supabase && CONFIG.supabase.url && CONFIG.supabase.cleAnon);
  },

  /* Un compte créé à l'époque de la simulation a un id local
     ('u' + timestamp), pas un UUID Supabase : il doit être
     migré (l'utilisateur choisit un mot de passe, ses données
     locales sont conservées). */
  estCompteSimule() {
    const u = Profil.utilisateur;
    // id absent = compte réel en attente de confirmation e-mail (pas une simulation)
    return !!u.email && !!u.id &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(u.id);
  },

  /* Appelé au lancement. Avec Supabase actif : vérifie la vraie
     session et recharge la fiche client. Sinon : session locale. */
  async restaurerSession() {
    // Mode test visible : on garde une session locale simulée,
    // même si Supabase est connecté pour enregistrer les comptes.
    if (
      typeof Backend !== 'undefined' &&
      Backend.actif &&
      CONFIG.supabase &&
      CONFIG.supabase.simulationVisible
    ) {
      return Profil.utilisateur.connecte === true;
    }

    if (typeof Backend !== 'undefined' && Backend.actif) {
      const session = await Backend.sessionActuelle();
      const u = Profil.utilisateur;
      if (session) {
        u.id = session.user.id;
        u.email = session.user.email;
        u.connecte = true;
        u.provider = 'email';
        Backend.appliquerProfil(await Backend.chargerProfil());
      } else if (u.connecte) {
        u.connecte = false; // session serveur expirée
        Store.sauver();
      }
      return u.connecte;
    }
    return Profil.utilisateur.connecte === true;
  },

  /* ---------- Compte réel (Supabase) ou simulation ---------- */
  async creerCompte(email, motDePasse, prenom, nom) {
    // Mode test : le compte reste simulé localement,
    // mais il est visible dans Supabase > Table Editor > comptes_simulation.
    if (
      typeof Backend !== 'undefined' &&
      Backend.actif &&
      CONFIG.supabase &&
      CONFIG.supabase.simulationVisible
    ) {
      this._connecter({ email, prenom, nom, provider: 'email' });
      await Backend.enregistrerCompteSimulation({ email, prenom, nom, provider: 'email' });
      return { ok: true };
    }

    if (typeof Backend !== 'undefined' && Backend.actif) {
      const r = await Backend.inscrire(email, motDePasse, prenom, nom);
      if (r.erreur) {
        const m = ((r.erreur.message || '') + ' ' + (r.erreur.code || '')).toLowerCase();
        if (m.includes('already registered') || m.includes('user_already_exists')) return { ok: false, message: t('auth.dejaInscrit') };
        if (m.includes('email_address_invalid') || m.includes('invalid email')) return { ok: false, message: t('auth.emailInvalide') };
        if (m.includes('weak_password') || m.includes('password')) return { ok: false, message: t('auth.mdpCourt') };
        return { ok: false, message: t('auth.erreurServeur') };
      }
      if (!r.session) {
        // confirmation e-mail activée dans Supabase : le compte existe,
        // mais la session ne s'ouvrira qu'après le clic dans l'e-mail
        return { ok: false, verifieEmail: true, message: t('auth.verifieEmail') };
      }
      this._connecter({ email, prenom, nom, provider: 'email' });
      Profil.utilisateur.id = r.utilisateur.id;
      Store.sauver();
      Backend.sauverProfil();
      return { ok: true };
    }
    // Supabase configuré mais injoignable : ne surtout pas créer un faux compte
    if (this.backendConfigure) return { ok: false, message: t('auth.erreurServeur') };
    this._connecter({ email, prenom, nom, provider: 'email' }); // simulation (aucun backend)
    return { ok: true };
  },

  async connecterAvecEmail(email, motDePasse) {
    // Mode test visible : connexion locale simulée, pas Supabase Auth.
    if (
      typeof Backend !== 'undefined' &&
      Backend.actif &&
      CONFIG.supabase &&
      CONFIG.supabase.simulationVisible
    ) {
      if (!this.connecterEmail(email)) return { ok: false, message: t('auth.emailInvalide') };
      return { ok: true };
    }

    if (typeof Backend !== 'undefined' && Backend.actif) {
      const r = await Backend.connecter(email, motDePasse);
      if (r.erreur) {
        const m = (r.erreur.message || '').toLowerCase();
        if (m.includes('invalid login')) return { ok: false, message: t('auth.mauvaisIdentifiants') };
        if (m.includes('not confirmed')) return { ok: false, message: t('auth.verifieEmail') };
        return { ok: false, message: t('auth.erreurServeur') };
      }
      this._connecter({ email, provider: 'email' });
      Profil.utilisateur.id = r.session.user.id;
      Backend.appliquerProfil(await Backend.chargerProfil());
      return { ok: true };
    }
    // Supabase configuré mais injoignable : pas de connexion simulée
    if (this.backendConfigure) return { ok: false, message: t('auth.erreurServeur') };
    if (!this.connecterEmail(email)) return { ok: false, message: t('auth.emailInvalide') };
    return { ok: true };
  },

  /* ---------- Mot de passe oublié ---------- */
  async reinitialiserMotDePasse(email) {
    if (!this.emailValide(email)) return { ok: false, message: t('auth.emailInvalide') };
    if (typeof Backend === 'undefined' || !Backend.actif) return { ok: false, message: t('auth.erreurServeur') };
    const r = await Backend.reinitialiserMotDePasse(email);
    if (r.erreur) return { ok: false, message: t('auth.erreurServeur') };
    return { ok: true, message: t('auth.resetEnvoye') };
  },

  /* Nouveau mot de passe (l'utilisateur est authentifié par le
     lien de récupération reçu par email). */
  async changerMotDePasse(motDePasse) {
    if (!this.motDePasseValide(motDePasse)) return { ok: false, message: t('auth.mdpCourt') };
    if (typeof Backend === 'undefined' || !Backend.actif) return { ok: false, message: t('auth.erreurServeur') };
    const r = await Backend.majMotDePasse(motDePasse);
    if (r.erreur) return { ok: false, message: t('auth.erreurServeur') };
    return { ok: true, message: t('auth.mdpChange') };
  },

  estConnecte() {
    return Profil.utilisateur.connecte === true;
  },

  utilisateurActuel() {
    return Profil.utilisateur;
  },

  _connecter(donnees) {
    const u = Profil.utilisateur;
    Object.assign(u, donnees, {
      connecte: true,
      dateConnexion: new Date().toISOString(),
    });
    if (!u.id) u.id = 'u' + Date.now();
    Store.sauver();
    return u;
  },

  emailValide(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  },

  motDePasseValide(motDePasse) {
    return typeof motDePasse === 'string' && motDePasse.length >= 6;
  },

  /* Le mot de passe est vérifié côté écran mais N'EST PAS stocké :
     en simulation il ne sert qu'à préparer le vrai parcours.
     En V3, l'envoyer (hashé côté serveur) au backend ici. */
  connecterEmail(email, prenom, nom) {
    if (!this.emailValide(email)) return null;
    return this._connecter({
      email,
      prenom: prenom || Profil.utilisateur.prenom || email.split('@')[0],
      nom: nom !== undefined ? nom : Profil.utilisateur.nom,
      provider: 'email',
    });
  },

  /* Déconnexion : ferme la session mais NE SUPPRIME PAS les
     données locales (historique, favoris, préférences).
     La suppression ne se fait que via "Supprimer toutes mes
     données" dans les paramètres. */
  deconnecter() {
    if (typeof Backend !== 'undefined' && Backend.actif) Backend.deconnecter();
    const u = Profil.utilisateur;
    u.connecte = false;
    u.provider = null;
    u.dateConnexion = null;
    Store.sauver();
  },
};
