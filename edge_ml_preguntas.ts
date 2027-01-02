// AMI SALUD 360 · Contestador de preguntas de Mercado Libre (Droguería AMI SALUD) · v482
// Acciones (POST JSON):
//   sincronizar  (cron con x-cron-token, o gerencia)  trae las preguntas sin responder, redacta borradores con IA
//                y, solo si el interruptor AUTOMÁTICO está activo, envía las que no requieren revisión.
//   enviar {id, texto?}   (gerencia)  publica la respuesta en Mercado Libre (POST /answers).
//   redactar {id}         (gerencia)  vuelve a redactar el borrador con IA.
//   conectar              (gerencia)  devuelve el enlace para autorizar la cuenta de Mercado Libre.
//   estado                (gerencia)  conexión y modo.
//   probar {pregunta, titulo, precio?, stock_ml?}  (gerencia o cron)  solo redacta un borrador de prueba; no guarda ni envía.
// GET ?code=…&state=…  es el regreso de la autorización de Mercado Libre (OAuth).
// Claves: ANTHROPIC_API_KEY (ya existe) y ML_CLIENT_SECRET (la pone gerencia en Secrets). Ninguna clave va en el código.

// deno-lint-ignore-file no-explicit-any
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-token', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
const BASE = Deno.env.get('SUPABASE_URL')!;
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const PUB = Deno.env.get('SUPABASE_ANON_KEY') || '';
const LLAVE = Deno.env.get('ANTHROPIC_API_KEY') || '';
const ML_ID = Deno.env.get('ML_CLIENT_ID') || '6017806057197425';
const ML_SECRET = Deno.env.get('ML_CLIENT_SECRET') || '';
const ML = 'https://api.mercadolibre.com';
const REDIRECT = BASE + '/functions/v1/ml-preguntas';
const MODELOS = ['claude-haiku-5-5', 'claude-haiku-4-5'];
const FIRMA = 'Droguería AMI SALUD';

