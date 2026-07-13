-- VitaScan — correctif ciblé de sécurité Premium
-- À exécuter une fois dans Supabase > SQL Editor.

begin;

alter table public.profils enable row level security;

-- La suppression complète passe par l'Edge Function delete-account.
drop policy if exists "supprimer son profil" on public.profils;

-- Le navigateur ne reçoit aucun droit d'écriture sur les colonnes
-- premium et premium_expire_le.
revoke all on table public.profils from anon, authenticated;
grant select on table public.profils to authenticated;
grant insert (id, email, prenom, nom, langue, sync_consenti, donnees)
  on table public.profils to authenticated;
grant update (email, prenom, nom, langue, sync_consenti, donnees)
  on table public.profils to authenticated;

-- Défense supplémentaire si les droits de colonnes sont élargis plus tard.
-- Un appel authentifié conserve toujours le statut Premium déjà enregistré.
create or replace function public.maj_horodatage()
returns trigger
language plpgsql
as $$
begin
  if auth.role() = 'authenticated' then
    if tg_op = 'INSERT' then
      new.premium = false;
      new.premium_expire_le = null;
    else
      new.premium = old.premium;
      new.premium_expire_le = old.premium_expire_le;
    end if;
  end if;
  new.maj_le = now();
  return new;
end;
$$;

drop trigger if exists avant_maj on public.profils;

create trigger avant_maj
  before insert or update on public.profils
  for each row execute procedure public.maj_horodatage();

commit;
