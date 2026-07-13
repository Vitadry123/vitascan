/* ============================================================
   VitaScan — correctif scanner iPhone Safari / Android
   VERSION OPTIMISÉE VITESSE (v=20260708)

   À charger APRÈS js/app.js dans index.html :
   <script src="js/scanner-fix-vitascan-ios.js?v=20260708"></script>
   (pense à bumper le ?v= pour forcer le rechargement !)

   Optimisations par rapport à la version précédente :
   - Android : lecture d'une BANDE CENTRALE réduite (moins de pixels),
     boucle "une image à la fois" via requestVideoFrameCallback
     (plus d'analyses qui s'empilent), capture en 1280×720.
   - iPhone : 3 formats de code-barres au lieu de 5 (décodage JS plus
     rapide), capture 1280×720, librairie html5-qrcode préchargée dès
     l'ouverture pour que le 1er scan soit immédiat.
   ============================================================ */
(function () {
  'use strict';

  // Jeu de formats "alimentaire" : le plus courant, donc le plus rapide.
  // (EAN-13 décode aussi les UPC-A ; UPC-E et Code-128 sont quasi absents
  //  sur les produits alimentaires — à réactiver si besoin.)
  var FORMATS_NATIF = ['ean_13', 'ean_8', 'upc_a'];

  function texte(cle, fallback) {
    try {
      if (typeof t === 'function') {
        const v = t(cle);
        if (v && v !== cle) return v;
      }
    } catch (e) {}
    return fallback;
  }

  function estIos() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
      ((navigator.platform || '') === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  // Ce navigateur utilisera-t-il la voie html5-qrcode (iPhone, Firefox…) ?
  function utiliseraHtml5() {
    return estIos() || !('BarcodeDetector' in window);
  }

  function ensureStyles() {
    if (document.getElementById('vitascan-scanner-fix-style')) return;
    const style = document.createElement('style');
    style.id = 'vitascan-scanner-fix-style';
    style.textContent = `
      #scanner-html5 { display:none; position:absolute; inset:0; width:100%; height:100%; z-index:0; }
      #scanner-html5 video { width:100% !important; height:100% !important; object-fit:cover !important; }
      #scanner-html5 canvas { display:none !important; }
      #scanner-html5__scan_region, #scanner-html5__dashboard { width:100% !important; }
      #scanner-html5__dashboard { display:none !important; }
    `;
    document.head.appendChild(style);
  }

  function ensureHtml5Zone() {
    ensureStyles();
    let zone = document.getElementById('scanner-html5');
    if (zone) return zone;

    const overlay = document.getElementById('scanner-overlay');
    const video = document.getElementById('scanner-video');
    zone = document.createElement('div');
    zone.id = 'scanner-html5';

    if (overlay && video && video.parentNode === overlay) {
      overlay.insertBefore(zone, video.nextSibling);
    } else if (overlay) {
      overlay.insertBefore(zone, overlay.firstChild);
    } else {
      document.body.appendChild(zone);
    }
    return zone;
  }

  function afficherOverlay(modeHtml5) {
    ensureHtml5Zone();
    const overlay = document.getElementById('scanner-overlay');
    const video = document.getElementById('scanner-video');
    const html5 = document.getElementById('scanner-html5');
    const cadre = document.querySelector('.scanner-cadre');
    if (overlay) overlay.style.display = 'flex';
    if (video) video.style.display = modeHtml5 ? 'none' : 'block';
    if (html5) html5.style.display = modeHtml5 ? 'block' : 'none';
    if (cadre) cadre.style.display = 'block';
  }

  // La librairie html5-qrcode est EMBARQUÉE dans le bundle
  // (js/vendor/html5-qrcode.min.js, générée par `npm run vendor`).
  // Aucun chargement depuis un CDN : indispensable pour une app native
  // (règles App Store : pas de code exécutable téléchargé à distance) et
  // pour un fonctionnement fiable même en connexion faible.
  var CHEMIN_HTML5_QRCODE = 'js/vendor/html5-qrcode.min.js';
  var _promesseHtml5 = null;

  function chargerHtml5Qrcode() {
    if (window.Html5Qrcode) return Promise.resolve(true);
    if (_promesseHtml5) return _promesseHtml5;

    _promesseHtml5 = new Promise((resolve) => {
      var s = document.createElement('script');
      s.src = CHEMIN_HTML5_QRCODE;
      s.async = true;
      s.onload = () => resolve(!!window.Html5Qrcode);
      s.onerror = () => {
        _promesseHtml5 = null; // autorise une nouvelle tentative
        console.warn('[VitaScan] Librairie scanner locale introuvable :', CHEMIN_HTML5_QRCODE);
        resolve(false);
      };
      document.head.appendChild(s);
    });
    return _promesseHtml5;
  }

  async function stopHtml5(scanner) {
    if (!scanner.html5) return;
    const h = scanner.html5;
    scanner.html5 = null;
    try {
      await h.stop();
    } catch (e) {}
    try {
      h.clear();
    } catch (e) {}
  }

  function brancherScanner() {
    if (typeof Scanner === 'undefined') {
      console.warn('[VitaScan] Scanner introuvable. Charge ce fichier après js/app.js.');
      return false;
    }

    Object.assign(Scanner, {
      flux: Scanner.flux || null,
      timer: Scanner.timer || null,
      detecteur: Scanner.detecteur || null,
      html5: Scanner.html5 || null,
      mode: Scanner.mode || null,
      _rvfc: null,       // handle requestVideoFrameCallback (voie native)
      _canvas: null,     // canvas hors écran pour la bande centrale

      afficherOverlay,
      chargerLib: chargerHtml5Qrcode,

      async demarrer(surCode, surErreur) {
        const erreur = (message) => {
          console.warn('[VitaScan scanner]', message);
          if (typeof surErreur === 'function') surErreur(message);
        };

        if (!window.isSecureContext) {
          erreur(texte('scanHttps', 'La caméra nécessite une connexion sécurisée HTTPS. Ouvre le site avec https://'));
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          erreur(texte('scanIndisponible', 'La caméra n’est pas disponible sur ce navigateur.'));
          return;
        }

        // iPhone/iPad → html5-qrcode (évite le blocage BarcodeDetector).
        if (!estIos() && 'BarcodeDetector' in window) {
          await this.demarrerNatif(surCode, erreur);
        } else {
          await this.demarrerHtml5(surCode, erreur);
        }
      },

      async demarrerNatif(surCode, surErreur) {
        try {
          this.detecteur = new BarcodeDetector({ formats: FORMATS_NATIF });

          this.flux = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 }
            },
            audio: false
          });

          this.mode = 'natif';
          try {
            await this.flux.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
          } catch (e) {}

          const video = document.getElementById('scanner-video');
          video.srcObject = this.flux;
          await video.play();
          afficherOverlay(false);

          // Canvas hors écran : on ne lit qu'une bande centrale réduite.
          // => beaucoup moins de pixels à analyser qu'une image plein cadre.
          const canvas = this._canvas || (this._canvas = document.createElement('canvas'));
          const ctx = canvas.getContext('2d');

          const analyser = async () => {
            if (this.mode !== 'natif') return true; // arrêté : on stoppe la boucle
            let cible = video;
            try {
              const vw = video.videoWidth, vh = video.videoHeight;
              if (vw && vh && ctx) {
                const sw = Math.round(vw * 0.9);        // 90 % de la largeur
                const sh = Math.round(vh * 0.5);        // 50 % de la hauteur (bande)
                const sx = Math.round((vw - sw) / 2);
                const sy = Math.round((vh - sh) / 2);
                const cw = Math.min(960, sw);           // plafonne à 960 px de large
                const ch = Math.round(sh * (cw / sw));
                if (canvas.width !== cw) canvas.width = cw;
                if (canvas.height !== ch) canvas.height = ch;
                ctx.drawImage(video, sx, sy, sw, sh, 0, 0, cw, ch);
                cible = canvas;
              }
            } catch (e) {
              cible = video; // repli : on analyse l'image entière
            }
            try {
              const codes = await this.detecteur.detect(cible);
              if (codes && codes.length) {
                const valeur = codes[0].rawValue;
                await this.arreter();
                if (navigator.vibrate) navigator.vibrate(60);
                surCode(valeur);
                return true;
              }
            } catch (e) {}
            return false;
          };

          // Boucle "une image à la fois" : la suivante n'est lancée qu'une
          // fois la précédente terminée → aucune analyse ne s'empile.
          const planifier = () => {
            if (this.mode !== 'natif') return;
            if (video.requestVideoFrameCallback) {
              this._rvfc = video.requestVideoFrameCallback(async () => {
                const fini = await analyser();
                if (!fini) planifier();
              });
            } else {
              this.timer = setTimeout(async () => {
                const fini = await analyser();
                if (!fini) planifier();
              }, 60);
            }
          };
          planifier();
        } catch (e) {
          await this.arreter();
          console.warn('[VitaScan scanner natif]', e);
          const nom = e && (e.name || String(e));
          surErreur(/NotAllowed|Permission|Security/i.test(nom)
            ? texte('scanRefuse', 'Accès caméra refusé. Autorise la caméra dans les réglages du navigateur.')
            : texte('scanIndisponible', 'La caméra n’est pas disponible ici.'));
        }
      },

      async demarrerHtml5(surCode, surErreur) {
        ensureHtml5Zone();
        const ok = await chargerHtml5Qrcode();
        if (!ok) {
          surErreur(texte('erreurReseau', 'Impossible de charger le scanner. Vérifie ta connexion.'));
          return;
        }

        afficherOverlay(true);

        try {
          // 3 formats seulement = décodage plus rapide sur iPhone.
          const formats = [];
          if (window.Html5QrcodeSupportedFormats) {
            formats.push(
              Html5QrcodeSupportedFormats.EAN_13,
              Html5QrcodeSupportedFormats.EAN_8,
              Html5QrcodeSupportedFormats.UPC_A
            );
          }

          this.html5 = new Html5Qrcode('scanner-html5', {
            formatsToSupport: formats.length ? formats : undefined,
            verbose: false,
            experimentalFeatures: { useBarCodeDetectorIfSupported: true }
          });
          this.mode = 'html5';

          await this.html5.start(
            { facingMode: 'environment' },
            {
              fps: 15,
              disableFlip: true,
              qrbox: function (largeur, hauteur) {
                return {
                  width: Math.round(largeur * 0.82),
                  height: Math.round(Math.min(hauteur * 0.34, largeur * 0.48))
                };
              },
              videoConstraints: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1280 },
                height: { ideal: 720 }
              }
            },
            async (texteCode) => {
              await this.arreter();
              if (navigator.vibrate) navigator.vibrate(60);
              surCode(texteCode);
            },
            function () {}
          );
        } catch (e) {
          await this.arreter();
          console.warn('[VitaScan scanner html5]', e);
          const nom = e && (e.name || String(e));
          surErreur(/NotAllowed|Permission|Security/i.test(nom)
            ? texte('scanRefuse', 'Accès caméra refusé. Autorise la caméra dans les réglages du navigateur.')
            : texte('scanIndisponible', 'La caméra n’est pas disponible ici.'));
        }
      },

      async arreter() {
        this.mode = null; // stoppe les boucles en cours au plus tôt

        if (this.timer) {
          clearTimeout(this.timer);
          this.timer = null;
        }
        if (this._rvfc != null) {
          const v = document.getElementById('scanner-video');
          try { if (v && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(this._rvfc); } catch (e) {}
          this._rvfc = null;
        }
        if (this.flux) {
          this.flux.getTracks().forEach(function (track) { track.stop(); });
          this.flux = null;
        }
        await stopHtml5(this);

        const video = document.getElementById('scanner-video');
        if (video) video.srcObject = null;
        const overlay = document.getElementById('scanner-overlay');
        if (overlay) overlay.style.display = 'none';
      },

      async torche() {
        try {
          if (this.mode === 'natif' && this.flux) {
            const piste = this.flux.getVideoTracks()[0];
            const etat = !!piste.getSettings().torch;
            await piste.applyConstraints({ advanced: [{ torch: !etat }] });
          } else if (this.mode === 'html5' && this.html5 && this.html5.applyVideoConstraints) {
            await this.html5.applyVideoConstraints({ advanced: [{ torch: true }] });
          }
        } catch (e) {
          if (window.App && App.toast) App.toast('🔦 ✕');
        }
      }
    });

    console.log('[VitaScan] Correctif scanner (version vitesse) chargé.');
    return true;
  }

  // Précharge la librairie html5-qrcode dès l'ouverture, mais seulement sur
  // les navigateurs qui en auront besoin (iPhone…), sans ralentir le reste.
  function prechargerSiBesoin() {
    if (!utiliseraHtml5() || window.Html5Qrcode) return;
    const lancer = function () { chargerHtml5Qrcode(); };
    if (window.requestIdleCallback) requestIdleCallback(lancer, { timeout: 3000 });
    else setTimeout(lancer, 1500);
  }

  if (brancherScanner()) {
    prechargerSiBesoin();
  } else {
    window.addEventListener('DOMContentLoaded', function () {
      if (brancherScanner()) prechargerSiBesoin();
    }, { once: true });
  }
})();
