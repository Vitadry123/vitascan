# Déployer `delete-account`

Cette Edge Function supprime les photos de contribution, les soumissions, les travaux de recherche, le profil et enfin l'utilisateur Supabase Auth.

```powershell
supabase functions deploy delete-account
supabase secrets set ALLOWED_ORIGIN=https://votre-domaine.example
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournis automatiquement par Supabase aux Edge Functions hébergées. Ne place jamais la clé `service_role` dans le navigateur ou dans `js/config.js`.
