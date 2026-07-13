import { createClient } from 'npm:@supabase/supabase-js@2.52.0';

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*';
const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};

const fields = [
  'code', 'product_name', 'product_name_fr', 'brands', 'image_front_url',
  'image_front_small_url', 'image_url', 'nutrition_grades', 'nutriscore_grade',
  'nova_group', 'ecoscore_grade', 'additives_tags', 'labels', 'labels_tags',
  'nutriments', 'categories', 'categories_tags', 'quantity', 'ingredients_n',
  'ingredients_text', 'ingredients_text_fr', 'allergens', 'allergens_tags',
  'ingredients_analysis_tags', 'stores_tags',
].join(',');

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function noteAE(value: unknown) {
  const note = String(value || '').trim().toLowerCase();
  return /^[a-e]$/.test(note) ? note : null;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return response(405, { saved: false, error: 'method_not_allowed' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('Authorization');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response(500, { saved: false, error: 'server_not_configured' });
  }
  if (!authorization) return response(401, { saved: false, error: 'unauthorized' });

  const utilisateurClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await utilisateurClient.auth.getUser();
  if (userError || !userData.user) return response(401, { saved: false, error: 'unauthorized' });

  let body: { barcode?: unknown };
  try {
    body = await request.json();
  } catch (_) {
    return response(400, { saved: false, error: 'invalid_json' });
  }

  const barcode = String(body.barcode || '').replace(/\D/g, '');
  if (!/^\d{6,18}$/.test(barcode)) return response(400, { saved: false, error: 'invalid_barcode' });

  try {
    const url = `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json?fields=${encodeURIComponent(fields)}`;
    const offResponse = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': Deno.env.get('OFF_USER_AGENT') || 'VitaScan/2.1 (contact@traiteurzaouli.com)',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!offResponse.ok) return response(502, { saved: false, error: 'openfoodfacts_unavailable' });

    const json = await offResponse.json();
    if (json.status !== 1 || !json.product) return response(404, { saved: false, error: 'product_not_found' });

    const p = json.product;
    const ingredientsText = p.ingredients_text_fr || p.ingredients_text || '';
    const additives = Array.isArray(p.additives_tags)
      ? p.additives_tags.map((tag: string) => tag.replace('en:', ''))
      : [];
    const payload = {
      code: barcode,
      nom: p.product_name_fr || p.product_name || '(sans nom)',
      marque: String(p.brands || '').split(',')[0].trim(),
      image: p.image_front_url || p.image_url || '',
      imagePetite: p.image_front_small_url || p.image_front_url || p.image_url || '',
      quantite: p.quantity || '',
      nutriments: p.nutriments || {},
      nova: p.nova_group || null,
      nutriscore: noteAE(p.nutriscore_grade || p.nutrition_grades),
      ecoscore: noteAE(p.ecoscore_grade),
      nbIngredients: p.ingredients_n || null,
      ingredientsTexte: ingredientsText,
      additifs: additives,
      labels: p.labels_tags || [],
      allergenes: p.allergens_tags || [],
      analyse: p.ingredients_analysis_tags || [],
      categories: (p.categories_tags || []).filter((c: string) => /^[a-z]{2}:[a-z0-9-]+$/.test(c)),
      magasins: p.stores_tags || [],
      donneesDisponibles: {
        additifs: Array.isArray(p.additives_tags) || ingredientsText.trim().length > 0,
        ingredients: ingredientsText.trim().length > 0,
        nova: Number.isFinite(Number(p.nova_group)) && Number(p.nova_group) >= 1,
        nbIngredients: Number.isFinite(Number(p.ingredients_n)) && Number(p.ingredients_n) > 0,
      },
    };

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: existant, error: lectureError } = await admin
      .from('vitascan_products')
      .select('status, source, last_verified_at, verification_count')
      .eq('barcode', barcode)
      .maybeSingle();
    if (lectureError) throw lectureError;
    if (existant && existant.status === 'validated' &&
        (existant.source !== 'openfoodfacts' ||
         (existant.last_verified_at && Number(existant.verification_count) > 0))) {
      return response(200, { saved: true, already_verified: true });
    }

    const { error } = await admin.from('vitascan_products').upsert({
      barcode,
      product_name: p.product_name || p.product_name_fr || null,
      brand: p.brands || null,
      quantity: p.quantity || null,
      image_url: p.image_front_url || p.image_url || null,
      ingredients_text: ingredientsText || null,
      nutrition_grade: p.nutriscore_grade || p.nutrition_grades || null,
      nova_group: p.nova_group || null,
      ecoscore_grade: p.ecoscore_grade || null,
      categories: p.categories || (p.categories_tags || []).join(',') || null,
      labels: p.labels || (p.labels_tags || []).join(',') || null,
      allergens: p.allergens || (p.allergens_tags || []).join(',') || null,
      nutriments: p.nutriments || {},
      vitascan_payload: payload,
      source: 'openfoodfacts',
      status: 'validated',
      sources: [{ name: 'Open Food Facts', retrieved_at: new Date().toISOString() }],
      last_verified_at: new Date().toISOString(),
      verification_count: 1,
    }, { onConflict: 'barcode' });
    if (error) throw error;

    return response(200, { saved: true });
  } catch (error) {
    console.error('cache-openfoodfacts-product failed', error);
    return response(500, { saved: false, error: 'cache_failed' });
  }
});
