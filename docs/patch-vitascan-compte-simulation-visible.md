# Patch VitaScan — rendre les comptes de simulation visibles dans Supabase

Ce patch suppose que tu as exécuté `supabase-setup-vitascan-visible-simulation.sql` dans Supabase.

## 1) Dans `js/config.js`

Dans `CONFIG.supabase`, ajoute `simulationVisible: true` et remplis l'URL + clé anon/public :

```js
supabase: {
  url: 'https://TON-PROJET.supabase.co',
  cleAnon: 'TA_CLE_ANON_PUBLIC_OU_PUBLISHABLE',
  simulationVisible: true, // garde le compte simulé, mais l'enregistre dans Supabase
},
```

## 2) Dans `js/backend.js`

Ajoute cette fonction dans l'objet `Backend`, juste avant la dernière accolade `};` :

```js
  /* Enregistre un compte de simulation dans Supabase.
     Ne stocke JAMAIS le mot de passe. */
  async enregistrerCompteSimulation({ email, prenom, nom, provider = 'email' }) {
    if (!this.actif || !email) return;

    const ligne = {
      email,
      prenom: prenom || null,
      nom: nom || null,
      provider,
      langue: Profil.langue || 'fr',
      objectif: Profil.objectif || null,
      source: 'vitascan-simulation',
      user_agent: navigator.userAgent || null,
      donnees: {
        date_locale: new Date().toISOString(),
        plan: Profil.utilisateur.plan || 'free',
      },
    };

    try {
      await this.client.from('comptes_simulation').insert(ligne);
    } catch (e) {
      console.warn('Compte simulation non enregistré dans Supabase', e);
    }
  },
```

Attention : si la fonction devient la dernière propriété de `Backend`, enlève la virgule finale si nécessaire.

## 3) Dans `js/auth.js`

Dans `creerCompte(email, motDePasse, prenom, nom)`, remplace le début par ceci :

```js
  async creerCompte(email, motDePasse, prenom, nom) {
    // Mode test : le compte reste simulé localement, mais il est visible dans Supabase.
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
        const m = (r.erreur.message || '').toLowerCase();
        if (m.includes('already registered')) return { ok: false, message: t('auth.dejaInscrit') };
        return { ok: false, message: t('auth.erreurServeur') };
      }
      if (!r.session) return { ok: false, message: t('auth.verifieEmail') };
      this._connecter({ email, prenom, nom, provider: 'email' });
      Profil.utilisateur.id = r.utilisateur.id;
      Store.sauver();
      Backend.sauverProfil();
      return { ok: true };
    }

    this._connecter({ email, prenom, nom, provider: 'email' });
    return { ok: true };
  },
```

## 4) Où voir les comptes dans Supabase ?

Dans Supabase :

- Table Editor → `comptes_simulation`
- ou SQL Editor :

```sql
select * from public.vue_comptes_simulation;
```

## Important

Cette méthode est faite pour les tests. Pour une vraie production, il vaut mieux utiliser Supabase Auth directement, donc `simulationVisible: false` ou supprimé.
