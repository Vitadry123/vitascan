/* ============================================================
   SCORE.JS — Le score VitaScan (0-100), les points positifs /
   négatifs, l'explication en langage simple, les alertes selon
   les préférences, et le moteur "pourquoi cette alternative
   est meilleure". Les seuils se règlent dans config.js.
   ============================================================ */

const Score = {

  /* ---------- Outils ---------- */
  valeurConnue(valeur) {
    return valeur !== undefined && valeur !== null && valeur !== '' && Number.isFinite(Number(valeur));
  },

  bande(score) {
    return CONFIG.bandes.find(b => score >= b.min) || CONFIG.bandes[CONFIG.bandes.length - 1];
  },

  // Points d'un nutriment : interpolation entre les seuils
  pointsNutriment(def, valeur) {
    if (!this.valeurConnue(valeur)) return def.max * 0.5; // inconnu : neutre
    const s = def.seuils;
    let ratio; // 1 = parfait, 0 = très mauvais
    if (def.sens === 'moins') {
      if (valeur <= s[0]) ratio = 1;
      else if (valeur >= s[3]) ratio = 0;
      else if (valeur <= s[1]) ratio = 0.75 + 0.25 * (s[1] - valeur) / (s[1] - s[0]);
      else if (valeur <= s[2]) ratio = 0.4 + 0.35 * (s[2] - valeur) / (s[2] - s[1]);
      else ratio = 0.4 * (s[3] - valeur) / (s[3] - s[2]);
    } else {
      if (valeur >= s[3]) ratio = 1;
      else if (valeur <= s[0]) ratio = 0;
      else if (valeur >= s[2]) ratio = 0.75 + 0.25 * (valeur - s[2]) / (s[3] - s[2]);
      else if (valeur >= s[1]) ratio = 0.4 + 0.35 * (valeur - s[1]) / (s[2] - s[1]);
      else ratio = 0.4 * (valeur - s[0]) / (s[1] - s[0]);
    }
    return def.max * Math.max(0, Math.min(1, ratio));
  },

  // Niveau qualitatif 0 (très bon) → 3 (mauvais) pour l'affichage
  niveauNutriment(def, valeur) {
    if (!this.valeurConnue(valeur)) return null;
    const s = def.seuils;
    if (def.sens === 'moins') {
      if (valeur <= s[0]) return 0;
      if (valeur <= s[1]) return 1;
      if (valeur <= s[2]) return 2;
      return 3;
    }
    if (valeur >= s[2]) return 0;
    if (valeur >= s[1]) return 1;
    if (valeur >= s[0]) return 2;
    return 3;
  },

  infosAdditif(code) {
    const base = CONFIG.additifs[code] || CONFIG.additifs[code.replace(/[a-z]+$/, '')];
    return base || { nom: code.toUpperCase(), niveau: 'inconnu' };
  },

  estBio(produit) {
    return produit.labels.some(l => l.includes('organic') || l.includes('bio-'));
  },

  contientPalme(produit) {
    return produit.analyse.includes('en:palm-oil');
  },

  /* Une absence de donnée n'est jamais assimilée à une valeur nulle.
     La note n'est publiée que si au moins 4 nutriments sur 6 et les
     informations de composition nécessaires aux additifs sont connus. */
  completude(produit) {
    const definitions = Object.values(CONFIG.score.nutriments);
    const nutrimentsConnus = definitions.filter(def => {
      const valeur = produit.nutriments && produit.nutriments[def.cle];
      return this.valeurConnue(valeur);
    }).length;
    const disponibilite = produit.donneesDisponibles || {};
    const compositionConnue = disponibilite.additifs === true ||
      (typeof produit.ingredientsTexte === 'string' && produit.ingredientsTexte.trim().length > 0);
    const novaConnue = disponibilite.nova === true ||
      (Number.isFinite(Number(produit.nova)) && Number(produit.nova) >= 1);
    const listeConnue = disponibilite.nbIngredients === true ||
      (Number.isFinite(Number(produit.nbIngredients)) && Number(produit.nbIngredients) > 0);
    const pourcentage = Math.round(
      (nutrimentsConnus / definitions.length) * 55 +
      (compositionConnue ? 20 : 0) +
      (novaConnue ? 15 : 0) +
      (listeConnue ? 10 : 0)
    );
    return {
      notable: nutrimentsConnus >= 4 && compositionConnue,
      pourcentage,
      nutrimentsConnus,
      nutrimentsAttendus: definitions.length,
      compositionConnue,
      novaConnue,
      listeConnue,
    };
  },

  /* ---------- Analyse complète d'un produit ---------- */
  analyser(produit) {
    const C = CONFIG.score;
    const nut = produit.nutriments;
    const completude = this.completude(produit);
    const detail = { nutrition: 0, additifs: 0, transformation: 0, simplicite: 0 };

    // 1) Nutriments (55 pts)
    const nutriments = [];
    for (const [id, def] of Object.entries(C.nutriments)) {
      const valeur = nut[def.cle];
      detail.nutrition += this.pointsNutriment(def, valeur);
      nutriments.push({
        id, valeur: this.valeurConnue(valeur) ? Number(valeur) : null,
        unite: id === 'calories' ? 'kcal' : 'g',
        niveau: this.niveauNutriment(def, valeur),
        sens: def.sens,
      });
    }

    // 2) Additifs (20 pts)
    const additifs = produit.additifs.map(code => ({ code, ...this.infosAdditif(code) }));
    let malus = 0;
    for (const a of additifs) malus += C.additifs.malusParNiveau[a.niveau] ?? 2;
    detail.additifs = completude.compositionConnue
      ? Math.max(0, C.additifs.max - malus)
      : null;

    // 3) Transformation (15 pts)
    detail.transformation = completude.novaConnue
      ? (C.transformation.parNova[produit.nova] ?? C.transformation.inconnu)
      : null;

    // 4) Simplicité de la liste d'ingrédients (10 pts)
    const n = produit.nbIngredients;
    if (!n) detail.simplicite = null;
    else {
      const idx = C.simplicite.seuils.findIndex(s => n <= s);
      detail.simplicite = C.simplicite.points[idx === -1 ? C.simplicite.points.length - 1 : idx];
    }

    // 5) Malus huile de palme
    const palme = this.contientPalme(produit);
    let score = detail.nutrition +
      (detail.additifs ?? C.additifs.max * 0.5) +
      (detail.transformation ?? C.transformation.inconnu) +
      (detail.simplicite ?? C.simplicite.inconnu);
    if (palme) score -= C.malusHuileDePalme;
    score = completude.notable ? Math.round(Math.max(0, Math.min(100, score))) : null;

    const analyse = {
      score,
      notable: completude.notable,
      completude,
      bande: completude.notable ? this.bande(score) : { id: 'inconnu', couleur: '#70817b' },
      detail, nutriments, additifs, palme,
      bio: this.estBio(produit),
      nbAdditifsRisque: additifs.filter(a => a.niveau === 'eleve' || a.niveau === 'modere').length,
    };
    analyse.positifs = this.pointsPositifs(produit, analyse);
    analyse.negatifs = this.pointsNegatifs(produit, analyse);
    analyse.explication = this.explication(analyse);
    analyse.alertes = this.alertesPreferences(produit, analyse);
    return analyse;
  },

  /* ---------- Points positifs / négatifs ---------- */
  valNut(analyse, id) { return analyse.nutriments.find(x => x.id === id); },

  pointsPositifs(produit, analyse) {
    const p = [];
    const v = (id) => this.valNut(analyse, id);
    if (v('sucre').niveau === 0 && v('sucre').valeur !== null) p.push(t('positifs.peuSucre'));
    if (v('sel').niveau === 0 && v('sel').valeur !== null) p.push(t('positifs.peuSel'));
    if (v('satures').niveau === 0 && v('satures').valeur !== null) p.push(t('positifs.peuGras'));
    if (v('calories').niveau === 0 && v('calories').valeur !== null) p.push(t('positifs.peuCalorique'));
    if (v('fibres').niveau <= 1 && v('fibres').valeur !== null) p.push(t('positifs.richeFibres'));
    if (v('proteines').niveau <= 1 && v('proteines').valeur !== null) p.push(t('positifs.richeProteines'));
    if (analyse.completude.compositionConnue && !analyse.additifs.length) p.push(t('positifs.sansAdditif'));
    if (produit.nova && produit.nova <= 2) p.push(t('positifs.peuTransforme'));
    if (analyse.bio) p.push(t('positifs.bio'));
    if (produit.nbIngredients && produit.nbIngredients <= 5) p.push(t('positifs.listeCourte'));
    return p;
  },

  pointsNegatifs(produit, analyse) {
    const n = [];
    const v = (id) => this.valNut(analyse, id);
    if (v('sucre').niveau === 3) n.push(t('negatifs.tropSucre'));
    if (v('sel').niveau === 3) n.push(t('negatifs.tropSel'));
    if (v('satures').niveau === 3) n.push(t('negatifs.tropGras'));
    if (v('calories').niveau === 3) n.push(t('negatifs.tropCalorique'));
    if (v('fibres').niveau === 3 && v('fibres').valeur !== null) n.push(t('negatifs.peuFibres'));
    if (analyse.additifs.some(a => a.niveau === 'eleve')) n.push(t('negatifs.additifsRisque'));
    else if (analyse.additifs.length >= 4) n.push(t('negatifs.beaucoupAdditifs'));
    if (produit.nova === 4) n.push(t('negatifs.ultraTransforme'));
    if (analyse.palme) n.push(t('negatifs.huileDePalme'));
    if (produit.nbIngredients && produit.nbIngredients > 16) n.push(t('negatifs.listeLongue'));
    return n;
  },

  /* ---------- Explication en langage simple ---------- */
  explication(analyse) {
    if (!analyse.notable) return t('noteIndisponibleExplication');
    const positif = analyse.positifs.slice(0, 2).join(', ').toLowerCase() || '—';
    const negatif = analyse.negatifs.slice(0, 2).join(', ').toLowerCase() || '—';
    return t('explications.' + analyse.bande.id, { positif, negatif });
  },

  /* ---------- Alertes selon les préférences de l'utilisateur ---------- */
  alertesPreferences(produit, analyse) {
    const alertes = [];
    const P = Profil.prefs;
    const v = (id) => this.valNut(analyse, id);
    const a = produit.analyse; // ingredients_analysis_tags

    if ((P.moinsSucre || P.diabeteLeger || P.enfants) && v('sucre').niveau === 3)
      alertes.push(t('conflit.' + (P.diabeteLeger ? 'diabeteLeger' : P.moinsSucre ? 'moinsSucre' : 'enfants')));
    if (P.moinsSel && v('sel').niveau === 3) alertes.push(t('conflit.moinsSel'));
    if (P.moinsGras && v('satures').niveau === 3) alertes.push(t('conflit.moinsGras'));
    if (P.sansGluten && produit.allergenes.includes('en:gluten')) alertes.push(t('conflit.sansGluten'));
    if (P.sansLactose && produit.allergenes.includes('en:milk')) alertes.push(t('conflit.sansLactose'));
    if (P.vegan && a.includes('en:non-vegan')) alertes.push(t('conflit.vegan'));
    if (P.vegetarien && a.includes('en:non-vegetarian')) alertes.push(t('conflit.vegetarien'));
    if (P.bio && !analyse.bio) alertes.push(t('conflit.bio'));
    if (P.sansPalme && analyse.palme) alertes.push(t('conflit.sansPalme'));
    if (P.sansEdulcorant && produit.additifs.some(c => CONFIG.edulcorants.includes(c))) alertes.push(t('conflit.sansEdulcorant'));
    if (P.sansColorant && produit.additifs.some(c => /^e1[0-8]\d/.test(c))) alertes.push(t('conflit.sansColorant'));
    if (P.sansAdditifsRisque && analyse.additifs.some(x => x.niveau === 'eleve')) alertes.push(t('conflit.sansAdditifsRisque'));
    return [...new Set(alertes)];
  },

  /* Un produit candidat viole-t-il une préférence stricte ? (filtre alternatives) */
  violePreferenceStricte(produit, analyse) {
    const P = Profil.prefs;
    const a = produit.analyse;
    if (P.sansGluten && produit.allergenes.includes('en:gluten')) return true;
    if (P.sansLactose && produit.allergenes.includes('en:milk')) return true;
    if (P.vegan && a.includes('en:non-vegan')) return true;
    if (P.vegetarien && a.includes('en:non-vegetarian')) return true;
    if (P.sansPalme && analyse.palme) return true;
    if (P.sansEdulcorant && produit.additifs.some(c => CONFIG.edulcorants.includes(c))) return true;
    if (P.sansColorant && produit.additifs.some(c => /^e1[0-8]\d/.test(c))) return true;
    if (P.sansAdditifsRisque && analyse.additifs.some(x => x.niveau === 'eleve')) return true;
    return false;
  },

  /* Bonus de classement selon les préférences (alternatives) */
  bonusPreferences(analyse) {
    const P = Profil.prefs;
    let bonus = 0;
    const v = (id) => this.valNut(analyse, id);
    const nv = (id) => v(id).niveau === null ? 1.5 : v(id).niveau;
    if (P.moinsSucre || P.diabeteLeger || P.pertePoids || P.enfants) bonus += (3 - nv('sucre')) * 2;
    if (P.moinsSel) bonus += (3 - nv('sel')) * 2;
    if (P.moinsGras || P.pertePoids) bonus += (3 - nv('satures')) * 2;
    if (P.plusFibres || P.equilibre) bonus += (3 - nv('fibres')) * 2;
    if (P.plusProteines || P.sport) bonus += (3 - nv('proteines')) * 2;
    if (P.pertePoids) bonus += (3 - nv('calories')) * 2;
    if (P.bio && analyse.bio) bonus += 5;
    return bonus;
  },

  /* ---------- "Pourquoi c'est mieux" : raisons concrètes ---------- */
  raisons(analyseRef, produitRef, analyseAlt, produitAlt) {
    const raisons = [];
    const nr = produitRef.nutriments, na = produitAlt.nutriments;
    const pct = (a, b) => Math.round((1 - a / b) * 100);

    if (nr.sugars_100g > 3 && na.sugars_100g >= 0 && na.sugars_100g < nr.sugars_100g * 0.75)
      raisons.push({ texte: t('raisons.moinsSucre', { n: pct(na.sugars_100g, nr.sugars_100g) }), poids: pct(na.sugars_100g, nr.sugars_100g) });
    if (nr.salt_100g > 0.5 && na.salt_100g >= 0 && na.salt_100g < nr.salt_100g * 0.75)
      raisons.push({ texte: t('raisons.moinsSel', { n: pct(na.salt_100g, nr.salt_100g) }), poids: pct(na.salt_100g, nr.salt_100g) });
    if (nr['saturated-fat_100g'] > 2 && na['saturated-fat_100g'] >= 0 && na['saturated-fat_100g'] < nr['saturated-fat_100g'] * 0.75)
      raisons.push({ texte: t('raisons.moinsGras', { n: pct(na['saturated-fat_100g'], nr['saturated-fat_100g']) }), poids: pct(na['saturated-fat_100g'], nr['saturated-fat_100g']) });
    if (na.fiber_100g > 1 && nr.fiber_100g >= 0 && na.fiber_100g >= Math.max(1, nr.fiber_100g) * 1.8) {
      const fois = (na.fiber_100g / Math.max(0.5, nr.fiber_100g)).toFixed(1).replace('.0', '');
      raisons.push({ texte: t('raisons.plusFibres', { n: fois }), poids: 40 });
    }
    if (na.proteins_100g > nr.proteins_100g * 1.4 && na.proteins_100g > 5)
      raisons.push({ texte: t('raisons.plusProteines', { n: Math.round((na.proteins_100g / nr.proteins_100g - 1) * 100) }), poids: 25 });
    if (nr['energy-kcal_100g'] > 250 && na['energy-kcal_100g'] > 0 && na['energy-kcal_100g'] < nr['energy-kcal_100g'] * 0.75)
      raisons.push({ texte: t('raisons.moinsCalories', { n: pct(na['energy-kcal_100g'], nr['energy-kcal_100g']) }), poids: 20 });

    const nbRef = analyseRef.additifs.length, nbAlt = analyseAlt.additifs.length;
    if (nbRef > 0 && nbAlt === 0) raisons.push({ texte: t('raisons.aucunAdditif'), poids: 50 });
    else if (nbAlt < nbRef - 1) raisons.push({ texte: t('raisons.moinsAdditifs', { a: nbAlt, b: nbRef }), poids: 30 });

    if (produitRef.nova === 4 && produitAlt.nova && produitAlt.nova < 4)
      raisons.push({ texte: t('raisons.moinsTransforme'), poids: 35 });
    if (produitRef.nbIngredients > 10 && produitAlt.nbIngredients && produitAlt.nbIngredients < produitRef.nbIngredients * 0.6)
      raisons.push({ texte: t('raisons.listePlusCourte'), poids: 15 });

    return raisons.sort((a, b) => b.poids - a.poids).slice(0, 3).map(r => r.texte);
  },

  /* ---------- Moteur d'alternatives ----------
     On exige d'abord un gros écart de score (+8), puis on
     assouplit progressivement (+4, puis +1) si rien n'est trouvé.
     Une alternative doit TOUJOURS avoir une raison concrète
     (« −45 % de sucre »…), jamais juste « meilleur score ». */
  choisirAlternatives(produitRef, analyseRef, candidats) {
    if (!analyseRef || !analyseRef.notable) return [];
    // pré-analyse une seule fois
    const evalues = candidats.map(cand => {
      const analyse = this.analyser(cand);
      if (!analyse.notable) return null;
      if (this.violePreferenceStricte(cand, analyse)) return null;
      const raisons = this.raisons(analyseRef, produitRef, analyse, cand);
      if (!raisons.length) return null;
      return { produit: cand, analyse, raisons, rang: analyse.score + this.bonusPreferences(analyse) };
    }).filter(Boolean);

    for (const ecart of CONFIG.alternatives.ecartsProgressifs) {
      const retenues = evalues.filter(e => e.analyse.score >= analyseRef.score + ecart);
      if (retenues.length) {
        return retenues.sort((a, b) => b.rang - a.rang).slice(0, CONFIG.alternatives.nombre);
      }
    }
    return [];
  },

  /* ---------- Comparaison de deux produits ---------- */
  comparer(pA, aA, pB, aB) {
    if (!aA.notable || !aB.notable) return { gagnant: null, raisons: [], comparable: false };
    const gagnant = aA.score === aB.score ? null : (aA.score > aB.score ? 'A' : 'B');
    let raisons = [];
    if (gagnant) {
      const [pref, aref, palt, aalt] = gagnant === 'A' ? [pB, aB, pA, aA] : [pA, aA, pB, aB];
      raisons = this.raisons(aref, pref, aalt, palt);
    }
    return { gagnant, raisons, comparable: true };
  },
};
