import { createClient } from 'npm:@supabase/supabase-js@2.52.0';

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*';
const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

async function supprimerPhotos(admin: ReturnType<typeof createClient>, userId: string) {
  const bucket = admin.storage.from('product-submissions');
  const { data: dossiers, error: dossiersError } = await bucket.list(userId, { limit: 1000 });
  if (dossiersError) throw dossiersError;

  const chemins: string[] = [];
  for (const dossier of dossiers || []) {
    const prefixe = `${userId}/${dossier.name}`;
    const { data: fichiers, error: fichiersError } = await bucket.list(prefixe, { limit: 1000 });
    if (fichiersError) throw fichiersError;
    for (const fichier of fichiers || []) chemins.push(`${prefixe}/${fichier.name}`);
  }

  if (chemins.length) {
    const { error } = await bucket.remove(chemins);
    if (error) throw error;
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response(405, { ok: false, error: 'method_not_allowed' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('Authorization');

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !authorization) {
    return response(401, { ok: false, error: 'unauthorized' });
  }

  const utilisateurClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await utilisateurClient.auth.getUser();
  const user = userData.user;
  if (userError || !user) return response(401, { ok: false, error: 'unauthorized' });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    await supprimerPhotos(admin, user.id);

    const suppressions = await Promise.all([
      admin.from('product_submissions').delete().eq('user_id', user.id),
      admin.from('product_research_jobs').delete().eq('created_by', user.id),
      admin.from('profils').delete().eq('id', user.id),
    ]);
    const erreurDonnees = suppressions.find(resultat => resultat.error)?.error;
    if (erreurDonnees) throw erreurDonnees;

    const { error: authError } = await admin.auth.admin.deleteUser(user.id);
    if (authError) throw authError;

    return response(200, { ok: true, account_deleted: true });
  } catch (error) {
    console.error('delete-account failed', error);
    return response(500, { ok: false, account_deleted: false, error: 'delete_failed' });
  }
});
