// AMI SALUD 360 · Edge Function «tatama» (v356 · 29 dic 2026) · Portal Distribuciones Tatamá (droguerías)
// ACCIONES (POST JSON { accion, ... }):
//   revisar     { id }  → lee con IA los 4 documentos de la droguería (Cámara de Comercio, RUT, cédula, acta sanitaria) y guarda el resultado
//                          en ami360.tat_droguerias / tat_documentos (estado CUMPLE o FALTA ALGO; RECHAZADA solo la pone gerencia).
//                          La puede pedir gerencia (360) o, una sola vez, la página pública justo después de registrarse (codigo + carpeta).
//   aprobar     { id, forzar? } → SOLO GERENCIA. Crea el usuario de la droguería en Supabase Auth (rol propio DROGUERIA en app_metadata,
//                          sin fila en ami360.personal, así que no ve nada del 360) con clave temporal; la devuelve UNA vez para entregarla.
//   nueva_clave { id }  → SOLO GERENCIA. Pone otra clave temporal.
//   otp_enviar  {}      → v362 (29 dic 2026). La droguería con sesión, justo después de tat_otp_pedir: envía su código vigente por WhatsApp
//                          desde el 311 con la plantilla de autenticación de Meta «tatama_codigo» (es_CO, botón Copiar código) y marca
//                          tat_otp.enviado_por = 'WHATSAPP'. El código nunca se devuelve a quien llama. Si Meta no lo acepta (plantilla aún
//                          en revisión, número sin WhatsApp…), responde automatico:false y sigue la entrega manual por «Códigos por entregar».
// SECRETOS que usa (ya existen en el proyecto): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY, ANTHROPIC_API_KEY, WA_TOKEN (WhatsApp, el mismo de avisos-wa).
// Se publica con «Verify JWT» APAGADO (la página pública usa la llave publicable, que no es JWT); la función hace su propia verificación.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k) || '';
const svc = () => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { db: { schema: 'ami360' }, auth: { persistSession: false } });
const MODELOS = ['claude-sonnet-4-5', 'claude-haiku-4-5'];
const NOMBRE: Record<string, string> = { CAMARA: 'Certificado de Cámara de Comercio', RUT: 'RUT', CEDULA: 'Cédula del representante legal', SANITARIA: 'Acta / concepto sanitario' };

function b64(buf: ArrayBuffer) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }
const hoyBogota = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

async function esGerencia(auth: string) {
  if (!auth || !/^Bearer\s+ey/.test(auth)) return null;
  const u = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, db: { schema: 'ami360' }, auth: { persistSession: false } });
  const { data: g } = await u.rpc('es_gerencia'); if (g !== true) return null;
  const { data: us } = await u.auth.getUser(); return (us && us.user && us.user.email) || 'gerencia';
}

