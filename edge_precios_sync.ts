// AMI SALUD 360 · precios-sync · v399 (29 dic 2026; v369 base)
// Acciones (POST JSON):
//   referencia {codigo, q}   (solo gerencia)  busca el producto en Mercado Libre Colombia y guarda en ami360.ml_ref el precio mínimo,
//                            (v371) y de la publicación propia: precio (aunque esté pausada), estado/sub_status, comisión, cargo fijo, envío y NETO.
//                            mediano y máximo de OTROS vendedores (más el precio y la existencia de la publicación propia, si existe).
//   sincronizar              (cron con x-cron-token, o gerencia)  aplica la cola ami360.precios_cola (estado PENDIENTE):
//                            ML       → cambia SOLO el precio de esa publicación (no toca promociones ni descuentos; nada en lote).
//                            ML_STOCK → (v399) existencia = Famisalud 010 + Tatamá comercial 013 (+ institucional marcado «Sí») − apartados (ami360.stock_online_).
//                            PAGINA / PAGINA_STOCK → el 360 no tiene credencial de escritura de WooCommerce: queda como novedad para hacerlo a mano.
//                            Marca APLICADO o ERROR (la base avisa a gerencia en Mensajes). Publicaciones con variaciones o inactivas → novedad.
// Reutiliza la conexión OAuth de Mercado Libre (tabla ami360.ml_conexion). Nunca publica ni crea productos. Claves: ML_CLIENT_SECRET (Secrets).

