/* VitaScan - Recherche produit introuvable + mini base locale
   VERSION CORRIGEE 2026-07-07 : plus de boucle infinie (observer throttlé + protégé)
   À charger après js/app.js et après scanner-fix-vitascan-ios.js
*/
(function () {
  'use strict';

  const CUSTOM_PRODUCTS_KEY = 'vitascan_custom_products_v1';
  const PENDING_PRODUCTS_KEY = 'vitascan_pending_products_v1';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function safeJsonParse(value, fallback) {
    try { return value ? JSON.parse(value) : fallback; } catch (_) { return fallback; }
  }

  function getCustomProducts() {
    return safeJsonParse(localStorage.getItem(CUSTOM_PRODUCTS_KEY), {});
  }

  function setCustomProducts(products) {
    localStorage.setItem(CUSTOM_PRODUCTS_KEY, JSON.stringify(products));
  }

  function getPendingProducts() {
    return safeJsonParse(localStorage.getItem(PENDING_PRODUCTS_KEY), []);
  }

  function setPendingProducts(products) {
    localStorage.setItem(PENDING_PRODUCTS_KEY, JSON.stringify(products));
  }

  function normalizeBarcode(code) {
    return String(code || '').replace(/[^0-9]/g, '').trim();
  }

  function currentNotFoundBarcode() {
    const fromDom = $('#nontrouve-code')?.textContent || '';
    const fromUrl = new URLSearchParams(location.search).get('barcode') || '';
    return normalizeBarcode(fromDom || fromUrl);
  }

  function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>'"]/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[char]));
  }

  function productName(product) {
    return product.product_name_fr || product.product_name || product.generic_name_fr || product.generic_name || 'Produit sans nom';
  }

  function productImage(product) {
    return product.image_front_url || product.image_front_thumb_url || product.image_url || product.image_thumb_url || '';
  }

  function productIngredients(product) {
    return product.ingredients_text_fr || product.ingredients_text || product.ingredients_text_en || '';
  }

  function ensureSearchStyles() {
    if ($('#vitascan-search-style')) return;
    const style = document.createElement('style');
    style.id = 'vitascan-search-style';
    style.textContent = `
      #vitascan-product-search { margin-top: 18px; text-align: left; }
      .vts-search-box { background: #fff; border: 1px solid rgba(14,93,78,.16); border-radius: 24px; padding: 16px; box-shadow: 0 8px 24px rgba(0,0,0,.04); }
      .vts-search-title { margin: 0 0 8px; font-size: 20px; color: #0e5d4e; font-weight: 800; }
      .vts-search-text { margin: 0 0 14px; color: #64736f; line-height: 1.35; }
      .vts-search-row { display: flex; gap: 10px; align-items: stretch; }
      .vts-search-input { flex: 1; min-width: 0; border: 1px solid rgba(14,93,78,.22); border-radius: 16px; padding: 13px 14px; font-size: 16px; background: #fbfaf7; color: #1d2b27; }
      .vts-search-input:focus { outline: 2px solid rgba(14,93,78,.18); border-color: #0e5d4e; }
      .vts-small-btn { border: 0; border-radius: 16px; padding: 12px 14px; font-size: 15px; font-weight: 800; background: #0e5d4e; color: white; cursor: pointer; }
      .vts-small-btn.secondary { background: #eef8f4; color: #0e5d4e; border: 1px solid rgba(14,93,78,.14); }
      .vts-small-btn:disabled { opacity: .55; cursor: not-allowed; }
      #vitascan-search-status { margin: 12px 2px; color: #64736f; font-size: 14px; }
      #vitascan-search-results { display: grid; gap: 12px; margin-top: 10px; }
      .vts-result { display: grid; grid-template-columns: 74px 1fr; gap: 12px; align-items: center; border: 1px solid rgba(14,93,78,.14); border-radius: 18px; padding: 10px; background: #fff; }
      .vts-result img { width: 74px; height: 74px; object-fit: contain; background: #fbfaf7; border-radius: 14px; border: 1px solid rgba(0,0,0,.06); }
      .vts-result-placeholder { width: 74px; height: 74px; display: grid; place-items: center; background: #fbfaf7; border-radius: 14px; border: 1px solid rgba(0,0,0,.06); font-size: 28px; }
      .vts-result-name { margin: 0; font-weight: 850; color: #1d2b27; line-height: 1.15; }
      .vts-result-meta { margin: 4px 0 8px; color: #64736f; font-size: 13px; line-height: 1.25; }
      .vts-result-actions { display: flex; flex-wrap: wrap; gap: 8px; }
      .vts-added-card { margin-top: 14px; border-radius: 20px; background: #eef8f4; border: 1px solid rgba(14,93,78,.16); padding: 14px; color: #0e5d4e; }
      .vts-manual-grid { display: grid; gap: 10px; margin-top: 12px; }
      .vts-link { color: #0e5d4e; font-weight: 800; text-decoration: none; }
      @media (max-width: 520px) {
        .vts-search-row { flex-direction: column; }
        .vts-result { grid-template-columns: 62px 1fr; }
        .vts-result img, .vts-result-placeholder { width: 62px; height: 62px; }
      }
    `;
    document.head.appendChild(style);
  }

  // ---- Verrou anti-boucle : quand on modifie le DOM nous-mêmes, on ignore l'observer ----
  let vitascanMutating = false;

  function ensureSearchUi() {
    const card = $('#ecran-nontrouve .carte-info');
    if (!card) return null;

    let box = $('#vitascan-product-search');
    if (box) return box; // deja construit -> on ne retouche plus rien (evite la boucle)

    vitascanMutating = true;
    try {
      const button = $('#nontrouve-chercher');
      if (button) {
        button.textContent = '🔍 Rechercher le produit';
        button.style.display = '';
      }

      box = document.createElement('div');
      box.id = 'vitascan-product-search';
      box.style.display = 'none';
      box.innerHTML = `
        <div class="vts-search-box">
          <p class="vts-search-title">Ajouter ce produit à VitaScan</p>
          <p class="vts-search-text">Écris le nom du produit. VitaScan va chercher dans Open Food Facts et te proposera des produits avec photo. Choisis le bon produit pour l'associer à ce code-barres.</p>
          <div class="vts-search-row">
            <input id="vitascan-search-input" class="vts-search-input" type="search" autocomplete="off" placeholder="Exemple : Coca-Cola zéro 33cl">
            <button id="vitascan-search-submit" class="vts-small-btn">Chercher</button>
          </div>
          <div id="vitascan-search-status"></div>
          <div id="vitascan-search-results"></div>
          <button id="vitascan-manual-open" class="vts-small-btn secondary" type="button">✍️ Ajouter manuellement</button>
          <div id="vitascan-manual-form" class="vts-manual-grid" style="display:none">
            <input id="vitascan-manual-name" class="vts-search-input" type="text" placeholder="Nom du produit">
            <input id="vitascan-manual-brand" class="vts-search-input" type="text" placeholder="Marque">
            <input id="vitascan-manual-image" class="vts-search-input" type="url" placeholder="Lien photo du produit, optionnel">
            <textarea id="vitascan-manual-ingredients" class="vts-search-input" rows="3" placeholder="Ingrédients, optionnel"></textarea>
            <button id="vitascan-manual-save" class="vts-small-btn" type="button">Enregistrer dans VitaScan</button>
          </div>
        </div>
      `;

      const offLink = $('#ecran-nontrouve a[href*="openfoodfacts"]');
      if (offLink) card.insertBefore(box, offLink);
      else card.appendChild(box);

      wireSearchUi();
    } finally {
      vitascanMutating = false;
    }
    return box;
  }

  function wireSearchUi() {
    const button = $('#nontrouve-chercher');
    const input = $('#vitascan-search-input');
    const submit = $('#vitascan-search-submit');
    const manualOpen = $('#vitascan-manual-open');
    const manualSave = $('#vitascan-manual-save');

    if (button && !button.__vitascanSearchBound) {
      button.__vitascanSearchBound = true;
      button.addEventListener('click', () => {
        const ui = ensureSearchUi();
        if (!ui) return;
        ui.style.display = ui.style.display === 'none' ? 'block' : 'none';
        if (ui.style.display !== 'none') setTimeout(() => $('#vitascan-search-input')?.focus(), 80);
      });
    }

    if (submit && !submit.__vitascanSearchBound) {
      submit.__vitascanSearchBound = true;
      submit.addEventListener('click', runSearch);
    }

    if (input && !input.__vitascanSearchBound) {
      input.__vitascanSearchBound = true;
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') runSearch();
      });
    }

    if (manualOpen && !manualOpen.__vitascanSearchBound) {
      manualOpen.__vitascanSearchBound = true;
      manualOpen.addEventListener('click', () => {
        const form = $('#vitascan-manual-form');
        if (!form) return;
        form.style.display = form.style.display === 'none' ? 'grid' : 'none';
      });
    }

    if (manualSave && !manualSave.__vitascanSearchBound) {
      manualSave.__vitascanSearchBound = true;
      manualSave.addEventListener('click', saveManualProduct);
    }
  }

  async function runSearch() {
    const barcode = currentNotFoundBarcode();
    const query = $('#vitascan-search-input')?.value?.trim() || '';
    const status = $('#vitascan-search-status');
    const results = $('#vitascan-search-results');
    const submit = $('#vitascan-search-submit');

    if (!barcode) {
      if (status) status.textContent = 'Code-barres introuvable. Retourne sur le produit non trouvé puis réessaie.';
      return;
    }
    if (query.length < 2) {
      if (status) status.textContent = 'Écris au moins 2 caractères pour lancer la recherche.';
      return;
    }

    if (submit) submit.disabled = true;
    if (status) status.textContent = 'Recherche en cours...';
    if (results) results.innerHTML = '';

    try {
      const searchUrl = 'https://world.openfoodfacts.org/cgi/search.pl?' + new URLSearchParams({
        search_terms: query,
        search_simple: '1',
        action: 'process',
        json: '1',
        page_size: '12',
        fields: 'code,product_name,product_name_fr,generic_name,generic_name_fr,brands,image_front_url,image_front_thumb_url,image_url,image_thumb_url,nutriscore_grade,nova_group,ecoscore_grade,nutriments,ingredients_text,ingredients_text_fr,categories,categories_tags,quantity'
      }).toString();

      const response = await fetch(searchUrl, { headers: { 'Accept': 'application/json' } });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      const products = Array.isArray(data.products) ? data.products.filter((p) => productName(p) !== 'Produit sans nom') : [];

      if (!products.length) {
        if (status) status.innerHTML = `Aucun résultat fiable trouvé. Essaie avec la marque ou le format, par exemple <b>${escapeHtml(query)} 500g</b>.`;
        renderGoogleHelper(query);
        return;
      }

      if (status) status.textContent = `${products.length} résultat(s) trouvé(s). Choisis le produit qui correspond à la photo.`;
      renderResults(products, barcode, query);
    } catch (error) {
      console.warn('[VitaScan] Erreur recherche produit', error);
      if (status) status.textContent = 'Impossible de lancer la recherche pour le moment. Vérifie ta connexion ou ajoute le produit manuellement.';
      renderGoogleHelper(query);
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  function renderGoogleHelper(query) {
    const results = $('#vitascan-search-results');
    if (!results) return;
    const googleUrl = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(query + ' produit alimentaire');
    results.innerHTML = `
      <div class="vts-added-card">
        Tu peux aussi ouvrir une recherche photo pour vérifier le produit :
        <a class="vts-link" href="${googleUrl}" target="_blank" rel="noopener">voir les images ↗</a>
      </div>
    `;
  }

  function renderResults(products, barcode, query) {
    const results = $('#vitascan-search-results');
    if (!results) return;

    const googleUrl = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(query + ' produit alimentaire');
    results.innerHTML = products.map((product, index) => {
      const name = productName(product);
      const image = productImage(product);
      const brand = product.brands || 'Marque inconnue';
      const quantity = product.quantity ? ` · ${product.quantity}` : '';
      const code = product.code ? ` · code ${product.code}` : '';
      const imgHtml = image
        ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(name)}" loading="lazy">`
        : `<div class="vts-result-placeholder">📦</div>`;

      return `
        <article class="vts-result" data-index="${index}">
          ${imgHtml}
          <div>
            <p class="vts-result-name">${escapeHtml(name)}</p>
            <p class="vts-result-meta">${escapeHtml(brand + quantity + code)}</p>
            <div class="vts-result-actions">
              <button class="vts-small-btn" data-vitascan-add="${index}" type="button">Ajouter à VitaScan</button>
              ${product.code ? `<a class="vts-small-btn secondary" href="https://world.openfoodfacts.org/product/${encodeURIComponent(product.code)}" target="_blank" rel="noopener">Fiche ↗</a>` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('') + `
      <div class="vts-added-card">
        Pas sûr du résultat ? <a class="vts-link" href="${googleUrl}" target="_blank" rel="noopener">ouvrir une recherche photo ↗</a>
      </div>
    `;

    $$('[data-vitascan-add]').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.getAttribute('data-vitascan-add'));
        saveSelectedProduct(barcode, products[index]);
      });
    });
  }

  function createLocalProductFromOff(barcode, sourceProduct) {
    const now = new Date().toISOString();
    return {
      code: barcode,
      product_name: productName(sourceProduct),
      product_name_fr: sourceProduct.product_name_fr || sourceProduct.product_name || productName(sourceProduct),
      brands: sourceProduct.brands || '',
      quantity: sourceProduct.quantity || '',
      image_url: sourceProduct.image_front_url || sourceProduct.image_url || sourceProduct.image_front_thumb_url || '',
      image_front_url: sourceProduct.image_front_url || sourceProduct.image_url || sourceProduct.image_front_thumb_url || '',
      image_front_thumb_url: sourceProduct.image_front_thumb_url || sourceProduct.image_thumb_url || sourceProduct.image_front_url || '',
      nutriscore_grade: sourceProduct.nutriscore_grade || '',
      nova_group: sourceProduct.nova_group || '',
      ecoscore_grade: sourceProduct.ecoscore_grade || '',
      nutriments: sourceProduct.nutriments || {},
      ingredients_text: productIngredients(sourceProduct),
      ingredients_text_fr: sourceProduct.ingredients_text_fr || productIngredients(sourceProduct),
      categories: sourceProduct.categories || '',
      categories_tags: sourceProduct.categories_tags || [],
      source: 'VitaScan - ajouté par recherche utilisateur',
      source_product_code: sourceProduct.code || '',
      added_at: now,
      updated_at: now,
      vitascan_status: 'pending_validation'
    };
  }

  async function saveSelectedProduct(barcode, sourceProduct) {
    if (!barcode || !sourceProduct) return;
    const localProduct = createLocalProductFromOff(barcode, sourceProduct);
    saveLocalProduct(localProduct);
    await trySaveToSupabase(localProduct);
    showAddedMessage(localProduct);
  }

  async function saveManualProduct() {
    const barcode = currentNotFoundBarcode();
    const name = $('#vitascan-manual-name')?.value?.trim() || '';
    const brand = $('#vitascan-manual-brand')?.value?.trim() || '';
    const image = $('#vitascan-manual-image')?.value?.trim() || '';
    const ingredients = $('#vitascan-manual-ingredients')?.value?.trim() || '';
    const status = $('#vitascan-search-status');

    if (!barcode) {
      if (status) status.textContent = 'Code-barres introuvable. Retourne sur le produit non trouvé puis réessaie.';
      return;
    }
    if (name.length < 2) {
      if (status) status.textContent = 'Ajoute au minimum le nom du produit.';
      return;
    }

    const now = new Date().toISOString();
    const localProduct = {
      code: barcode,
      product_name: name,
      product_name_fr: name,
      brands: brand,
      image_url: image,
      image_front_url: image,
      image_front_thumb_url: image,
      ingredients_text: ingredients,
      ingredients_text_fr: ingredients,
      nutriments: {},
      source: 'VitaScan - ajout manuel utilisateur',
      added_at: now,
      updated_at: now,
      vitascan_status: 'pending_validation'
    };

    saveLocalProduct(localProduct);
    await trySaveToSupabase(localProduct);
    showAddedMessage(localProduct);
  }

  function saveLocalProduct(localProduct) {
    const products = getCustomProducts();
    products[localProduct.code] = localProduct;
    setCustomProducts(products);

    const pending = getPendingProducts();
    const nextPending = pending.filter((item) => item.code !== localProduct.code);
    nextPending.unshift(localProduct);
    setPendingProducts(nextPending.slice(0, 100));
  }

  async function trySaveToSupabase(localProduct) {
    try {
      if (typeof Backend === 'undefined' || !Backend.actif ||
          typeof Backend.enregistrerSoumissionProduit !== 'function') return false;
      const resultat = await Backend.enregistrerSoumissionProduit({
        barcode: localProduct.code,
        productName: localProduct.product_name,
        brand: localProduct.brands,
        quantity: localProduct.quantity,
        notes: JSON.stringify({
          origine: localProduct.source,
          code_source: localProduct.source_product_code || null,
          image_proposee: localProduct.image_url || null,
          ingredients_proposes: localProduct.ingredients_text || null,
        }),
      });
      return resultat && resultat.ok === true;
    } catch (error) {
      console.warn('[VitaScan] Proposition conservée localement, envoi serveur indisponible.', error);
    }
    return false;
  }

  function showAddedMessage(product) {
    const results = $('#vitascan-search-results');
    const status = $('#vitascan-search-status');
    const name = productName(product);

    if (status) status.textContent = '';
    if (results) {
      results.innerHTML = `
        <div class="vts-added-card">
          <b>✅ Proposition enregistrée</b><br>
          <span>${escapeHtml(name)}</span><br>
          <span style="font-size:13px;color:#64736f">Code-barres associé : ${escapeHtml(product.code)}</span>
          <p style="font-size:13px;color:#64736f;margin-top:8px">Cette fiche reste en attente de validation et ne recevra aucune note avant vérification.</p>
          <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
            <button id="vitascan-show-added-product" class="vts-small-btn" type="button">Voir la fiche</button>
            <button id="vitascan-rescan-added-product" class="vts-small-btn secondary" type="button">Retour au scanner</button>
          </div>
        </div>
      `;
    }

    $('#vitascan-show-added-product')?.addEventListener('click', () => renderLocalProductCard(product));
    $('#vitascan-rescan-added-product')?.addEventListener('click', () => retryProductLookup(product.code));
  }

  async function retryProductLookup(barcode) {
    if (typeof App !== 'undefined' && typeof App.demarrerScan === 'function') {
      App.demarrerScan((code) => App.chargerProduit(code));
      return;
    }
    renderLocalProductCard(getCustomProducts()[barcode]);
  }

  function renderLocalProductCard(product) {
    if (!product) return;
    const content = $('#produit-contenu') || $('#ecran-nontrouve .carte-info');
    if (!content) return;
    const image = productImage(product);
    const img = image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(productName(product))}" style="max-width:160px;max-height:160px;object-fit:contain;border-radius:18px;background:#fbfaf7;border:1px solid rgba(0,0,0,.06);padding:8px">` : '<p style="font-size:44px">📦</p>';
    const ingredients = productIngredients(product);

    vitascanMutating = true;
    try {
      content.innerHTML = `
        <div class="carte-info">
          ${img}
          <h2 style="margin-bottom:6px">${escapeHtml(productName(product))}</h2>
          ${product.brands ? `<p class="aide">${escapeHtml(product.brands)}</p>` : ''}
          <p><b>Code-barres :</b> ${escapeHtml(product.code)}</p>
          ${ingredients ? `<p><b>Ingrédients :</b><br>${escapeHtml(ingredients)}</p>` : '<p class="aide">Ingrédients non renseignés.</p>'}
          <p class="aide"><b>Proposition non validée.</b> Aucune note ni recommandation n’est calculée avant vérification par VitaScan.</p>
        </div>
      `;
      const productScreen = $('#ecran-produit');
      if (productScreen) {
        $$('.ecran').forEach((screen) => screen.classList.remove('actif'));
        productScreen.classList.add('actif');
      }
    } finally {
      vitascanMutating = false;
    }
  }

  // ---- Observer CORRIGE : throttlé + ignore nos propres modifications + ne cible que l'ecran non-trouve ----
  function observeNotFoundScreen() {
    const cible = $('#ecran-nontrouve');
    if (!cible) return;

    let planifie = false;
    const observer = new MutationObserver(() => {
      if (vitascanMutating) return;         // on ignore nos propres changements -> plus de boucle
      if (planifie) return;                 // throttle : au plus une execution par frame
      planifie = true;
      requestAnimationFrame(() => {
        planifie = false;
        if (cible.classList.contains('actif')) ensureSearchUi();
      });
    });

    // On observe UNIQUEMENT l'ecran non-trouve, et seulement son attribut class (changement d'ecran)
    observer.observe(cible, { attributes: true, attributeFilter: ['class'] });
  }

  function init() {
    ensureSearchStyles();
    // On ne construit l'UI que si l'ecran non-trouve est deja visible ; sinon l'observer s'en charge.
    if ($('#ecran-nontrouve')?.classList.contains('actif')) ensureSearchUi();
    observeNotFoundScreen();

    window.VitaScanCustomProducts = {
      getAll: getCustomProducts,
      get: (barcode) => getCustomProducts()[normalizeBarcode(barcode)],
      save: saveLocalProduct,
      clear: () => {
        localStorage.removeItem(CUSTOM_PRODUCTS_KEY);
        localStorage.removeItem(PENDING_PRODUCTS_KEY);
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