async function revisar(id: number) {
  const s = svc();
  const { data: d, error } = await s.from('tat_droguerias').select('*').eq('id', id).single();
  if (error || !d) throw new Error('No encontré la solicitud');
  const { data: docs } = await s.from('tat_documentos').select('*').eq('drogueria_id', id);
  const key = env('ANTHROPIC_API_KEY');
  if (!key) { await s.from('tat_droguerias').update({ revision_resumen: 'Sin IA configurada: revise los documentos a mano.', revision_en: new Date().toISOString() }).eq('id', id); return { ok: false, error: 'Falta ANTHROPIC_API_KEY' }; }
  const contenido: any[] = []; let total = 0;
  for (const doc of docs || []) {
    const { data: f, error: e2 } = await s.storage.from('tatama-docs').download(doc.path);
    if (e2 || !f) continue;
    const buf = await f.arrayBuffer(); total += buf.byteLength;
    const mime = doc.mime || (doc.path.endsWith('.pdf') ? 'application/pdf' : doc.path.endsWith('.png') ? 'image/png' : 'image/jpeg');
    contenido.push({ type: 'text', text: '=== DOCUMENTO ' + doc.tipo + ' (' + NOMBRE[doc.tipo] + ') ===' });
    contenido.push(mime === 'application/pdf' ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64(buf) } } : { type: 'image', source: { type: 'base64', media_type: mime, data: b64(buf) } });
  }
  if (total > 24 * 1024 * 1024) { await s.from('tat_droguerias').update({ estado: 'FALTA ALGO', revision_resumen: 'Los documentos pesan demasiado para la revisión automática: revíselos a mano.', revision_en: new Date().toISOString() }).eq('id', id); return { ok: true, estado: 'FALTA ALGO' }; }
  const hoy = hoyBogota();
  const pedido = 'Eres auditor de documentos para vincular droguerías como clientes de un distribuidor mayorista de medicamentos en Colombia. Hoy es ' + hoy + '.\n' +
    'Datos que escribió la droguería en el formulario:\n' + JSON.stringify({ razon_social: d.razon_social, nit: d.nit, nombre_drogueria: d.nombre_drogueria, direccion: d.direccion, municipio: d.municipio, departamento: d.departamento, representante_legal: d.rep_nombre, cedula_representante: d.rep_cedula, director_tecnico: d.dt_nombre, tarjeta_profesional: d.dt_tarjeta }) + '\n' +
    'Revisa cada documento adjunto y verifica:\n' +
    '1) CAMARA (Certificado de existencia y representación legal o matrícula mercantil): fecha de expedición del certificado; matrícula ACTIVA/renovada (año de renovación); actividad económica CIIU de comercio de productos farmacéuticos (4773 u otra afín: 4645, 4664…); razón social y NIT iguales al formulario; nombre del representante legal y su cédula; dirección del establecimiento.\n' +
    '2) RUT: mismo NIT y razón social; actividad económica afín (4773/4645); si se ve, fecha del documento.\n' +
    '3) CEDULA: nombre y número; deben corresponder al representante legal que figura en la Cámara de Comercio.\n' +
    '4) SANITARIA (acta de visita / concepto sanitario de la Secretaría de Salud): nombre del establecimiento y dirección coinciden con la droguería; concepto (favorable / favorable con requerimientos / desfavorable) y fecha.\n' +
    'Si un documento es ilegible, no corresponde o parece alterado, dilo. No inventes datos que no veas.\n' +
    'Responde SOLO con JSON válido, sin texto adicional, con esta forma:\n' +
    '{"documentos":{"CAMARA":{"estado":"CUMPLE|OBSERVADO|NO CUMPLE","obs":"...","datos":{"razon_social":"","nit":"","fecha_expedicion":"AAAA-MM-DD","matricula_activa":true,"renovacion":"","ciiu":[""],"representante_legal":"","cedula_representante":"","direccion":""}},' +
    '"RUT":{"estado":"","obs":"","datos":{"nit":"","razon_social":"","ciiu":[""]}},"CEDULA":{"estado":"","obs":"","datos":{"nombre":"","numero":""}},' +
    '"SANITARIA":{"estado":"","obs":"","datos":{"establecimiento":"","direccion":"","concepto":"","fecha":"AAAA-MM-DD","entidad":""}}},"resumen":"2 o 3 frases para gerencia"}';
  contenido.push({ type: 'text', text: pedido });
  let txt = '', modelo = '';
  for (const m of MODELOS) {
    const h = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: m, max_tokens: 2500, messages: [{ role: 'user', content: contenido }] }), signal: AbortSignal.timeout(120000) }).catch(() => null);
    if (h && h.ok) { const j: any = await h.json(); txt = (j.content || []).map((c: any) => c.text || '').join(''); modelo = m; break; }
  }
  if (!txt) { await s.from('tat_droguerias').update({ revision_resumen: 'La IA no respondió: revise los documentos a mano o vuelva a pedir la revisión.', revision_en: new Date().toISOString() }).eq('id', id); return { ok: false, error: 'La IA no respondió' }; }
  let R: any; try { R = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch { R = { documentos: {}, resumen: 'No se pudo leer la respuesta de la IA: revise a mano.' }; }
  const D = R.documentos || {};
  // Reglas que no se dejan a la IA
  const cam = D.CAMARA || {}; const fx = cam.datos && cam.datos.fecha_expedicion;
  if (fx && /^\d{4}-\d{2}-\d{2}$/.test(fx)) {
    const n = dias(fx, hoy);
    if (n > 30) { cam.estado = cam.estado === 'NO CUMPLE' ? 'NO CUMPLE' : 'OBSERVADO'; cam.obs = (cam.obs ? cam.obs + ' ' : '') + 'El certificado tiene ' + n + ' días de expedido (se pide de máximo 30): solicitar uno reciente.'; }
  } else if (D.CAMARA) { cam.estado = cam.estado === 'NO CUMPLE' ? 'NO CUMPLE' : 'OBSERVADO'; cam.obs = (cam.obs ? cam.obs + ' ' : '') + 'No se pudo leer la fecha de expedición.'; }
  if (cam.datos && cam.datos.matricula_activa === false) { cam.estado = 'NO CUMPLE'; cam.obs = (cam.obs ? cam.obs + ' ' : '') + 'Matrícula no activa.'; }
  const soloNum = (x: unknown) => String(x || '').replace(/\D/g, '');
  const nitCam = soloNum(cam.datos && cam.datos.nit).slice(0, d.nit.length), nitRut = soloNum(D.RUT && D.RUT.datos && D.RUT.datos.nit).slice(0, d.nit.length);
  if (nitCam && nitCam !== d.nit) { cam.estado = 'NO CUMPLE'; cam.obs = (cam.obs ? cam.obs + ' ' : '') + 'El NIT de la Cámara (' + nitCam + ') no es el del formulario.'; }
  if (D.RUT && nitRut && nitRut !== d.nit) { D.RUT.estado = 'NO CUMPLE'; D.RUT.obs = (D.RUT.obs ? D.RUT.obs + ' ' : '') + 'El NIT del RUT (' + nitRut + ') no es el del formulario.'; }
  const ced = soloNum(D.CEDULA && D.CEDULA.datos && D.CEDULA.datos.numero), cedCam = soloNum(cam.datos && cam.datos.cedula_representante);
  if (D.CEDULA && ced && cedCam && ced !== cedCam) { D.CEDULA.estado = 'NO CUMPLE'; D.CEDULA.obs = (D.CEDULA.obs ? D.CEDULA.obs + ' ' : '') + 'La cédula no es la del representante legal de la Cámara (' + cedCam + ').'; }
  D.CAMARA = cam;
  for (const t of ['CAMARA', 'RUT', 'CEDULA', 'SANITARIA']) {
    const x = D[t] || { estado: 'OBSERVADO', obs: 'La IA no revisó este documento.' };
    const est = ['CUMPLE', 'OBSERVADO', 'NO CUMPLE'].includes(x.estado) ? x.estado : 'OBSERVADO';
    await s.from('tat_documentos').update({ revision_estado: est, revision_obs: String(x.obs || '').slice(0, 1500), datos: x.datos || null }).eq('drogueria_id', id).eq('tipo', t);
    D[t] = { ...x, estado: est };
  }
  const todos = ['CAMARA', 'RUT', 'CEDULA', 'SANITARIA'].every(t => D[t].estado === 'CUMPLE');
  const upd: any = { revision: D, revision_resumen: String(R.resumen || '').slice(0, 1500), revision_en: new Date().toISOString(), revision_modelo: modelo };
  if (['EN REVISIÓN', 'CUMPLE', 'FALTA ALGO'].includes(d.estado)) upd.estado = todos ? 'CUMPLE' : 'FALTA ALGO';
  await s.from('tat_droguerias').update(upd).eq('id', id);
  try { await s.rpc('tat_aviso_', { t: '🔎 Revisión automática de ' + d.nombre_drogueria + ' (' + d.codigo + '): ' + (todos ? 'CUMPLE ✅' : 'FALTA ALGO ⚠️') + '. ' + String(R.resumen || '').slice(0, 300) }); } catch (_) { /* aviso opcional */ }
  return { ok: true, estado: upd.estado || d.estado };
}

