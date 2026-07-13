/* ============================================================
   PAGE-LEGALE.JS — Affiche la bonne langue sur les pages légales
   autonomes (mentions.html, confidentialite.html).
   Ordre de priorité pour choisir la langue :
     1. ?lang= dans l'URL (transmis par l'app),
     2. langue enregistrée du profil VitaScan (localStorage),
     3. langue du navigateur,
     4. français par défaut.
   Chaque bloc de langue est un <section data-lang="xx">.
   ============================================================ */
(function () {
  'use strict';

  var LANGUES = ['fr', 'nl', 'en'];

  function langueProfil() {
    try {
      var brut = localStorage.getItem('vitascan_profil_v1');
      if (!brut) return null;
      var l = (JSON.parse(brut) || {}).langue;
      return LANGUES.indexOf(l) !== -1 ? l : null;
    } catch (e) { return null; }
  }

  function langueChoisie() {
    var param = new URLSearchParams(location.search).get('lang');
    if (LANGUES.indexOf(param) !== -1) return param;
    var profil = langueProfil();
    if (profil) return profil;
    var nav = (navigator.language || 'fr').slice(0, 2).toLowerCase();
    return LANGUES.indexOf(nav) !== -1 ? nav : 'fr';
  }

  function appliquer(langue) {
    document.documentElement.lang = langue; // accessibilité (WCAG 3.1.1)
    var sections = document.querySelectorAll('section[data-lang]');
    sections.forEach(function (s) {
      s.hidden = (s.getAttribute('data-lang') !== langue);
    });
    // Libellé « Retour au site » selon la langue
    var retour = { fr: 'Retour au site', nl: 'Terug naar de site', en: 'Back to site' };
    var lien = document.querySelector('[data-i18n="retour"]');
    if (lien) lien.textContent = retour[langue] || retour.fr;
    // Titre de l'onglet = <h1> de la langue affichée
    var h1 = document.querySelector('section[data-lang="' + langue + '"] h1');
    if (h1) document.title = h1.textContent + ' — VitaScan';
  }

  appliquer(langueChoisie());
})();
