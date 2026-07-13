/* ============================================================
   NATIVE.JS — Pont natif Capacitor (iOS).
   Ne fait RIEN sur le web classique (PWA / navigateur) : tout le
   comportement web existant est préservé. N'agit que lorsque
   l'app tourne dans la WebView Capacitor.

   Rôles :
   - Ouvrir les liens externes ET les pages légales locales dans une
     vue navigateur in-app sûre et visible (bouton « Fermer »), car
     dans une WKWebView `target="_blank"` n'ouvre pas de fenêtre.
   - Gérer le bouton retour matériel (utile si portage Android) sans
     quitter l'app par erreur.
   - Barre de statut / clavier : réglés via capacitor.config.json.
   ============================================================ */
(function () {
  'use strict';

  var Cap = window.Capacitor;
  if (!Cap || typeof Cap.isNativePlatform !== 'function' || !Cap.isNativePlatform()) {
    return; // web / PWA : comportement natif du navigateur, rien à faire.
  }

  var Plugins = Cap.Plugins || {};

  /* Résout une URL (éventuellement relative) en URL absolue. */
  function urlAbsolue(href) {
    try { return new URL(href, document.baseURI).href; } catch (e) { return href; }
  }

  /* Ouvre une URL dans le navigateur in-app (Safari View Controller),
     avec un repli raisonnable si le plugin n'est pas présent. */
  function ouvrirLien(href) {
    var url = urlAbsolue(href);
    if (Plugins.Browser && typeof Plugins.Browser.open === 'function') {
      Plugins.Browser.open({ url: url, presentationStyle: 'popover' });
    } else {
      // Repli : Capacitor route en général les URL externes vers Safari.
      window.open(url, '_blank');
    }
  }

  /* Intercepte tout clic sur un lien marqué pour s'ouvrir « ailleurs »
     (target="_blank") : pages légales locales + liens externes (Open
     Food Facts…). En capture pour passer avant les handlers de l'app. */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[target="_blank"], a[data-externe]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href === '#') return;
    // Les schémas spéciaux (mailto:, tel:) sont laissés au système.
    if (/^(mailto:|tel:)/i.test(href)) return;
    e.preventDefault();
    ouvrirLien(href);
  }, true);

  /* Bouton retour matériel (Android surtout) : on revient dans l'app au
     lieu de fermer. Sur iOS, sans effet (pas de bouton retour matériel). */
  if (Plugins.App && typeof Plugins.App.addListener === 'function') {
    Plugins.App.addListener('backButton', function (ev) {
      var ecranActif = document.querySelector('.ecran.actif');
      var id = ecranActif ? ecranActif.id.replace('ecran-', '') : '';
      var overlayScanner = document.getElementById('scanner-overlay');
      if (overlayScanner && overlayScanner.style.display === 'flex') {
        try { if (window.Scanner && Scanner.arreter) Scanner.arreter(); } catch (_) {}
        return;
      }
      if (window.App && typeof App.ecran === 'function' && id && id !== 'accueil' &&
          id !== 'onboarding' && id !== 'connexion') {
        App.ecran(App.ecranPrecedent || 'accueil');
      } else if (ev && ev.canGoBack === false && Plugins.App.exitApp) {
        Plugins.App.exitApp();
      }
    });
  }

  console.log('[VitaScan] Pont natif Capacitor actif.');
})();
