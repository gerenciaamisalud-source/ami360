// AMI SALUD 360 · msg-foto · v405 (30 dic 2026)
// Para que Claude (gerencia) pueda ver las fotos que el personal manda por Mensajes del 360 (bucket privado «mensajes»).
// (v406) también {bucket:'ml-etiquetas', path} para leer la etiqueta de Mercado Libre.
// POST JSON {path:"5/1798634537315.png"} o {id: <msg_mensajes.id>} con cabecera x-cron-token (vault ami360_cron_token).
// Devuelve {ok, url} con un enlace firmado de 10 minutos. Solo lectura; no borra ni cambia nada.
import { createClient } from 'npm:@supabase/supabase-js@2';
const SB = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { db: { schema: 'ami360' } });
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: H });
  try {
    const tk = req.headers.get('x-cron-token') || '';
    const { data: ok } = await SB.rpc('cron_token_ok', { p: tk });
    const valido = !!tk && ok === true;
    if (!valido) return new Response(JSON.stringify({ ok: false, error: 'no autorizado' }), { status: 401, headers: H });
    const b = await req.json().catch(() => ({}));
    let path: string = b.path || '';
    if (!path && b.id) { const { data } = await SB.from('msg_mensajes').select('enlace').eq('id', b.id).maybeSingle(); path = String(data?.enlace || '').replace(/^sb:mensajes\//, ''); }
    path = path.replace(/^sb:mensajes\//, '');
    if (!path) return new Response(JSON.stringify({ ok: false, error: 'falta path o id' }), { status: 400, headers: H });
    const bucket = ['mensajes', 'ml-etiquetas'].includes(b.bucket) ? b.bucket : 'mensajes';
    const { data, error } = await SB.storage.from(bucket).createSignedUrl(path, 600);
    if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 400, headers: H });
    return new Response(JSON.stringify({ ok: true, path, url: data.signedUrl }), { headers: H });
  } catch (e) { return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), { status: 500, headers: H }); }
});
