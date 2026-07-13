/* ============================================================
   MODAL.JS — Modale réutilisable VitaScan (remplace prompt() et
   confirm(), non premium et parfois bloqués en webview).
   Trois usages :
     Modal.info(titre, message)                 → info simple
     Modal.confirm(titre, message, {okTexte…})  → oui / non
     Modal.prompt(titre, message, {valeur…})    → champ texte
   Toutes les méthodes renvoient une Promise :
     - info    : resolve()
     - confirm : resolve(true|false)
     - prompt  : resolve(texte) ou resolve(null) si annulé
   À charger AVANT app.js.
   ============================================================ */

const Modal = {
  _zone: null,

  _echapper(texte) {
    return String(texte ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
    }[c]));
  },

  _assurerZone() {
    if (this._zone && document.body.contains(this._zone)) return this._zone;
    const zone = document.createElement('div');
    zone.id = 'vts-modal-overlay';
    zone.setAttribute('role', 'presentation');
    document.body.appendChild(zone);
    this._zone = zone;
    return zone;
  },

  _fermer() {
    if (!this._zone) return;
    this._zone.classList.remove('ouvert');
    // on laisse l'animation se terminer avant de vider
    setTimeout(() => { if (this._zone) this._zone.innerHTML = ''; }, 180);
    document.removeEventListener('keydown', this._onKey);
  },

  _ouvrir(html, apresRendu) {
    const zone = this._assurerZone();
    zone.innerHTML = html;
    // forcer le reflow pour déclencher la transition
    requestAnimationFrame(() => zone.classList.add('ouvert'));

    // Fermer au clic sur le fond
    zone.onclick = (e) => { if (e.target === zone) this._annulerCourant(); };

    // Échap ferme, Entrée valide
    this._onKey = (e) => {
      if (e.key === 'Escape') this._annulerCourant();
      else if (e.key === 'Enter' && this._typeCourant !== 'prompt') {
        e.preventDefault();
        this._validerCourant();
      }
    };
    document.addEventListener('keydown', this._onKey);

    if (apresRendu) apresRendu(zone);
  },

  // Ces deux fonctions sont réassignées à chaque appel selon le type de modale
  _validerCourant() {},
  _annulerCourant() {},
  _typeCourant: null,

  /* ---------- INFO (un seul bouton) ---------- */
  info(titre, message, options = {}) {
    return new Promise((resolve) => {
      this._typeCourant = 'info';
      const okTexte = options.okTexte || 'OK';
      this._ouvrir(`
        <div class="vts-modal" role="dialog" aria-modal="true" aria-label="${this._echapper(titre)}">
          <button class="vts-modal-x" type="button" aria-label="Fermer">✕</button>
          ${titre ? `<h3 class="vts-modal-titre">${this._echapper(titre)}</h3>` : ''}
          ${message ? `<p class="vts-modal-msg">${this._echapper(message)}</p>` : ''}
          <div class="vts-modal-actions">
            <button class="vts-modal-btn principal" data-ok type="button">${this._echapper(okTexte)}</button>
          </div>
        </div>`, (zone) => {
        const terminer = () => { this._fermer(); resolve(); };
        this._validerCourant = terminer;
        this._annulerCourant = terminer;
        zone.querySelector('[data-ok]').onclick = terminer;
        zone.querySelector('.vts-modal-x').onclick = terminer;
        setTimeout(() => zone.querySelector('[data-ok]')?.focus(), 60);
      });
    });
  },

  /* ---------- CONFIRM (oui / non) ---------- */
  confirm(titre, message, options = {}) {
    return new Promise((resolve) => {
      this._typeCourant = 'confirm';
      const okTexte = options.okTexte || 'Confirmer';
      const annulerTexte = options.annulerTexte || 'Annuler';
      const danger = options.danger ? ' danger' : '';
      this._ouvrir(`
        <div class="vts-modal" role="dialog" aria-modal="true" aria-label="${this._echapper(titre)}">
          <button class="vts-modal-x" type="button" aria-label="Fermer">✕</button>
          ${titre ? `<h3 class="vts-modal-titre">${this._echapper(titre)}</h3>` : ''}
          ${message ? `<p class="vts-modal-msg">${this._echapper(message)}</p>` : ''}
          <div class="vts-modal-actions">
            <button class="vts-modal-btn discret" data-annuler type="button">${this._echapper(annulerTexte)}</button>
            <button class="vts-modal-btn principal${danger}" data-ok type="button">${this._echapper(okTexte)}</button>
          </div>
        </div>`, (zone) => {
        const valider = () => { this._fermer(); resolve(true); };
        const annuler = () => { this._fermer(); resolve(false); };
        this._validerCourant = valider;
        this._annulerCourant = annuler;
        zone.querySelector('[data-ok]').onclick = valider;
        zone.querySelector('[data-annuler]').onclick = annuler;
        zone.querySelector('.vts-modal-x').onclick = annuler;
        setTimeout(() => zone.querySelector('[data-ok]')?.focus(), 60);
      });
    });
  },

  /* ---------- PROMPT (champ texte) ---------- */
  prompt(titre, message, options = {}) {
    return new Promise((resolve) => {
      this._typeCourant = 'prompt';
      const okTexte = options.okTexte || 'Valider';
      const annulerTexte = options.annulerTexte || 'Annuler';
      const valeur = options.valeur || '';
      const placeholder = options.placeholder || '';
      const maxlength = options.maxlength ? ` maxlength="${options.maxlength}"` : '';
      this._ouvrir(`
        <div class="vts-modal" role="dialog" aria-modal="true" aria-label="${this._echapper(titre)}">
          <button class="vts-modal-x" type="button" aria-label="Fermer">✕</button>
          ${titre ? `<h3 class="vts-modal-titre">${this._echapper(titre)}</h3>` : ''}
          ${message ? `<p class="vts-modal-msg">${this._echapper(message)}</p>` : ''}
          <input class="vts-modal-champ" data-champ type="text"
            value="${this._echapper(valeur)}" placeholder="${this._echapper(placeholder)}"${maxlength}
            autocomplete="off" autocapitalize="sentences">
          <div class="vts-modal-actions">
            <button class="vts-modal-btn discret" data-annuler type="button">${this._echapper(annulerTexte)}</button>
            <button class="vts-modal-btn principal" data-ok type="button">${this._echapper(okTexte)}</button>
          </div>
        </div>`, (zone) => {
        const champ = zone.querySelector('[data-champ]');
        const valider = () => { const v = champ.value.trim(); this._fermer(); resolve(v || null); };
        const annuler = () => { this._fermer(); resolve(null); };
        this._validerCourant = valider;
        this._annulerCourant = annuler;
        zone.querySelector('[data-ok]').onclick = valider;
        zone.querySelector('[data-annuler]').onclick = annuler;
        zone.querySelector('.vts-modal-x').onclick = annuler;
        champ.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); valider(); } };
        setTimeout(() => { champ.focus(); champ.select(); }, 60);
      });
    });
  },
};