// v362 · Envío del código por WhatsApp (línea 311 362 0668, la misma de avisos-wa) con la plantilla de autenticación tatama_codigo
const WA_LINEA = '1369906326210605', WA_PLANTILLA = 'tatama_codigo';
async function waCodigo(celular: string, codigo: string) {
  const tk = env('WA_TOKEN'); if (!tk) return { ok: false, error: 'Sin WA_TOKEN' };
  let to = String(celular || '').replace(/\D/g, ''); if (to.length === 10) to = '57' + to;
  if (to.length < 12) return { ok: false, error: 'Celular no válido' };
  const h = await fetch('https://graph.facebook.com/v21.0/' + WA_LINEA + '/messages', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: { name: WA_PLANTILLA, language: { code: 'es_CO' },
      components: [{ type: 'body', parameters: [{ type: 'text', text: codigo }] }, { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] }] } }) }).catch(() => null);
  if (!h) return { ok: false, error: 'Sin conexión con WhatsApp' };
  const j: any = await h.json().catch(() => ({}));
  return h.ok && j.messages && j.messages[0] ? { ok: true, id: j.messages[0].id } : { ok: false, error: (j.error && (j.error.error_user_msg || j.error.message)) || ('HTTP ' + h.status) };
}

function clave() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'; const r = crypto.getRandomValues(new Uint8Array(12)); let s = ''; for (const b of r) s += A[b % A.length]; return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8); }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const b: any = await req.json().catch(() => ({}));
    const auth = req.headers.get('Authorization') || '';
    const s = svc();
    if (b.accion === 'revisar') {
      const ger = await esGerencia(auth);
      let id = Number(b.id) || 0;
      if (!ger) {
        // Página pública: solo la solicitud recién creada, una vez, probando que conoce el código y la carpeta
        const { data: d } = await s.from('tat_droguerias').select('id,creado,revision_en,carpeta').eq('codigo', String(b.codigo || '')).maybeSingle();
        if (!d || d.carpeta !== String(b.carpeta || '') || d.revision_en || Date.now() - Date.parse(d.creado) > 3600e3) return res({ ok: false, error: 'No autorizado' }, 403);
        id = d.id;
      }
      if (!id) return res({ ok: false, error: 'Falta la solicitud' }, 400);
      return res(await revisar(id));
    }
    if (b.accion === 'otp_enviar') {
      // La droguería con su sesión: se envía el código vigente (pedido hace menos de 2 minutos y sin enviar) a SU celular registrado
      if (!auth || !/^Bearer\s+ey/.test(auth)) return res({ ok: false, error: 'No autorizado' }, 403);
      const u = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
      const { data: us } = await u.auth.getUser(); const uid = us && us.user && us.user.id;
      if (!uid) return res({ ok: false, error: 'No autorizado' }, 403);
      const { data: dr } = await s.from('tat_droguerias').select('id,celular').eq('auth_id', uid).maybeSingle();
      if (!dr) return res({ ok: false, error: 'Sin acceso' }, 403);
      const { data: o } = await s.from('tat_otp').select('id,codigo,celular,creado').eq('drogueria_id', dr.id).is('verificado_en', null).is('enviado_por', null)
        .not('codigo', 'is', null).gt('expira', new Date().toISOString()).order('id', { ascending: false }).limit(1).maybeSingle();
      if (!o || Date.now() - Date.parse(o.creado) > 120e3) return res({ ok: true, automatico: false });
      const w = await waCodigo(o.celular || dr.celular, o.codigo);
      if (w.ok) await s.from('tat_otp').update({ enviado_por: 'WHATSAPP' }).eq('id', o.id);
      return res({ ok: true, automatico: w.ok, motivo: w.ok ? null : w.error });
    }
    const ger = await esGerencia(auth);
    if (!ger) return res({ ok: false, error: 'Solo gerencia.' }, 403);
    const { data: d } = await s.from('tat_droguerias').select('*').eq('id', Number(b.id) || 0).single();
    if (!d) return res({ ok: false, error: 'No encontré la droguería' }, 404);
    if (b.accion === 'aprobar') {
      if (d.auth_id) return res({ ok: false, error: 'Esta droguería ya tiene usuario. Use «Nueva clave» si la olvidó.' });
      if (d.estado === 'RECHAZADA') return res({ ok: false, error: 'La solicitud está rechazada.' });
      if (d.estado !== 'CUMPLE' && !b.forzar) return res({ ok: false, pide_forzar: true, error: 'La revisión no dice CUMPLE (' + d.estado + '). ¿Aprobar de todos modos?' });
      const { data: per } = await s.from('personal').select('id').ilike('correo', d.correo).limit(1);
      if (per && per.length) return res({ ok: false, error: 'Ese correo es de un funcionario del 360. Pida otro correo a la droguería.' });
      const pw = clave();
      const { data: cu, error: e1 } = await s.auth.admin.createUser({ email: d.correo, password: pw, email_confirm: true, app_metadata: { rol: 'DROGUERIA', drogueria_id: d.id }, user_metadata: { clave_temporal: true, nombre: d.nombre_drogueria } });
      if (e1 || !cu || !cu.user) return res({ ok: false, error: 'No se pudo crear el usuario: ' + ((e1 && e1.message) || '') });
      await s.from('tat_droguerias').update({ estado: 'APROBADA', auth_id: cu.user.id, acceso_creado: new Date().toISOString(), actualizado: new Date().toISOString(), actualizado_por: ger }).eq('id', d.id);
      try { await s.rpc('tat_aviso_', { t: '✅ Droguería aprobada en Tatamá: ' + d.nombre_drogueria + ' (' + d.codigo + ') por ' + ger + '. Usuario: ' + d.correo + '.' }); } catch (_) { /* opcional */ }
      return res({ ok: true, correo: d.correo, clave: pw, celular: d.celular, nombre: d.nombre_drogueria });
    }
    if (b.accion === 'nueva_clave') {
      if (!d.auth_id) return res({ ok: false, error: 'Todavía no tiene usuario.' });
      const pw = clave();
      const { error: e2 } = await s.auth.admin.updateUserById(d.auth_id, { password: pw, user_metadata: { clave_temporal: true, nombre: d.nombre_drogueria } });
      if (e2) return res({ ok: false, error: e2.message });
      return res({ ok: true, correo: d.correo, clave: pw, celular: d.celular, nombre: d.nombre_drogueria });
    }
    return res({ ok: false, error: 'Acción no válida' }, 400);
  } catch (e) { return res({ ok: false, error: String((e as Error).message || e) }, 500); }
});
