/* ============================================================
   API.JS — Accès à la base produits (OpenFoodFacts, données
   ouvertes). Les produits sont normalisés dans un format interne.
   ------------------------------------------------------------
   VERSION v2.1 : conserve nutriscore + ecoscore pour la fiche.
   ============================================================ */

function normalizeBarcode(barcode) {
  if (!barcode) return null;
  const cleanBarcode = String(barcode).trim().replace(/\D/g, '');
  return cleanBarcode.length > 0 ? cleanBarcode : null;
}

const Api = {
  cache: new Map(),
  cacheMax: 100,      // au-delà, on retire les entrées les plus anciennes
  timeoutMs: 10000,   // une requête qui dépasse 10 s est abandonnée (puis retentée 1×)

  async getJson(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    for (let essai = 0; essai < 2; essai++) {
      const controleur = new AbortController();
      const minuteur = setTimeout(() => controleur.abort(), this.timeoutMs);
      try {
        const rep = await fetch(url, { signal: controleur.signal });
        if (!rep.ok) throw new Error('reseau');
        const json = await rep.json();
        this.cache.set(url, json);
        // Map conserve l'ordre d'insertion : la 1re clé est la plus ancienne
        while (this.cache.size > this.cacheMax) {
          this.cache.delete(this.cache.keys().next().value);
        }
        return json;
      } catch (e) {
        if (essai === 1) throw e;
        await new Promise(r => setTimeout(r, 1200));
      } finally {
        clearTimeout(minuteur);
      }
    }
  },

  /* Nettoie une note A-E (OFF renvoie parfois 'unknown', 'not-applicable') */
  _noteAE(valeur) {
    const v = String(valeur || '').trim().toLowerCase();
    return /^[a-e]$/.test(v) ? v : null;
  },

  /* Transforme un produit OpenFoodFacts en objet VitaScan */
  normaliser(p) {
    if (!p) return null;
    const nut = p.nutriments || {};
    const additifsRenseignes = Array.isArray(p.additives_tags);
    const ingredientsTexte = p.ingredients_text_fr || p.ingredients_text || '';
    return {
      code: normalizeBarcode(p.code) || String(p.code || ''),
      nom: p.product_name_fr || p.product_name || '(sans nom)',
      marque: (p.brands || '').split(',')[0].trim(),
      image: p.image_front_url || p.image_url || '',
      imagePetite: p.image_front_small_url || p.image_front_url || p.image_url || '',
      quantite: p.quantity || '',
      nutriments: nut,
      nova: p.nova_group || null,
      nutriscore: this._noteAE(p.nutriscore_grade || p.nutrition_grades),
      ecoscore: this._noteAE(p.ecoscore_grade),
      nbIngredients: p.ingredients_n || null,
      ingredientsTexte,
      additifs: (p.additives_tags || []).map(tag => tag.replace('en:', '')),
      labels: p.labels_tags || [],
      allergenes: p.allergens_tags || [],
      analyse: p.ingredients_analysis_tags || [],
      categories: (p.categories_tags || []).filter(c => /^[a-z]{2}:[a-z0-9-]+$/.test(c)),
      magasins: p.stores_tags || [],
      donneesDisponibles: {
        additifs: additifsRenseignes || ingredientsTexte.trim().length > 0,
        ingredients: ingredientsTexte.trim().length > 0,
        nova: Number.isFinite(Number(p.nova_group)) && Number(p.nova_group) >= 1,
        nbIngredients: Number.isFinite(Number(p.ingredients_n)) && Number(p.ingredients_n) > 0,
      },
    };
  },

  _tags(valeur) {
    if (!valeur) return [];
    if (Array.isArray(valeur)) return valeur.filter(Boolean);
    return String(valeur).split(',').map(v => v.trim()).filter(Boolean);
  },

  normaliserDepuisVitaScan(ligne) {
    if (!ligne) return null;
    const payload = ligne.vitascan_payload && typeof ligne.vitascan_payload === 'object'
      ? ligne.vitascan_payload
      : null;
    // Sans payload, la table ne stocke ni additifs ni nb d'ingrédients :
    // le score serait faussé (20/20 en additifs). On ignore la ligne et
    // on laisse chargerProduit() repasser par Open Food Facts.
    if (!payload || !Array.isArray(payload.additifs)) return null;
    const produit = { ...payload };

    produit.code = normalizeBarcode(ligne.barcode || produit.code) || produit.code;
    produit.nutriments = produit.nutriments || {};
    produit.additifs = Array.isArray(produit.additifs) ? produit.additifs : [];
    produit.labels = Array.isArray(produit.labels) ? produit.labels : [];
    produit.allergenes = Array.isArray(produit.allergenes) ? produit.allergenes : [];
    produit.analyse = Array.isArray(produit.analyse) ? produit.analyse : [];
    produit.categories = Array.isArray(produit.categories) ? produit.categories : [];
    produit.magasins = Array.isArray(produit.magasins) ? produit.magasins : [];
    produit.donneesDisponibles = produit.donneesDisponibles || {
      additifs: !!produit.ingredientsTexte || produit.additifs.length > 0,
      ingredients: !!produit.ingredientsTexte,
      nova: Number.isFinite(Number(produit.nova)) && Number(produit.nova) >= 1,
      nbIngredients: Number.isFinite(Number(produit.nbIngredients)) && Number(produit.nbIngredients) > 0,
    };
    // au cas où le payload ancien n'a pas ces champs
    if (produit.nutriscore === undefined) produit.nutriscore = this._noteAE(ligne.nutrition_grade);
    if (produit.ecoscore === undefined) produit.ecoscore = this._noteAE(ligne.ecoscore_grade);
    produit._origineRecherche = 'vitascan';
    produit._sourceVitaScan = ligne.source || 'vitascan';
    return produit;
  },

  mapperOpenFoodFactsPourVitaScan(offProduct, normalizedBarcode, produitNormalise) {
    const payload = { ...produitNormalise };
    delete payload._origineRecherche;
    delete payload._sourceVitaScan;

    return {
      barcode: normalizedBarcode,
      product_name: offProduct.product_name || offProduct.product_name_fr || null,
      brand: offProduct.brands || null,
      quantity: offProduct.quantity || null,
      image_url: offProduct.image_front_url || offProduct.image_url || null,
      ingredients_text: offProduct.ingredients_text_fr || offProduct.ingredients_text || null,
      nutrition_grade: offProduct.nutriscore_grade || offProduct.nutrition_grades || null,
      nova_group: offProduct.nova_group || null,
      ecoscore_grade: offProduct.ecoscore_grade || null,
      categories: offProduct.categories || (offProduct.categories_tags || []).join(',') || null,
      labels: offProduct.labels || (offProduct.labels_tags || []).join(',') || null,
      allergens: offProduct.allergens || (offProduct.allergens_tags || []).join(',') || null,
      nutriments: offProduct.nutriments || {},
      vitascan_payload: payload,
      source: 'openfoodfacts',
      status: 'validated',
    };
  },

  async chargerProduitOpenFoodFacts(code) {
    const normalizedBarcode = normalizeBarcode(code);
    if (!normalizedBarcode) return null;
    const url = 'https://world.openfoodfacts.org/api/v0/product/' +
      encodeURIComponent(normalizedBarcode) + '.json?fields=' + CONFIG.api.champs;
    const json = await this.getJson(url);
    if (json.status !== 1 || !json.product) return null;
    const produit = this.normaliser({ ...json.product, code: normalizedBarcode });
    return { produit, brut: json.product };
  },

  async chargerProduit(code) {
    const normalizedBarcode = normalizeBarcode(code);
    if (!normalizedBarcode) return null;

    if (typeof Backend !== 'undefined' && Backend.actif) {
      try {
        const ligne = await Backend.chercherProduitVitaScan(normalizedBarcode);
        const produitVitaScan = this.normaliserDepuisVitaScan(ligne);
        if (produitVitaScan) return produitVitaScan;
      } catch (e) {
        console.warn('Recherche VitaScan indisponible, repli Open Food Facts', e);
      }
    }

    const resultatOff = await this.chargerProduitOpenFoodFacts(normalizedBarcode);
    if (!resultatOff) return null;

    const produit = resultatOff.produit;
    produit._origineRecherche = 'openfoodfacts';

    if (typeof Backend !== 'undefined' && Backend.actif) {
      try {
        const ligne = this.mapperOpenFoodFactsPourVitaScan(resultatOff.brut, normalizedBarcode, produit);
        const enregistre = await Backend.sauverProduitVitaScan(ligne);
        if (enregistre) produit._origineRecherche = 'openfoodfacts_saved';
      } catch (e) {
        console.warn('Produit Open Food Facts non sauvegarde dans VitaScan', e);
      }
    }

    return produit;
  },

  async rechercherParNom(texte) {
    const url = CONFIG.api.recherche + '?action=process&json=1&page_size=20' +
      '&search_terms=' + encodeURIComponent(texte) +
      '&fields=' + CONFIG.api.champs;
    const json = await this.getJson(url);
    return (json.products || []).map(p => this.normaliser(p)).filter(p => p && p.nom !== '(sans nom)');
  },

  _normaliserTexteRecherche(texte) {
    return String(texte || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  },

  _similariteTexte(a, b) {
    const motsA = this._normaliserTexteRecherche(a).split(' ').filter(m => m.length > 1);
    const motsB = new Set(this._normaliserTexteRecherche(b).split(' ').filter(m => m.length > 1));
    if (!motsA.length || !motsB.size) return 0;
    const communs = motsA.filter(m => motsB.has(m)).length;
    return Math.round((communs / Math.max(motsA.length, motsB.size)) * 100);
  },

  _sourceDepuisUrl(url, defaut) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch (e) {
      return defaut || 'Source';
    }
  },

  _normaliserImageResultat(item) {
    if (!item) return null;
    const imageUrl = item.image_url || item.image || item.thumbnail_url || item.link || item.url;
    if (!imageUrl) return null;
    const sourceUrl = item.source_url || item.context_url || item.product_url || item.url || '';
    return {
      image_url: imageUrl,
      thumbnail_url: item.thumbnail_url || item.thumbnail || imageUrl,
      title: item.title || item.name || item.product_name || t('resultatImageProduit'),
      source_name: item.source_name || item.displayLink || this._sourceDepuisUrl(sourceUrl, item.provider),
      source_url: sourceUrl,
      provider: item.provider || 'search_api',
      product: item.product || null,
    };
  },

  _imagesDepuisOpenFoodFacts(produits) {
    return produits
      .filter(p => p && (p.image || p.imagePetite))
      .map(p => this._normaliserImageResultat({
        image_url: p.image || p.imagePetite,
        thumbnail_url: p.imagePetite || p.image,
        title: [p.nom, p.marque, p.quantite].filter(Boolean).join(' - '),
        source_name: 'Open Food Facts',
        source_url: 'https://world.openfoodfacts.org/product/' + encodeURIComponent(p.code || ''),
        provider: 'openfoodfacts',
        product: p,
      }))
      .filter(Boolean);
  },

  async rechercherImagesProduit(nomProduit) {
    const recherche = String(nomProduit || '').trim();
    if (!recherche) return [];

    if (typeof Backend !== 'undefined' && Backend.actif) {
      try {
        const data = await Backend.rechercherImagesProduitInternet(recherche);
        const images = Array.isArray(data) ? data : (data && data.images);
        if (Array.isArray(images) && images.length) {
          return images.map(i => this._normaliserImageResultat(i)).filter(Boolean).slice(0, 12);
        }
      } catch (e) {
        console.warn('Recherche images serveur indisponible, repli Open Food Facts', e);
      }
    }

    if (!CONFIG.rechercheInternet.enableOpenFoodFactsFallback) return [];
    const produits = await this.rechercherParNom(recherche);
    return this._imagesDepuisOpenFoodFacts(produits).slice(0, 12);
  },

  _sourcesDepuisProduit(produit, searchedName, selectedImage) {
    if (!produit) return [];
    const matched = [];
    if (this._similariteTexte(searchedName, produit.nom) >= 45) matched.push('product_name');
    if (produit.marque) matched.push('brand');
    if (produit.quantite) matched.push('quantity');
    if (produit.ingredientsTexte) matched.push('ingredients');
    if (selectedImage && selectedImage.image_url) matched.push('image');
    return [{
      name: selectedImage && selectedImage.source_name ? selectedImage.source_name : 'Open Food Facts',
      url: selectedImage && selectedImage.source_url
        ? selectedImage.source_url
        : 'https://world.openfoodfacts.org/product/' + encodeURIComponent(produit.code || ''),
      matched_fields: matched,
      retrieved_at: new Date().toISOString(),
    }];
  },

  _calculerConfianceRecherche({ searchedName, selectedImage, productData, sources }) {
    let score = 0;
    const nbSources = Array.isArray(sources) ? sources.length : 0;
    const sourceMatches = (sources || []).reduce((total, s) =>
      total + ((s.matched_fields || []).length), 0);

    score += Math.min(30, nbSources * 12);
    score += Math.min(25, sourceMatches * 4);
    score += Math.min(25, this._similariteTexte(searchedName, productData.product_name || productData.nom));
    if (productData.brand || productData.marque) score += 8;
    if (productData.quantity || productData.quantite) score += 6;
    if (selectedImage && selectedImage.image_url) score += 6;

    return Math.max(0, Math.min(100, Math.round(score)));
  },

  _ligneRechercheInternet({ barcode, searchedName, selectedImage, productData, sources, confidenceScore, status, researchResult }) {
    const produit = productData && productData.nom ? productData : this.normaliser(productData);
    const payload = produit ? { ...produit } : null;
    if (payload) {
      delete payload._origineRecherche;
      delete payload._sourceVitaScan;
    }
    return {
      barcode,
      product_name: (produit && produit.nom) || productData.product_name || searchedName || null,
      brand: (produit && produit.marque) || productData.brand || null,
      quantity: (produit && produit.quantite) || productData.quantity || null,
      image_url: (selectedImage && selectedImage.image_url) || (produit && produit.image) || productData.image_url || null,
      ingredients_text: (produit && produit.ingredientsTexte) || productData.ingredients_text || null,
      nutrition_grade: productData.nutrition_grade || productData.nutrition_grades || (produit && produit.nutriscore) || null,
      nova_group: (produit && produit.nova) || productData.nova_group || null,
      ecoscore_grade: (produit && produit.ecoscore) || productData.ecoscore_grade || null,
      categories: Array.isArray(produit && produit.categories) ? produit.categories.join(',') : (productData.categories || null),
      labels: Array.isArray(produit && produit.labels) ? produit.labels.join(',') : (productData.labels || null),
      allergens: Array.isArray(produit && produit.allergenes) ? produit.allergenes.join(',') : (productData.allergens || null),
      nutriments: (produit && produit.nutriments) || productData.nutriments || {},
      vitascan_payload: payload,
      source: 'internet_research',
      status,
      confidence_score: confidenceScore,
      sources,
      selected_image_url: selectedImage && selectedImage.image_url ? selectedImage.image_url : null,
      internet_research_data: researchResult,
      last_verified_at: new Date().toISOString(),
      verification_count: sources.length,
    };
  },

  async enrichirProduitIntrouvable({ barcode, searchedName, selectedImage, onStep }) {
    const code = normalizeBarcode(barcode);
    const nom = String(searchedName || '').trim();
    if (!code || !nom || !selectedImage) return { status: 'failed', confidence_score: 0, sources: [] };

    const step = async (cle) => {
      if (typeof onStep === 'function') await onStep(cle);
    };

    let job = null;
    if (typeof Backend !== 'undefined' && Backend.actif) {
      job = await Backend.creerResearchJob({
        barcode: code,
        searched_name: nom,
        selected_image_url: selectedImage.image_url,
        status: 'searching',
      });
    }

    await step('rechercheEtapeAnalyseImage');
    let resultatServeur = null;
    if (typeof Backend !== 'undefined' && Backend.actif) {
      try {
        resultatServeur = await Backend.rechercherInfosProduitInternet({
          barcode: code,
          searched_name: nom,
          selected_image: selectedImage,
          job_id: job && job.id,
        });
      } catch (e) {
        console.warn('Recherche internet serveur indisponible, repli local prudent', e);
      }
    }

    await step('rechercheEtapeInfosInternet');
    let productData = null;
    let sources = [];
    let trustedSaved = false;
    let rawResult = null;

    if (resultatServeur && typeof resultatServeur === 'object') {
      rawResult = resultatServeur;
      productData = resultatServeur.product || resultatServeur.product_data || null;
      sources = Array.isArray(resultatServeur.sources) ? resultatServeur.sources : [];
      trustedSaved = resultatServeur.saved === true || resultatServeur.product_saved === true;
    }

    if (!productData) {
      const produits = await this.rechercherParNom(nom);
      productData = selectedImage.product || produits[0] || null;
      sources = this._sourcesDepuisProduit(productData, nom, selectedImage);
      rawResult = { provider: 'openfoodfacts_fallback', product: productData, selected_image: selectedImage };
    }

    await step('rechercheEtapeComparaison');
    if (!productData) {
      const failed = { status: 'failed', confidence_score: 0, sources: [], research_result: rawResult };
      if (job && Backend.actif) await Backend.mettreAJourResearchJob(job.id, failed);
      return failed;
    }

    await step('rechercheEtapeFiabilite');
    const scoreServeur = Number.isFinite(resultatServeur && resultatServeur.confidence_score)
      ? resultatServeur.confidence_score
      : null;
    const confidenceScore = scoreServeur === null
      ? this._calculerConfianceRecherche({ searchedName: nom, selectedImage, productData, sources })
      : Math.max(0, Math.min(100, Math.round(scoreServeur)));
    const seuil = CONFIG.rechercheInternet.minConfidenceAutoValidate;
    const sourcesMin = CONFIG.rechercheInternet.minSourcesAutoValidate;
    const assezFiable = confidenceScore >= seuil && sources.length >= sourcesMin;
    const status = assezFiable && trustedSaved ? 'validated' : 'needs_review';

    await step(status === 'validated' ? 'rechercheEtapeAjout' : 'rechercheEtapeVerification');
    const ligne = this._ligneRechercheInternet({
      barcode: code,
      searchedName: nom,
      selectedImage,
      productData,
      sources,
      confidenceScore,
      status,
      researchResult: rawResult,
    });

    let enregistre = status === 'validated';
    if (typeof Backend !== 'undefined' && Backend.actif) {
      // En attente, le job lié à l'utilisateur est le dossier de validation.
      // Il ne faut jamais insérer cette fiche dans vitascan_products depuis le client.
      if (status === 'needs_review') enregistre = !!job;
      await Backend.mettreAJourResearchJob(job && job.id, {
        status,
        confidence_score: confidenceScore,
        sources,
        research_result: rawResult,
      });
    }

    return {
      status: enregistre ? status : 'failed',
      confidence_score: confidenceScore,
      sources,
      product: productData,
      saved: status === 'validated',
      needs_review: enregistre && status === 'needs_review',
    };
  },

  meilleureCategorie(produit, position = 0) {
    const cats = produit.categories;
    if (!cats.length) return null;
    const idx = cats.length - 1 - position;
    return idx >= 0 ? cats[idx] : null;
  },

  async chercherMemeCategorie(produit) {
    const cats = [];
    for (let i = 0; i < 4; i++) {
      const c = this.meilleureCategorie(produit, i);
      if (c && !cats.includes(c)) cats.push(c);
    }
    if (!cats.length) return [];

    const parCode = new Map();
    for (const cat of cats) {
      const url = CONFIG.api.rechercheV2 +
        '?page_size=' + CONFIG.alternatives.tailleRequete +
        '&fields=' + CONFIG.api.champs +
        '&categories_tags=' + encodeURIComponent(cat);
      try {
        const json = await this.getJson(url);
        for (const brut of (json.products || [])) {
          const p = this.normaliser(brut);
          if (p && p.code !== produit.code && p.nom !== '(sans nom)' && !parCode.has(p.code)) {
            parCode.set(p.code, p);
          }
        }
      } catch (e) { /* catégorie suivante */ }
      if (parCode.size >= 15) break;
    }
    return [...parCode.values()];
  },
};