const R = (x: unknown, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const H = (t: string) => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;padding:30px;max-width:520px;margin:auto"><h2 style="color:#0f6f5c">AMI SALUD 360</h2><p style="font-size:18px">' + t + '</p></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const corta = (s: any, n: number) => String(s ?? '').slice(0, n);

// ---------- Base de datos (service role) ----------
async function db(path: string, init: RequestInit = {}, perfil = 'ami360') {
  const h = await fetch(BASE + '/rest/v1/' + path, { ...init, headers: { 'Content-Type': 'application/json', apikey: SR, Authorization: 'Bearer ' + SR, 'Accept-Profile': perfil, 'Content-Profile': perfil, Prefer: 'return=representation', ...(init.headers || {}) } });
  const t = await h.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ }
  if (!h.ok) throw new Error('BD ' + h.status + ': ' + corta(j?.message || t, 200));
  return j;
}
const rpcSR = (f: string, b: unknown) => db('rpc/' + f, { method: 'POST', body: JSON.stringify(b) });
async function rpcUser(f: string, b: unknown, auth: string, apikey: string) {
  const h = await fetch(BASE + '/rest/v1/rpc/' + f, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Profile': 'ami360', apikey, Authorization: auth }, body: JSON.stringify(b) });
  const t = await h.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ }
  if (!h.ok) throw new Error(j?.message || 'El 360 no respondió (' + h.status + ')'); return j;
}
const config = async () => ((await db('ml_preg_config?id=eq.1&select=*')) || [])[0] || {};
const ponConfig = (c: any) => db('ml_preg_config?id=eq.1', { method: 'PATCH', body: JSON.stringify(c) });
const conexion = async () => ((await db('ml_conexion?id=eq.1&select=*')) || [])[0] || null;
const ponPregunta = (id: number, c: any) => db('ml_preguntas?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ ...c, actualizado: new Date().toISOString() }) });

// ---------- Mercado Libre ----------
async function token(): Promise<{ tok: string; seller: number }> {
  const k = await conexion();
  if (!k || !k.refresh_token) throw new Error('Mercado Libre todavía no está conectado. Gerencia debe tocar «🔗 Conectar Mercado Libre».');
  if (k.access_token && k.expira && new Date(k.expira).getTime() - Date.now() > 5 * 60 * 1000) return { tok: k.access_token, seller: Number(k.seller_id) };
  if (!ML_SECRET) throw new Error('Falta la clave ML_CLIENT_SECRET en Supabase › Edge Functions › Secrets.');
  const h = await fetch(ML + '/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: ML_ID, client_secret: ML_SECRET, refresh_token: k.refresh_token }) });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok || !j.access_token) throw new Error('Mercado Libre no renovó el permiso (' + h.status + ' ' + corta(j.message || j.error, 120) + '). Vuelva a conectar la cuenta.');
  await db('ml_conexion?id=eq.1', { method: 'PATCH', body: JSON.stringify({ access_token: j.access_token, refresh_token: j.refresh_token || k.refresh_token, expira: new Date(Date.now() + (Number(j.expires_in) || 21600) * 1000).toISOString(), actualizado: new Date().toISOString() }) });
  return { tok: j.access_token, seller: Number(k.seller_id) };
}
async function mlGet(path: string, tok: string) {
  const h = await fetch(ML + path, { headers: { Authorization: 'Bearer ' + tok, Accept: 'application/json' } });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok) throw new Error('Mercado Libre ' + h.status + ' en ' + path.split('?')[0] + ': ' + corta(j.message || j.error, 120));
  return j;
}

// ---------- IA ----------
const REGLAS = `Usted redacta respuestas a preguntas de compradores en Mercado Libre Colombia para la «${FIRMA}» (Anserma, Caldas).
Español de Colombia, de usted, cordial y CORTO (máximo 3 frases, 350 caracteres). Empiece con «Hola,» y termine con «Saludos, ${FIRMA}.»

DATOS QUE RECIBE: la pregunta, la publicación (título, precio, stock en Mercado Libre, tipo de envío) y el stock del inventario del 360.

REGLAS (obligatorias):
1. Disponibilidad: solo diga que hay disponible si el stock de la publicación en Mercado Libre es mayor que 0 Y el inventario del 360 muestra existencias (o no se pudo cruzar el inventario pero la publicación tiene stock). Si alguno está en 0, diga con amabilidad que por el momento no está disponible; no prometa fechas de llegada.
2. Nunca dé consejo médico, dosis, posología, indicaciones, interacciones ni si sirve para un síntoma o enfermedad. Si preguntan por uso, dosis, para qué sirve, si lo puede tomar una embarazada, un niño, etc., responda que debe consultarlo con su médico o farmacéutico.
3. Si el producto es un medicamento que en Colombia se vende con fórmula médica (antibióticos, anticonceptivos, antihipertensivos, psiquiátricos, corticoides orales, etc.), indique que para su venta se requiere fórmula médica.
4. Prohibido dar teléfonos, WhatsApp, correos, direcciones web, redes sociales, ni invitar a comprar por fuera de Mercado Libre (Mercado Libre lo prohíbe).
5. No cambie, ofrezca ni negocie precios, descuentos, cuotas ni publicaciones. El precio es el de la publicación.
6. Envíos: los gestiona Mercado Libre; el costo y el tiempo de entrega aparecen en la publicación al ingresar su ubicación. No invente plazos. Si el envío es gratis según los datos, puede decirlo.
7. Horario de atención de la droguería: lunes a viernes de 6:30 a. m. a 5:00 p. m.; sábados de 6:30 a. m. a 12:00 m.; festivos cerrado. Úselo solo si preguntan por horario o despacho.
8. No invente datos (registro INVIMA, fechas de vencimiento, laboratorio, contenido) que no estén en la publicación. Si no lo sabe, diga que la información está en la descripción de la publicación.
9. Marque revisar=true (para que gerencia lo vea antes de enviar) si: es un reclamo, devolución, producto equivocado o de «uso institucional», queja, pregunta sobre un pedido ya comprado, amenaza, insulto, pide datos de contacto, la pregunta no se entiende, no hay relación con el producto, o usted no está seguro.

Responda SOLO con un JSON: {"respuesta":"…","revisar":true|false,"motivo":"por qué revisar, corto, o vacío"}`;

async function ia(contenido: string) {
  // v482: si un modelo devuelve texto vacío (se le va el espacio pensando), se reintenta con más espacio y luego con el de respaldo
  let ult = '';
  for (const model of MODELOS) {
    const h = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': LLAVE, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: 2500, system: REGLAS, messages: [{ role: 'user', content: contenido }] }), signal: AbortSignal.timeout(50000) });
    if (h.ok) { const j: any = await h.json(); const texto = (j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text || '').join('').trim(); if (texto) return { texto, model }; ult = model + ' devolvió vacío (' + (j.stop_reason || '?') + ')'; continue; }
    ult = h.status + ' ' + corta(await h.text(), 200); if (h.status !== 404 && h.status !== 400) break;
  }
  throw new Error('La IA no respondió: ' + ult);
}

const PROHIBIDO = /(\+?57\s?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}|\b60\d[\s.-]?\d{3}[\s.-]?\d{4}\b|whats\s?app|wsp|@[a-z0-9-]+\.[a-z]|https?:\/\/|www\.|\.com\b|instagram|facebook|tel[eé]fono|ll[aá]menos|escr[ií]banos al/i;
const SENSIBLE = /institucional|reclam|devol|equivocad|me lleg[oó]|no me ha llegado|estafa|denuncia|queja|da[ñn]ad|vencid|abiert|mi pedido|mi compra|compr[eé]/i;

async function redactar(q: any) {
  if (!LLAVE) throw new Error('Falta la llave de la IA');
  const stock = q._stock || [];
  const st = stock.length ? stock.map((s: any) => `- ${s.nombre} (código ${s.codigo}): ${Number(s.existen)} unidades · parecido ${s.parecido}`).join('\n') : 'No se encontró el producto en el inventario del 360.';
  const ent = `PREGUNTA DEL COMPRADOR: «${corta(q.pregunta, 1500)}»

PUBLICACIÓN: ${q.item_titulo || '(sin título)'}
Precio en la publicación: ${q.item_precio != null ? '$' + Number(q.item_precio).toLocaleString('es-CO') : 'no disponible'}
Stock en Mercado Libre: ${q.item_stock_ml ?? 'desconocido'}
Envío: ${q.item_envio || 'según Mercado Libre'}

INVENTARIO DEL 360 (mejores coincidencias por nombre):
${st}`;
  const r = await ia(ent);
  let o: any = {}; try { o = JSON.parse((r.texto.match(/\{[\s\S]*\}/) || ['{}'])[0]); } catch { o = { respuesta: r.texto, revisar: true, motivo: 'La IA no devolvió el formato esperado' }; }
  let resp = String(o.respuesta || '').trim(); const mot: string[] = [];
  if (o.revisar) mot.push(String(o.motivo || 'La IA pidió revisión'));
  if (PROHIBIDO.test(resp)) { mot.push('El borrador traía un dato de contacto o enlace (prohibido en Mercado Libre): se quitó'); resp = resp.replace(PROHIBIDO, '').replace(/\s{2,}/g, ' ').trim(); }
  if (SENSIBLE.test(q.pregunta || '')) mot.push('Parece reclamo o tema de un pedido: gerencia decide qué responder');
  if (!resp) { resp = 'Hola, gracias por su pregunta. Saludos, ' + FIRMA + '.'; mot.push('Borrador vacío'); }
  if (!resp.includes(FIRMA)) resp = resp.replace(/\s*$/, ' Saludos, ' + FIRMA + '.');
  return { borrador: corta(resp, 2000), alerta: mot.length ? mot.join(' · ') : null, ia_modelo: r.model, ia_en: new Date().toISOString(), _crudo: r.texto };
}

// ---------- Enviar (POST /answers) ----------
async function enviar(id: number, texto: string | null, quien: string, modo: 'MANUAL' | 'AUTOMATICO') {
  const p = ((await db('ml_preguntas?id=eq.' + id + '&select=*')) || [])[0];
  if (!p) throw new Error('No existe esa pregunta');
  if (!['BORRADOR', 'REVISAR', 'ERROR'].includes(p.estado)) throw new Error('Esa pregunta ya no está pendiente (' + p.estado + ')');
  const t = String(texto ?? p.borrador ?? '').trim();
  if (t.length < 2) throw new Error('La respuesta está vacía');
  if (t.length > 2000) throw new Error('Máximo 2000 caracteres');
  if (PROHIBIDO.test(t)) throw new Error('La respuesta tiene un teléfono, WhatsApp, correo o enlace: Mercado Libre lo prohíbe. Quítelo.');
  const { tok } = await token();
  await ponPregunta(id, { estado: 'ENVIANDO', borrador: t });
  const h = await fetch(ML + '/answers', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ question_id: id, text: t }) });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok) { await ponPregunta(id, { estado: 'ERROR', error: corta(h.status + ' ' + (j.message || j.error || ''), 300) }); throw new Error('Mercado Libre no aceptó la respuesta: ' + corta(j.message || j.error || h.status, 160)); }
  await ponPregunta(id, { estado: 'ENVIADA', respuesta_final: t, enviada_en: new Date().toISOString(), enviada_por: quien, modo_envio: modo, error: null });
  return { ok: true };
}

