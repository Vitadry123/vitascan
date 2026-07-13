/* ============================================================
   PREMIUM.JS — VitaScan Premium (15 €/an).
   Le statut Premium est lu depuis le profil Supabase. Il ne peut
   jamais être accordé par le navigateur. Un futur paiement devra
   le mettre à jour côté serveur (webhook Stripe / stores).
   Règle d'or : Premium améliore l'expérience, il ne bloque
   jamais le scan gratuit.
   ============================================================ */

const Premium = {

  estPremium() {
    const u = Profil.utilisateur;
    if (!u.premium) return false;
    if (u.premiumExpireLe && new Date(u.premiumExpireLe) < new Date()) {
      // abonnement expiré
      u.premium = false;
      u.plan = 'free';
      Store.sauver();
      return false;
    }
    return true;
  },

  /* Build App Store v1 gratuite : le Premium est entièrement masqué
     (voir CONFIG.appStore.APP_STORE_FREE_V1). Sert à CACHER les
     éléments Premium (boutons, prix, paywall, cartes d'upsell). */
  premiumMasque() {
    return !!(CONFIG.appStore && CONFIG.appStore.APP_STORE_FREE_V1);
  },

  /* Les fonctionnalités « Premium » sont-elles disponibles ?
     - version gratuite App Store : tout est débloqué (aucune limite) ;
     - sinon : uniquement pour un vrai abonné.
     Sert à DÉBLOQUER les limites (historique, favoris, listes, hors ligne…). */
  fonctionsDebloquees() {
    return this.premiumMasque() || this.estPremium();
  },

  /* Fonctionnalités réservées :
     'historiqueComplet' | 'favorisIllimites' | 'listes' |
     'horsLigne' | 'rechercheHistorique' */
  peutUtiliser(fonctionnalite) {
    return this.fonctionsDebloquees();
  },

  /* Paywall doux : petit panneau élégant, jamais bloquant.
     `fonctionnalite` choisit le message d'accroche. */
  afficherPaywall(fonctionnalite) {
    // Version gratuite App Store : aucun paywall ne doit apparaître.
    if (this.premiumMasque()) return;
    const messages = {
      historique: t('prem.historiqueLimitePremium'),
      favoris: t('prem.favorisLimitePremium'),
      recherche: t('prem.rechercheAvanceePremium'),
      listes: t('prem.listesPremium'),
      horsLigne: t('prem.horsLignePremium'),
      general: t('prem.premiumIntro'),
    };
    document.getElementById('paywall-message').textContent = messages[fonctionnalite] || messages.general;
    document.getElementById('paywall-overlay').style.display = 'flex';
  },

  fermerPaywall() {
    document.getElementById('paywall-overlay').style.display = 'none';
  },

  /* Tant que le paiement n'existe pas, ce bouton n'accorde aucun droit.
     En version gratuite App Store, il n'est de toute façon jamais affiché. */
  acheter() {
    this.fermerPaywall();
    if (this.premiumMasque()) return;
    App.toast('🔒 ' + t('prem.paiementBientot'));
  },
};
