// AMI SALUD 360 · Edge Function «rips_muv» (v318 · 24 dic 2026) — PREPARADA, NO DESPLEGADA. PLAN B (v338, 28 dic 2026): el camino recomendado es Afacturar (acción 'rips' de edge_afacturar.ts), que valida en el MUV desde la nube sin Docker.
// Envía el RIPS (JSON) + XML de la FEV al Mecanismo Único de Validación (MUV) del Ministerio de Salud (API FEV-RIPS, opción B, Res. 948/2026 art. 17)
// y devuelve la respuesta (resultState, procesoId, codigoUnicoValidacion = CUV, resultadosValidacion).
//
// CÓMO ACTIVARLA (gerencia):
//  1. Instalar el contenedor Docker FEV-RIPS del Ministerio y publicarlo con HTTPS en una dirección alcanzable desde internet
//     (o usar la URL del servicio que indique el Ministerio). La API del Docker escucha por defecto en https://localhost:9443.
//  2. Supabase → Edge Functions → Secrets: crear MUV_URL, MUV_TIPO_DOC (CC), MUV_DOC (cédula del usuario SISPRO),
//     MUV_CLAVE (clave SISPRO) y MUV_NIT (901164275). Las claves NUNCA van en el repositorio ni en tablas.
//  3. Supabase → Edge Functions → Deploy new function → nombre «rips_muv» → pegar este código → Deploy (con «Verify JWT» activo).
//  4. En el 360 → RIPS → Configuración → «API por Edge Function».
// Si el Docker queda solo en el PC de la oficina, use mejor el modo «API Docker en el PC de la oficina» (no necesita esta función).
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const PERMITIDOS = ['CargarFevRips', 'CargarNC', 'CargarND', 'CargarNotaAjuste', 'CargarRipsSinFactura'];
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const auth = req.headers.get('Authorization') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, db: { schema: 'ami360' } });
    const { data: rol } = await sb.rpc('ag_mi_rol');
    if (!['GERENCIA', 'ADMINISTRATIVO'].includes(String(rol || ''))) return res({ ok: false, error: 'Sin permiso' }, 403);
    const base = (Deno.env.get('MUV_URL') || '').replace(/\/$/, '');
    if (!base || !Deno.env.get('MUV_CLAVE')) return res({ ok: false, error: 'La función no está configurada (faltan los secretos MUV_*).' }, 400);
    const b = await req.json();
    const ep = PERMITIDOS.includes(b.endpoint) ? b.endpoint : 'CargarFevRips';
    const l = await fetch(base + '/api/Auth/LoginSISPRO', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ persona: { identificacion: { tipo: Deno.env.get('MUV_TIPO_DOC') || 'CC', numero: Deno.env.get('MUV_DOC') } }, clave: Deno.env.get('MUV_CLAVE'), nit: Deno.env.get('MUV_NIT') }) });
    const lj: Record<string, unknown> = await l.json().catch(() => ({}));
    const tk = (lj.token || lj.Token || lj.access_token || lj.accessToken || Object.entries(lj).find(([k, v]) => /token/i.test(k) && typeof v === 'string')?.[1]) as string | undefined;
    if (!l.ok || !tk) return res({ ok: false, error: 'El MUV no aceptó el inicio de sesión', status: l.status }, 502);
    const r = await fetch(base + '/api/PaquetesFevRips/' + ep, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ rips: b.rips ?? null, xmlFevFile: b.xml_b64 ?? null }) });
    const j = await r.json().catch(async () => ({ error: await r.text() }));
    return res(j, r.ok ? 200 : 502);
  } catch (e) {
    return res({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});