// ---------- Sincronizar ----------
async function sincronizar() {
  const c = await config();
  const { tok, seller } = await token();
  const r = await mlGet(`/questions/search?seller_id=${seller}&status=UNANSWERED&api_version=4&sort_fields=date_created&sort_types=DESC&limit=50`, tok);
  const L: any[] = r.questions || [];
  const ids = L.map((q) => q.id);
  const ya: any[] = ids.length ? await db('ml_preguntas?select=id,estado&id=in.(' + ids.join(',') + ')') : [];
  const conocidas = new Set(ya.map((x) => Number(x.id)));
  const items: Record<string, any> = {};
  let nuevas = 0, enviadas = 0; const errores: string[] = [];
  for (const q of L) {
    if (conocidas.has(Number(q.id))) continue;
    try {
      let it = items[q.item_id];
      if (!it) { try { it = await mlGet('/items/' + q.item_id + '?attributes=id,title,price,available_quantity,permalink,shipping,status', tok); } catch { it = {}; } items[q.item_id] = it; }
      const envio = it.shipping ? [it.shipping.free_shipping ? 'Envío gratis' : 'Envío con costo según Mercado Libre', it.shipping.logistic_type === 'fulfillment' ? 'Full' : ''].filter(Boolean).join(' · ') : null;
      const stock = it.title ? await rpcSR('ml_stock_buscar', { p_titulo: it.title }).catch(() => []) : [];
      const fila: any = { id: q.id, item_id: q.item_id, item_titulo: it.title || null, item_precio: it.price ?? null, item_link: it.permalink || null, item_stock_ml: it.available_quantity ?? null, item_envio: envio,
        codigo: stock[0]?.codigo || null, producto_360: stock[0]?.nombre || null, stock_360: stock.length ? Number(stock[0].existen) : null,
        pregunta: q.text, comprador_id: q.from?.id ?? null, fecha_pregunta: q.date_created };
      const { _crudo, ...b } = await redactar({ ...fila, _stock: stock });
      Object.assign(fila, b, { estado: b.alerta ? 'REVISAR' : 'BORRADOR' });
      await db('ml_preguntas', { method: 'POST', headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' }, body: JSON.stringify(fila) });
      nuevas++;
      if (c.automatico && fila.estado === 'BORRADOR') { try { await enviar(q.id, null, 'Automático', 'AUTOMATICO'); enviadas++; } catch (e) { errores.push('envío ' + q.id + ': ' + (e as Error).message); } }
    } catch (e) { errores.push(q.id + ': ' + (e as Error).message); }
  }
  // Las que estaban pendientes aquí y ya no están sin responder en ML (las respondieron desde ML o las borraron)
  const pend: any[] = await db('ml_preguntas?select=id&estado=in.(BORRADOR,REVISAR,ERROR)');
  for (const p of pend.filter((x) => !ids.includes(Number(x.id))).slice(0, 20)) {
    try { const d = await mlGet('/questions/' + p.id + '?api_version=4', tok);
      if (d.status === 'ANSWERED') await ponPregunta(p.id, { estado: 'RESPONDIDA_EN_ML', respuesta_final: d.answer?.text || null, cerrada_por: 'Respondida desde Mercado Libre' });
      else if (d.status && d.status !== 'UNANSWERED') await ponPregunta(p.id, { estado: 'DESCARTADA', cerrada_por: 'Mercado Libre: ' + d.status });
    } catch { /* se revisa en la próxima vuelta */ }
  }
  // Si está en AUTOMÁTICO, envía también los borradores listos que hayan quedado de antes
  if (c.automatico) {
    const listos: any[] = await db('ml_preguntas?select=id&estado=eq.BORRADOR&alerta=is.null&order=fecha_pregunta.asc&limit=20');
    for (const p of listos) { try { await enviar(p.id, null, 'Automático', 'AUTOMATICO'); enviadas++; } catch (e) { errores.push('envío ' + p.id + ': ' + (e as Error).message); } }
  }
  const res = `${L.length} sin responder en ML · ${nuevas} borrador(es) nuevo(s) · ${enviadas} enviada(s)` + (errores.length ? ' · errores: ' + corta(errores.join(' | '), 300) : '');
  await ponConfig({ ultima_sync: new Date().toISOString(), ultimo_resultado: res });
  return { ok: true, sin_responder: L.length, nuevas, enviadas, errores, automatico: !!c.automatico };
}

// ---------- OAuth ----------
async function callback(url: URL) {
  const code = url.searchParams.get('code'), state = url.searchParams.get('state');
  if (!code) return H('Mercado Libre no envió la autorización. Intente de nuevo desde el 360.');
  const c = await config();
  if (!state || state !== c.oauth_state || !c.oauth_state_en || Date.now() - new Date(c.oauth_state_en).getTime() > 30 * 60 * 1000) return H('El enlace de conexión venció. Vuelva a tocar «🔗 Conectar Mercado Libre» en el 360.');
  if (!ML_SECRET) return H('Falta la clave ML_CLIENT_SECRET en Supabase. Pídasela a Claude o póngala en Edge Functions › Secrets.');
  const h = await fetch(ML + '/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams({ grant_type: 'authorization_code', client_id: ML_ID, client_secret: ML_SECRET, code, redirect_uri: REDIRECT }) });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok || !j.access_token) return H('Mercado Libre no aceptó la conexión: ' + corta(j.message || j.error || h.status, 160));
  let nick = null; try { nick = (await mlGet('/users/me', j.access_token)).nickname || null; } catch { /* */ }
  const fila = { id: 1, seller_id: j.user_id, nickname: nick, access_token: j.access_token, refresh_token: j.refresh_token, expira: new Date(Date.now() + (Number(j.expires_in) || 21600) * 1000).toISOString(), conectado_en: new Date().toISOString(), actualizado: new Date().toISOString() };
  await db('ml_conexion', { method: 'POST', headers: { Prefer: 'return=minimal,resolution=merge-duplicates' }, body: JSON.stringify(fila) });
  await ponConfig({ oauth_state: null, oauth_state_en: null });
  return H('✅ Mercado Libre quedó conectado' + (nick ? ' con la cuenta <b>' + nick + '</b>' : '') + '. Ya puede cerrar esta ventana y volver al 360.');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const url = new URL(req.url); let acc = '';
  try {
    if (req.method === 'GET') return url.searchParams.get('code') || url.searchParams.get('error') ? (url.searchParams.get('error') ? H('Se canceló la conexión con Mercado Libre.') : await callback(url)) : H('Contestador de preguntas de Mercado Libre del 360.');
    const b: any = await req.json().catch(() => ({}));
    const cron = req.headers.get('x-cron-token') || '';
    let quien = '';
    if (cron) {
      if (!(await rpcSR('cron_token_ok', { p: cron }))) return R({ ok: false, error: 'No autorizado' }, 401);
      quien = 'Cron';
    } else {
      const auth = req.headers.get('Authorization') || '', apikey = req.headers.get('apikey') || PUB;
      if (!auth.startsWith('Bearer ')) return R({ ok: false, error: 'Entre de nuevo al 360.' }, 401);
      if (!(await rpcUser('es_gerencia', {}, auth, apikey))) return R({ ok: false, error: 'Solo gerencia maneja las preguntas de Mercado Libre.' }, 403);
      const yo = await rpcUser('ayuda_quien', {}, auth, apikey).catch(() => null); quien = (yo && yo.nombre) || 'Gerencia';
    }
    acc = String(b.accion || '');
    if (acc === 'sincronizar') return R(await sincronizar());
    if (acc === 'probar') { /* prueba de redacción: no guarda ni envía nada */
      const stock = b.titulo ? await rpcSR('ml_stock_buscar', { p_titulo: String(b.titulo) }).catch(() => []) : [];
      const x = await redactar({ pregunta: String(b.pregunta || ''), item_titulo: b.titulo || null, item_precio: b.precio ?? null, item_stock_ml: b.stock_ml ?? null, item_envio: b.envio || null, _stock: stock });
      return R({ ok: true, prueba: true, ...x, stock });
    }
    if (cron) return R({ ok: false, error: 'Acción no permitida por cron' }, 403);
    if (acc === 'enviar') return R(await enviar(Number(b.id), b.texto ?? null, quien, 'MANUAL'));
    if (acc === 'redactar') {
      const p = ((await db('ml_preguntas?id=eq.' + Number(b.id) + '&select=*')) || [])[0];
      if (!p || !['BORRADOR', 'REVISAR', 'ERROR'].includes(p.estado)) return R({ ok: false, error: 'Esa pregunta ya no está pendiente' });
      const stock = p.item_titulo ? await rpcSR('ml_stock_buscar', { p_titulo: p.item_titulo }).catch(() => []) : [];
      const { _crudo, ...x } = await redactar({ ...p, _stock: stock });
      await ponPregunta(p.id, { ...x, estado: x.alerta ? 'REVISAR' : 'BORRADOR' });
      return R({ ok: true, ...x });
    }
    if (acc === 'conectar') {
      const st = crypto.randomUUID();
      await ponConfig({ oauth_state: st, oauth_state_en: new Date().toISOString() });
      return R({ ok: true, url: 'https://auth.mercadolibre.com.co/authorization?response_type=code&client_id=' + ML_ID + '&redirect_uri=' + encodeURIComponent(REDIRECT) + '&state=' + st, redirect: REDIRECT, falta_clave: !ML_SECRET });
    }
    if (acc === 'estado') { const k = await conexion(); const c = await config(); return R({ ok: true, conectado: !!(k && k.refresh_token), cuenta: k?.nickname || null, automatico: !!c.automatico, falta_clave: !ML_SECRET, redirect: REDIRECT, ultima_sync: c.ultima_sync, ultimo_resultado: c.ultimo_resultado }); }
    return R({ ok: false, error: 'Acción desconocida' }, 400);
  } catch (e) {
    const m = (e as Error).message || String(e);
    try { if (acc === 'sincronizar') await ponConfig({ ultima_sync: new Date().toISOString(), ultimo_resultado: 'Error: ' + corta(m, 300) }); } catch { /* */ }
    return R({ ok: false, error: m });
  }
});
