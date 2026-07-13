-- ============================================================
-- VITASCAN — Supabase setup avec comptes réels + comptes simulation visibles
-- ------------------------------------------------------------
-- À coller dans Supabase → SQL Editor → New query → Run.
--
-- IMPORTANT :
-- - La table public.profils sert aux vrais comptes Supabase Auth.
-- - La table public.comptes_simulation sert uniquement à voir les
--   comptes créés en mode simulation/test dans le dashboard Supabase.
-- - Ne stocke JAMAIS le mot de passe dans comptes_simulation.
-- - Pour que la simulation apparaisse dans Supabase, l'app doit quand
--   même avoir CONFIG.supabase.url et CONFIG.supabase.cleAnon remplis.
-- ============================================================

create extension if not exists pgcrypto;

-- ============================================================
-- 1) TABLE DES VRAIS PROFILS CLIENTS
-- ============================================================

create table if not exists public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  prenom text,
  nom text,
  langue text default 'fr',
  premium boolean default false,
  premium_expire_le date,

  -- Consentement explicite pour synchroniser les préférences
  -- pouvant concerner la santé.
  sync_consenti boolean default false,

  -- Profil complet de l'app : préférences, historique, favoris,
  -- listes, statistiques. À remplir uniquement si sync_consenti = true.
  donnees jsonb,

  cree_le timestamptz default now(),
  maj_le timestamptz default now()
);

alter table public.profils enable row level security;

drop policy if exists "lire son profil" on public.profils;
drop policy if exists "creer son profil" on public.profils;
drop policy if exists "modifier son profil" on public.profils;
drop policy if exists "supprimer son profil" on public.profils;

create policy "lire son profil"
  on public.profils for select
  to authenticated
  using (auth.uid() = id);

create policy "creer son profil"
  on public.profils for insert
  to authenticated
  with check (auth.uid() = id);

create policy "modifier son profil"
  on public.profils for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Le navigateur peut lire son profil et modifier uniquement les colonnes
-- fonctionnelles. Les droits Premium restent réservés à la service_role.
revoke all on table public.profils from anon, authenticated;
grant select on table public.profils to authenticated;
grant insert (id, email, prenom, nom, langue, sync_consenti, donnees)
  on table public.profils to authenticated;
grant update (email, prenom, nom, langue, sync_consenti, donnees)
  on table public.profils to authenticated;

-- Création automatique de la fiche client à l'inscription Supabase Auth.
create or replace function public.creer_profil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profils (id, email, prenom, nom)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'prenom',
    new.raw_user_meta_data ->> 'nom'
  )
  on conflict (id) do update set
    email = excluded.email,
    prenom = excluded.prenom,
    nom = excluded.nom,
    maj_le = now();

  return new;
end;
$$;

drop trigger if exists apres_inscription on auth.users;

create trigger apres_inscription
  after insert on auth.users
  for each row execute procedure public.creer_profil();

-- Horodatage automatique et défense en profondeur : même si les droits de
-- colonnes sont modifiés par erreur, un JWT utilisateur ne peut pas changer
-- son statut Premium. La service_role conserve la possibilité de le gérer.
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

-- ============================================================
-- 2) TABLE DE TEST : COMPTES CRÉÉS EN MODE SIMULATION
-- ============================================================
-- Cette table permet de voir dans Supabase les comptes créés
-- par l'app quand tu gardes une connexion simulée côté frontend.
-- Elle ne remplace PAS Supabase Auth.
-- Elle sert seulement pour tes tests et démonstrations.

create table if not exists public.comptes_simulation (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  prenom text,
  nom text,
  provider text default 'email',
  langue text default 'fr',
  objectif text,
  source text default 'vitascan-simulation',
  user_agent text,
  donnees jsonb,
  cree_le timestamptz default now()
);

create index if not exists comptes_simulation_email_idx
  on public.comptes_simulation (lower(email));

create index if not exists comptes_simulation_cree_le_idx
  on public.comptes_simulation (cree_le desc);

alter table public.comptes_simulation enable row level security;

-- On enlève les anciennes politiques si tu relances le script.
drop policy if exists "enregistrer un compte simulation" on public.comptes_simulation;
drop policy if exists "lire comptes simulation interdit public" on public.comptes_simulation;

