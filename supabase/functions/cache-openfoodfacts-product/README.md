# Déployer `cache-openfoodfacts-product`

La fonction reçoit uniquement un code-barres, retélécharge la fiche auprès d'Open Food Facts puis l'insère avec la `service_role`. Aucune donnée produit fournie par le navigateur n'est approuvée.

```powershell
supabase functions deploy cache-openfoodfacts-product
supabase secrets set ALLOWED_ORIGIN=https://votre-domaine.example
supabase secrets set OFF_USER_AGENT="VitaScan/2.1 (votre-email-de-contact@example.com)"
```
