# À lire — VitaScan + Supabase test visible

> ⚠️ **Obsolète depuis le 13/07/2026.** Le mode test décrit ci-dessous est désactivé
> (`simulationVisible: false`) : l'app utilise maintenant de **vrais comptes Supabase Auth**
> (table `public.profils`). Voir la section « 🗄️ Supabase » du README. Ce document n'est utile
> que si tu réactives `simulationVisible: true` pour une démonstration.

Cette version est configurée avec ton projet Supabase dans `js/config.js` :

```js
supabase: {
  url: 'https://pxsxanxtcxlkkgivwtbw.supabase.co',
  cleAnon: 'sb_publishable_...',
  simulationVisible: true,
},
```

## Étapes

1. Va dans Supabase → SQL Editor.
2. Copie/colle le contenu de `docs/supabase-setup.sql`.
3. Clique sur Run.
4. Lance VitaScan.
5. Crée un compte dans l'app.
6. Va dans Supabase → Table Editor → `comptes_simulation`.

Tu devrais voir : email, prénom, nom, langue, objectif et date de création.

## Important

- Le mot de passe n'est pas enregistré dans `comptes_simulation`.
- Cette version est faite pour les tests.
- Pour une vraie production, il faudra passer `simulationVisible` à `false` et utiliser Supabase Auth réellement.