-- Production : cette table historique de simulation n'est accessible
-- à aucun client web. Les éventuels tests sont insérés depuis le dashboard.
revoke all on table public.comptes_simulation from anon, authenticated;

-- ============================================================
-- 3) VUE PRIVÉE OPTIONNELLE POUR LE DASHBOARD
-- ============================================================
-- Tu peux simplement lire public.comptes_simulation dans le dashboard.
-- La vue ci-dessous donne une liste plus lisible.

create or replace view public.vue_comptes_simulation as
select
  id,
  email,
  prenom,
  nom,
  provider,
  langue,
  objectif,
  source,
  cree_le
from public.comptes_simulation
order by cree_le desc;

-- Pas de grant public sur la vue : elle est faite pour toi dans Supabase.
revoke all on public.vue_comptes_simulation from anon, authenticated;

-- ============================================================
-- 4) BASE PRODUITS VITASCAN + PRODUITS PROPOSES
-- ============================================================

create table if not exists public.vitascan_products (
  id uuid primary key default gen_random_uuid(),
  barcode text unique not null check (barcode ~ '^[0-9]+$'),
  product_name text,
  brand text,
  quantity text,
  image_url text,
  ingredients_text text,
  nutrition_grade text,
  nova_group int,
  ecoscore_grade text,
  categories text,
  labels text,
  allergens text,
  nutriments jsonb default '{}'::jsonb,

  -- Payload interne VitaScan pour conserver le score, les tags et les alternatives.
  vitascan_payload jsonb,
  confidence_score int default 0,
  sources jsonb default '[]'::jsonb,
  selected_image_url text,
  internet_research_data jsonb,
  last_verified_at timestamptz,
  verification_count int default 0,

  source text default 'vitascan'
    check (source in ('vitascan', 'openfoodfacts', 'user_submission', 'internet_research', 'admin')),
  status text default 'validated'
    check (status in ('validated', 'pending', 'rejected', 'needs_review')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.vitascan_products
  add column if not exists vitascan_payload jsonb,
  add column if not exists confidence_score int default 0,
  add column if not exists sources jsonb default '[]'::jsonb,
  add column if not exists selected_image_url text,
  add column if not exists internet_research_data jsonb,
  add column if not exists last_verified_at timestamptz,
  add column if not exists verification_count int default 0;

do $$
declare
  contrainte record;
begin
  for contrainte in
    select conname
    from pg_constraint
    where conrelid = 'public.vitascan_products'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%source%'
  loop
    execute format('alter table public.vitascan_products drop constraint if exists %I', contrainte.conname);
  end loop;
end;
$$;

alter table public.vitascan_products
  add constraint vitascan_products_source_check
  check (source in ('vitascan', 'openfoodfacts', 'user_submission', 'internet_research', 'admin'));

create index if not exists vitascan_products_barcode_idx
  on public.vitascan_products (barcode);

create index if not exists vitascan_products_status_idx
  on public.vitascan_products (status);

alter table public.vitascan_products enable row level security;

drop policy if exists "lire produits valides" on public.vitascan_products;
drop policy if exists "enregistrer produit openfoodfacts" on public.vitascan_products;
drop policy if exists "enregistrer recherche internet a verifier" on public.vitascan_products;

create policy "lire produits valides"
  on public.vitascan_products for select
  to anon, authenticated
  using (status = 'validated');

-- Toute écriture dans la base produit validée passe par une Edge Function
-- utilisant la service_role ou par l'espace d'administration. Un navigateur
-- ne peut pas prouver qu'une charge utile provient réellement d'Open Food Facts.
revoke all on table public.vitascan_products from anon, authenticated;
grant select on table public.vitascan_products to anon, authenticated;

-- Les anciennes fiches Open Food Facts étaient insérées directement par le
-- navigateur. Comme leur origine ne peut pas être prouvée après coup, elles
-- sont mises en quarantaine puis seront retéléchargées par l'Edge Function.
update public.vitascan_products
set status = 'needs_review'
where source = 'openfoodfacts'
  and status = 'validated'
  and (last_verified_at is null or coalesce(verification_count, 0) = 0);

create table if not exists public.product_submissions (
  id uuid primary key default gen_random_uuid(),
  barcode text not null check (barcode ~ '^[0-9]+$'),
  product_name text,
  brand text,
  quantity text,
  front_image_url text,
  ingredients_image_url text,
  nutrition_image_url text,
  notes text,
  user_id uuid,
  status text default 'pending'
    check (status in ('pending', 'validated', 'rejected', 'needs_review')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists product_submissions_barcode_idx
  on public.product_submissions (barcode);

create index if not exists product_submissions_status_idx
  on public.product_submissions (status);

create index if not exists product_submissions_created_at_idx
  on public.product_submissions (created_at desc);

alter table public.product_submissions enable row level security;

drop policy if exists "proposer produit authentifie" on public.product_submissions;
drop policy if exists "proposer produit demo anon" on public.product_submissions;

create policy "proposer produit authentifie"
  on public.product_submissions for insert
  to authenticated
  with check (
    barcode ~ '^[0-9]+$'
    and status = 'pending'
    and user_id = auth.uid()
  );

revoke all on table public.product_submissions from anon, authenticated;
grant insert on table public.product_submissions to authenticated;

create table if not exists public.product_research_jobs (
  id uuid primary key default gen_random_uuid(),
  barcode text not null check (barcode ~ '^[0-9]+$'),
  searched_name text,
  selected_image_url text,
  status text default 'pending'
    check (status in ('pending', 'searching', 'found', 'needs_review', 'validated', 'failed')),
  confidence_score int default 0,
  sources jsonb default '[]'::jsonb,
  research_result jsonb,
  created_by uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists product_research_jobs_barcode_idx
  on public.product_research_jobs (barcode);

create index if not exists product_research_jobs_status_idx
  on public.product_research_jobs (status);

create index if not exists product_research_jobs_created_at_idx
  on public.product_research_jobs (created_at desc);

alter table public.product_research_jobs enable row level security;

drop policy if exists "creer recherche internet authentifie" on public.product_research_jobs;
drop policy if exists "creer recherche internet demo anon" on public.product_research_jobs;
drop policy if exists "lire recherche internet authentifie" on public.product_research_jobs;
drop policy if exists "lire recherche internet demo anon" on public.product_research_jobs;
drop policy if exists "modifier recherche internet authentifie" on public.product_research_jobs;
drop policy if exists "modifier recherche internet demo anon" on public.product_research_jobs;

create policy "creer recherche internet authentifie"
  on public.product_research_jobs for insert
  to authenticated
  with check (
    barcode ~ '^[0-9]+$'
    and created_by = auth.uid()
    and status in ('pending', 'searching')
  );

create policy "lire recherche internet authentifie"
  on public.product_research_jobs for select
  to authenticated
  using (created_by = auth.uid());

create policy "modifier recherche internet authentifie"
  on public.product_research_jobs for update
  to authenticated
  using (created_by = auth.uid())
  with check (
    created_by = auth.uid()
    and status in ('pending', 'searching', 'found', 'needs_review', 'validated', 'failed')
    and confidence_score between 0 and 100
  );

revoke all on table public.product_research_jobs from anon, authenticated;
grant select, insert, update on table public.product_research_jobs to authenticated;

create or replace function public.maj_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists avant_maj_vitascan_products on public.vitascan_products;
create trigger avant_maj_vitascan_products
  before update on public.vitascan_products
  for each row execute procedure public.maj_updated_at();

drop trigger if exists avant_maj_product_submissions on public.product_submissions;
create trigger avant_maj_product_submissions
  before update on public.product_submissions
  for each row execute procedure public.maj_updated_at();

drop trigger if exists avant_maj_product_research_jobs on public.product_research_jobs;
create trigger avant_maj_product_research_jobs
  before update on public.product_research_jobs
  for each row execute procedure public.maj_updated_at();

-- Bucket prive pour les photos envoyees avec les propositions de produits.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-submissions',
  'product-submissions',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "televerser images submissions authentifie" on storage.objects;
drop policy if exists "televerser images submissions demo" on storage.objects;

create policy "televerser images submissions authentifie"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-submissions'
    and name like (auth.uid()::text || '/%')
  );

-- Aucun téléversement anonyme direct : les contributions invitées futures
-- devront utiliser une URL signée, un CAPTCHA et une limitation de débit.