// deno-lint-ignore-file no-explicit-any
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-token', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const BASE = Deno.env.get('SUPABASE_URL')!;
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const PUB = Deno.env.get('SUPABASE_ANON_KEY') || '';
const ML_ID = Deno.env.get('ML_CLIENT_ID') || '6017806057197425';
const ML_SECRET = Deno.env.get('ML_CLIENT_SECRET') || '';
const ML = 'https://api.mercadolibre.com';
const R = (x: unknown, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const corta = (s: any, n: number) => String(s ?? '').slice(0, n);

async function db(path: string, init: RequestInit = {}) {
  const h = await fetch(BASE + '/rest/v1/' + path, { ...init, headers: { 'Content-Type': 'application/json', apikey: SR, Authorization: 'Bearer ' + SR, 'Accept-Profile': 'ami360', 'Content-Profile': 'ami360', Prefer: 'return=representation', ...(init.headers || {}) } });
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

async function token(): Promise<{ tok: string; seller: number }> {
  const k = ((await db('ml_conexion?id=eq.1&select=*')) || [])[0];
  if (!k || !k.refresh_token) throw new Error('Mercado Libre todavía no está conectado.');
  if (k.access_token && k.expira && new Date(k.expira).getTime() - Date.now() > 5 * 60 * 1000) return { tok: k.access_token, seller: Number(k.seller_id) };
  if (!ML_SECRET) throw new Error('Falta la clave ML_CLIENT_SECRET en Secrets.');
  const h = await fetch(ML + '/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: ML_ID, client_secret: ML_SECRET, refresh_token: k.refresh_token }) });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok || !j.access_token) throw new Error('Mercado Libre no renovó el permiso (' + h.status + '). Vuelva a conectar la cuenta.');
  await db('ml_conexion?id=eq.1', { method: 'PATCH', body: JSON.stringify({ access_token: j.access_token, refresh_token: j.refresh_token || k.refresh_token, expira: new Date(Date.now() + (Number(j.expires_in) || 21600) * 1000).toISOString(), actualizado: new Date().toISOString() }) });
  return { tok: j.access_token, seller: Number(k.seller_id) };
}
async function ml(path: string, tok: string, init: RequestInit = {}) {
  const h = await fetch(ML + path, { ...init, headers: { Authorization: 'Bearer ' + tok, Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok && h.status === 403 && /policy/i.test(String(j.message || ''))) throw new Error('Mercado Libre no deja cambiar esta publicación desde el 360 (sus políticas de medicamentos lo bloquean): cámbiela a mano en Mercado Libre y marque «Resuelto».');
  if (!h.ok) { const c = (j.cause || []).map((x: any) => x.message || x.code).filter(Boolean).join('; '); throw new Error('Mercado Libre ' + h.status + ': ' + corta(j.message || j.error, 160) + (c ? ' (' + corta(c, 200) + ')' : '')); }
  return j;
}
const mediana = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

async function referencia(codigo: string, q: string) {
  const { tok, seller } = await token();
  const consulta = q.replace(/\b(CAJ|CAJA|X|FCO|TAB|TABS|UND|UNIDADES)\b/gi, ' ').replace(/[^\p{L}\p{N} .,%]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
  let precios: { p: number; t: string; s: number }[] = [], nota = '';
  try {
    const r = await ml('/sites/MCO/search?q=' + encodeURIComponent(consulta) + '&limit=50', tok);
    precios = (r.results || []).filter((x: any) => x.seller?.id !== seller && x.price > 0).map((x: any) => ({ p: Number(x.price), t: corta(x.title, 80), s: Number(x.seller?.id) }));
  } catch (e) {
    nota = 'Búsqueda general no disponible (' + corta((e as Error).message, 80) + '); se usó el catálogo';
    try {
      const pr = await ml('/products/search?status=active&site_id=MCO&q=' + encodeURIComponent(consulta) + '&limit=3', tok);
      for (const p of (pr.results || []).slice(0, 3)) {
        try { const it = await ml('/products/' + p.id + '/items?limit=30', tok); for (const x of it.results || []) if (Number(x.seller_id) !== seller && x.price > 0) precios.push({ p: Number(x.price), t: corta(p.name, 80), s: Number(x.seller_id) }); } catch { /* */ }
      }
    } catch (e2) { nota = 'Mercado Libre no dejó buscar: ' + corta((e2 as Error).message, 120); }
  }
  /* quita extremos absurdos (kits, unidades sueltas): fuera de 0.25×–4× la mediana */
  const med0 = mediana(precios.map(x => x.p)); if (med0) precios = precios.filter(x => x.p >= med0 * 0.25 && x.p <= med0 * 4);
  const v = precios.map(x => x.p);
  let propio: number | null = null, propio_id: string | null = null, propio_stock: number | null = null; const extra: any = {};
  const mp: any = await rpcSR('prod_ml', { p_codigo: codigo, p_desc: q }).catch(() => null);
  if (mp && mp.id) {
    try {
      const it = await ml('/items/' + mp.id + '?attributes=id,price,available_quantity,status,sub_status,listing_type_id,category_id,shipping,catalog_listing', tok);
      propio = Number(it.price) || null; propio_id = mp.id; propio_stock = Number(it.available_quantity);
      extra.propio_estado = it.status || null; extra.propio_sub = (it.sub_status || []).join(',') || null; extra.listing_type = it.listing_type_id || null;
      let est = false, com: number | null = null, fijo = 0, env: number | null = null;
      if (propio) {
        try {
          const lp: any = await ml('/sites/MCO/listing_prices?price=' + propio + '&listing_type_id=' + encodeURIComponent(it.listing_type_id || 'gold_special') + '&category_id=' + encodeURIComponent(it.category_id || ''), tok);
          const x = Array.isArray(lp) ? lp[0] : lp; com = Number(x?.sale_fee_amount); fijo = Number(x?.sale_fee_details?.fixed_fee || 0);
          if (!(com >= 0)) { com = null; }
        } catch { /* */ }
        if (com == null) { com = Math.round(propio * 0.15); est = true; }
        if (it.shipping?.free_shipping) {
          try { const so: any = await ml('/users/' + seller + '/shipping_options/free?item_id=' + mp.id, tok); env = Number(so?.coverage?.all_country?.list_cost); if (!(env >= 0)) env = null; } catch { /* */ }
          if (env == null) { env = 0; est = true; }
        } else env = 0;
        extra.comision = com; extra.cargo_fijo = fijo; extra.envio = env; extra.neto = Math.round(propio - com - env); extra.neto_estimado = est;
      }
    } catch (e) { extra.propio_estado = 'error: ' + corta((e as Error).message, 60); }
  }
  const out = { codigo, consulta, n: v.length, minimo: v.length ? Math.min(...v) : null, mediana: mediana(v), maximo: v.length ? Math.max(...v) : null, propio, propio_id, items: precios.slice(0, 40), nota: nota || (v.length ? null : 'No se encontraron otros vendedores con esa búsqueda') };
  await rpcSR('ml_ref_guardar', { p: out });
  await db('ml_ref?codigo=eq.' + encodeURIComponent(codigo), { method: 'PATCH', body: JSON.stringify({ propio_stock, ...extra }) }).catch(() => {});
  return { ok: true, ...out, items: undefined };
}

async function sincronizar() {
  const Q: any[] = (await db('precios_cola?select=*&estado=eq.PENDIENTE&canal=in.(ML,ML_STOCK,PAGINA,PAGINA_STOCK)&order=id&limit=30')) || [];
  if (!Q.length) return { ok: true, procesados: 0 };
  let tok = '', err = '';
  if (Q.some(q => q.canal.startsWith('ML'))) { try { tok = (await token()).tok; } catch (e) { err = (e as Error).message; } }
  const res: any[] = [];
  for (const q of Q) {
    const marca = (estado: string, detalle: string) => rpcSR('precios_cola_marcar', { p_id: q.id, p_estado: estado, p_detalle: detalle });
    try {
      if (q.canal === 'PAGINA_STOCK') {
        /* v401: escribe la existencia en la página (WooCommerce) con la clave REST guardada el 30-dic (WC_CONSUMER_KEY/SECRET). Cuenta también lo procesado con «Sí» en recepciones aún abiertas (stock_online_.recepcion_abierta) */
        const so: any = await rpcSR('stock_online_', { p_codigo: q.codigo }).catch(() => null);
        const h = so ? Math.max(0, Math.floor(Number(so.hay) || 0)) : null;
        const det = 'Famisalud 010 ' + (so?.f010 ?? '?') + ' + Tatamá comercial ' + (so?.t013c ?? '?') + (Number(so?.t013i_online) ? ' + institucional marcado «Sí» ' + so.t013i_online : '') + (Number(so?.recepcion_abierta) ? ' + recepción procesada con «Sí» ' + so.recepcion_abierta : '') + (Number(so?.apartado) ? ' − apartado ' + so.apartado : '');
        if (h != null) await rpcSR('precios_cola_nuevo', { p_id: q.id, p_nuevo: h });
        const ck = Deno.env.get('WC_CONSUMER_KEY'), cs = Deno.env.get('WC_CONSUMER_SECRET');
        if (!ck || !cs) { await marca('ERROR', 'El 360 no tiene la clave de escritura de la página (WooCommerce). Existencia que debe quedar: ' + (h ?? '?') + ' (' + det + ').'); res.push([q.id, 'ERROR']); continue; }
        if (!q.ref) { await marca('ERROR', 'El producto no está enlazado a la página: enlácelo en el panel (🔗) o créelo en la tienda.'); res.push([q.id, 'ERROR']); continue; }
        if (h == null) { await marca('ERROR', 'No pude calcular la existencia en el 360.'); res.push([q.id, 'ERROR']); continue; }
        const url = (Deno.env.get('WC_URL') || 'https://farmaciaamisalud.com') + '/wp-json/wc/v3/products/' + encodeURIComponent(q.ref);
        const au = { 'Authorization': 'Basic ' + btoa(ck + ':' + cs), 'Content-Type': 'application/json' };
        const r0 = await fetch(url, { headers: au }); const p0: any = await r0.json().catch(() => ({}));
        if (!r0.ok) { await marca('ERROR', 'La página respondió ' + r0.status + ' al leer el producto ' + q.ref + ': ' + corta(p0?.message || '', 160)); res.push([q.id, 'ERROR']); continue; }
        const r1 = await fetch(url, { method: 'PUT', headers: au, body: JSON.stringify({ manage_stock: true, stock_quantity: h, stock_status: h > 0 ? 'instock' : 'outofstock' }) }); const p1: any = await r1.json().catch(() => ({}));
        if (!r1.ok) { await marca('ERROR', 'La página respondió ' + r1.status + ' al guardar: ' + corta(p1?.message || '', 160)); res.push([q.id, 'ERROR']); continue; }
        await marca('APLICADO', 'Existencia en la página = ' + h + ' (' + det + '; antes ' + (p0?.stock_quantity ?? '?') + ')'); res.push([q.id, 'APLICADO']); continue;
      }
      if (q.canal === 'PAGINA') { await marca('ERROR', 'El 360 todavía no tiene permiso de escritura en la página (WooCommerce): cámbielo a mano en la tienda y marque «Resuelto».'); res.push([q.id, 'ERROR']); continue; }
      if (!q.ref) { await marca('ERROR', 'No existe en Mercado Libre: hay que crear la publicación (necesita el OK de Edwin).'); res.push([q.id, 'ERROR']); continue; }
      if (!tok) { await marca('ERROR', err || 'Sin conexión con Mercado Libre'); res.push([q.id, 'ERROR']); continue; }
      const it = await ml('/items/' + q.ref + '?attributes=id,status,price,available_quantity,variations,catalog_listing', tok);
      if (it.status !== 'active' && it.status !== 'paused') { await marca('ERROR', 'La publicación está ' + (({ under_review: 'en revisión', closed: 'cerrada', inactive: 'inactiva', not_yet_active: 'aún no activa', payment_required: 'con pago pendiente' } as Record<string, string>)[it.status] ?? it.status) + ' en Mercado Libre: revísela y marque «Resuelto».'); res.push([q.id, 'ERROR']); continue; }
      if (q.canal === 'ML_STOCK' && it.catalog_listing === false) { await marca('ERROR', 'La publicación ' + q.ref + ' no está creada por portafolio (catálogo). Por norma no se sube existencia: créela en Mercado Libre con el código de barras (Publicar → compitiendo), enlácela en el panel y marque «Resuelto».'); res.push([q.id, 'ERROR']); continue; }
      if ((it.variations || []).length) { await marca('ERROR', 'La publicación tiene variaciones: cámbiela a mano en Mercado Libre y marque «Resuelto».'); res.push([q.id, 'ERROR']); continue; }
      if (q.canal === 'ML') {
        if (!(Number(q.nuevo) > 0)) { await marca('ERROR', 'Precio no válido'); continue; }
        await ml('/items/' + q.ref, tok, { method: 'PUT', body: JSON.stringify({ price: Math.round(Number(q.nuevo)) }) });
        await marca('APLICADO', 'Precio cambiado en Mercado Libre (antes ' + it.price + ')');
      } else {
        /* v399: existencia en línea = comercial compartido (Famisalud 010 + Tatamá comercial 013) + institucional solo si gerencia lo marcó «Sí» − apartados (ami360.stock_online_) */
        const so: any = await rpcSR('stock_online_', { p_codigo: q.codigo });
        const hay = Math.max(0, Math.floor(Number(so?.hay) || 0)), det = 'Famisalud 010 ' + (so?.f010 ?? 0) + ' + Tatamá comercial ' + (so?.t013c ?? 0) + (Number(so?.t013i_online) ? ' + institucional marcado «Sí» ' + so.t013i_online : '') + (Number(so?.recepcion_abierta) ? ' + recepción procesada con «Sí» ' + so.recepcion_abierta : '') + (Number(so?.apartado) ? ' − apartado ' + so.apartado : '');
        await rpcSR('precios_cola_nuevo', { p_id: q.id, p_nuevo: hay });
        if (hay === 0) { await marca('ERROR', 'Sin existencia en línea en el 360 (' + det + '). Mercado Libre no se cambió.'); res.push([q.id, 'ERROR']); continue; }
        await ml('/items/' + q.ref, tok, { method: 'PUT', body: JSON.stringify({ available_quantity: hay }) });
        await marca('APLICADO', 'Existencia en Mercado Libre = ' + hay + ' (' + det + '; antes ' + it.available_quantity + ')');
      }
      res.push([q.id, 'APLICADO']);
    } catch (e) { await marca('ERROR', corta((e as Error).message, 400)).catch(() => {}); res.push([q.id, 'ERROR']); }
  }
  return { ok: true, procesados: res.length, res };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return R({ ok: true, info: 'Precios y existencias del 360 hacia Mercado Libre' });
  try {
    const b: any = await req.json().catch(() => ({}));
    const acc = String(b.accion || ''), cron = req.headers.get('x-cron-token') || '';
    if (cron) { if (!(await rpcSR('cron_token_ok', { p: cron }))) return R({ ok: false, error: 'No autorizado' }, 401); if (acc !== 'sincronizar') return R({ ok: false, error: 'Acción no permitida' }, 403); }
    else {
      const auth = req.headers.get('Authorization') || '', apikey = req.headers.get('apikey') || PUB;
      if (!auth.startsWith('Bearer ')) return R({ ok: false, error: 'Entre de nuevo al 360.' }, 401);
      if (!(await rpcUser('es_gerencia', {}, auth, apikey))) return R({ ok: false, error: 'Solo gerencia.' }, 403);
    }
    if (acc === 'referencia') { const c = String(b.codigo || '').trim(), q = String(b.q || '').trim(); if (!c || q.length < 3) return R({ ok: false, error: 'Falta el producto' }); return R(await referencia(c, q)); }
    if (acc === 'sincronizar') return R(await sincronizar());
    return R({ ok: false, error: 'Acción no válida' }, 400);
  } catch (e) { return R({ ok: false, error: corta((e as Error).message, 300) }, 200); }
});
