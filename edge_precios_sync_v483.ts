// AMI SALUD 360 · precios-sync · v470: existencia por unidades ÷ cantidad de la publicación · base v434 «ENGRANAJE» (30 dic 2026; base v399/v401). Cambios marcados con «v434».
// v434: existencia convertida a la unidad de venta de cada canal (canal_unidades → título → farm_presentacion),
//       existencia 0 sí se escribe (antes quedaba ERROR y el canal seguía vendiendo), productos de usuario de ML (MCOU…)
//       por /user-products/{id}/stock, publicaciones ML que no son de catálogo: se deja BAJAR (no subir) si eng_config lo permite,
//       acción «empujar» {codigo, seco} (gerencia) para probar con 1 producto. Precios (canales ML / PAGINA): IGUAL que antes.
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

/* ═════ v434 · ENGRANAJE: existencia disponible del 360 convertida a la unidad del canal ═════ */
const UNID = /(?:\bX|C\s*[*\/]|\*|CAJA\s*(?:X|POR|DE)?|BL[IÍ]STER\s*(?:X|POR|DE)?|FRASCO\s*X)\s*(\d{1,3})\s*(?:TAB|CAP|COM|GRA|TIR|SOB|AMP|UND|UNID|PAR|OVU|PZ)/i;
async function disponible(codigo: string, canal: 'ML' | 'PAGINA', titulo: string) {
  /* v470 (2-ene Edwin): se parte SIEMPRE de las UNIDADES (tabletas) y se divide por la cantidad de la PUBLICACIÓN.
     Antes so.hay ya venía dividido por la caja del 360 (x100) y se volvía a dividir: 74 tabletas → 0 blísteres. */
  const so: any = await rpcSR('stock_online_', { p_codigo: codigo }).catch(() => null);
  if (!so) return null;
  const hay = Math.max(0, Math.floor(Number(so.hay_und ?? so.hay) || 0));
  const u: any = await rpcSR('eng_ux_', { p_codigo: codigo, p_canal: canal }).catch(() => ({}));
  let ux = 1, fuente = 'misma unidad que el 360';
  if (u?.convertir !== false) {
    const m = UNID.exec(titulo || ''); let nt = m ? Number(m[1]) : 0;
    if (!nt && titulo) { const q: any = await rpcSR('prod_qty', { p: titulo }).catch(() => null); nt = Number(q) || 0; }
    const caja = Number(so.ux) || 0, pres = Number(u?.pres) || 0;
    if (Number(u?.cfg) >= 1) { ux = Number(u.cfg); fuente = 'unidades del canal puestas por gerencia'; }
    else if (Math.max(caja, pres) > 1 && nt >= 1 && nt <= Math.max(caja, pres)) { ux = nt; fuente = 'cantidad de la publicación (x' + nt + ')'; } /* solo si el 360 cuenta por unidad (caja o presentación > 1) */
    else if (caja > 1) { ux = caja; fuente = 'caja del 360 (x' + caja + ')'; }
    else if (pres > 1) { ux = pres; fuente = 'presentación del 360 (x' + pres + ')'; }
  }
  const n = Math.floor(hay / ux);
  const det = 'Famisalud 010 ' + (so.f010 ?? '?') + ' + Depósito 009 ' + (so.f009 ?? '?') + ' + Tatamá comercial ' + (so.t013c ?? '?') + (Number(so.t013i_online) ? ' + institucional marcado «Sí» ' + so.t013i_online : '') + (Number(so.recepcion_abierta) ? ' + recepción procesada con «Sí» ' + so.recepcion_abierta : '') + (Number(so.apartado) ? ' − apartado ' + so.apartado : '') + ' = ' + hay + ' und' + (ux > 1 ? ' ÷ ' + ux + ' (' + fuente + ')' : '');
  return { hay, ux, fuente, n, det };
}
const uxGuardar = (codigo: string, canal: string, d: any, titulo: string) => rpcSR('eng_ux_guardar_', { p_codigo: codigo, p_canal: canal, p_ux: d.ux, p_fuente: d.fuente, p_titulo: corta(titulo, 200) }).catch(() => {});

/* v434 · Mercado Libre sin lanzar error, para poder decidir según el código */
async function mlRaw(path: string, tok: string, init: RequestInit = {}) {
  const h = await fetch(ML + path, { ...init, headers: { Authorization: 'Bearer ' + tok, Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const j: any = await h.json().catch(() => ({}));
  const msg = corta(j.message || j.error, 160) + ((j.cause || []).length ? ' (' + corta((j.cause || []).map((x: any) => x.message || x.code).filter(Boolean).join('; '), 200) + ')' : '');
  return { ok: h.ok, status: h.status, j, msg, h };
}
/* v434 · Producto de usuario (MCOU…): stock por /user-products/{id}/stock (la API normal de items da 403) */
async function upStock(id: string, n: number, tok: string, seco = false): Promise<number> {
  const g = await mlRaw('/user-products/' + encodeURIComponent(id) + '/stock', tok);
  if (!g.ok) throw new Error('Mercado Libre ' + g.status + ' al leer la existencia del producto de usuario ' + id + ': ' + g.msg);
  const ver = g.h.headers.get('x-version') || String(g.j.version ?? '');
  const locs: any[] = g.j.locations || [];
  const sa = locs.find((l) => l.type === 'selling_address');
  if (!sa) throw new Error('El producto de usuario ' + id + ' no tiene existencia propia (' + (locs.map((l) => l.type).join(', ') || 'sin ubicaciones') + '). Si está en Full la maneja Mercado Libre.');
  if (seco) return Number(sa.quantity);
  const p = await mlRaw('/user-products/' + encodeURIComponent(id) + '/stock/type/selling_address', tok, { method: 'PUT', headers: ver ? { 'x-version': ver } : {}, body: JSON.stringify({ quantity: n }) });
  if (!p.ok) throw new Error('Mercado Libre ' + p.status + ' al guardar la existencia del producto de usuario ' + id + ': ' + p.msg);
  return Number(sa.quantity);
}

/* v434 · Existencia en Mercado Libre. Devuelve [estado, detalle]. seco = solo calcula y lee. */
async function stockML(q: any, tok: string, seco: boolean): Promise<[string, string, number | null]> {
  const ref = String(q.ref || '');
  if (/^MCOU/i.test(ref)) {
    const d = await disponible(q.codigo, 'ML', '');
    if (!d) return ['ERROR', 'No pude calcular la existencia en el 360.', null];
    const antes = await upStock(ref, d.n, tok, seco);
    return ['APLICADO', (seco ? '(PRUEBA) Quedaría' : 'Existencia') + ' en Mercado Libre (producto de usuario ' + ref + ') = ' + d.n + ' (' + d.det + '; antes ' + antes + ')', d.n];
  }
  const g = await mlRaw('/items/' + ref + '?attributes=id,title,status,sub_status,available_quantity,variations,catalog_listing,user_product_id', tok);
  if (!g.ok) return ['ERROR', 'Mercado Libre ' + g.status + ' al leer ' + ref + ': ' + g.msg + (g.status === 403 ? '. Si es un «producto de usuario», enlace en el panel el código MCOU… en vez del MCO…' : ''), null];
  const it = g.j;
  if (it.status !== 'active' && it.status !== 'paused') return ['ERROR', 'La publicación está ' + (({ under_review: 'en revisión', closed: 'cerrada', inactive: 'inactiva', not_yet_active: 'aún no activa', payment_required: 'con pago pendiente' } as Record<string, string>)[it.status] ?? it.status) + ' en Mercado Libre: revísela y marque «Resuelto».', null];
  if ((it.variations || []).length) return ['ERROR', 'La publicación tiene variaciones: cámbiela a mano en Mercado Libre y marque «Resuelto».', null];
  const d = await disponible(q.codigo, 'ML', it.title || '');
  if (!d) return ['ERROR', 'No pude calcular la existencia en el 360.', null];
  const antes = Number(it.available_quantity);
  if (it.catalog_listing === false) {
    const u: any = await rpcSR('eng_ux_', { p_codigo: q.codigo, p_canal: 'ML' }).catch(() => ({}));
    if (!(u?.ml_bajar_no_catalogo !== false && d.n < antes)) {
      return ['ERROR', 'La publicación ' + ref + ' no está creada por portafolio (catálogo). Por norma no se sube existencia: créela en Mercado Libre con el código de barras (Publicar → compitiendo), enlácela en el panel y marque «Resuelto». (El 360 tiene ' + d.n + '; ML ' + antes + ')', d.n];
    }
  }
  if (d.n === antes) { if (!seco) await uxGuardar(q.codigo, 'ML', d, it.title || ''); return ['APLICADO', 'Mercado Libre ya tenía ' + antes + ' (' + d.det + ')', d.n]; }
  if (seco) return ['APLICADO', '(PRUEBA) Quedaría en Mercado Libre = ' + d.n + ' (' + d.det + '; hoy ' + antes + ')', d.n];
  const p = await mlRaw('/items/' + ref, tok, { method: 'PUT', body: JSON.stringify({ available_quantity: d.n }) });
  if (!p.ok) {
    if (it.user_product_id && (p.status === 403 || /user.?product/i.test(p.msg))) {
      const a2 = await upStock(String(it.user_product_id), d.n, tok);
      await uxGuardar(q.codigo, 'ML', d, it.title || '');
      return ['APLICADO', 'Existencia en Mercado Libre = ' + d.n + ' por producto de usuario ' + it.user_product_id + ' (' + d.det + '; antes ' + a2 + ')', d.n];
    }
    if (p.status === 403 && /policy/i.test(p.msg)) return ['ERROR', 'Mercado Libre no deja cambiar esta publicación desde el 360 (políticas de medicamentos): ponga ' + d.n + ' a mano y marque «Resuelto».', d.n];
    return ['ERROR', 'Mercado Libre ' + p.status + ' al guardar ' + d.n + ': ' + p.msg + (d.n === 0 ? '. Sin existencia en el 360: PAUSE la publicación a mano para no vender lo que no hay.' : ''), d.n];
  }
  await uxGuardar(q.codigo, 'ML', d, it.title || '');
  return ['APLICADO', 'Existencia en Mercado Libre = ' + d.n + (d.n === 0 ? ' (queda pausada por falta de existencia)' : '') + ' (' + d.det + '; antes ' + antes + ')', d.n];
}

/* v434 · Existencia en la página (WooCommerce) */
async function stockWeb(q: any, seco: boolean): Promise<[string, string, number | null]> {
  const ck = Deno.env.get('WC_CONSUMER_KEY'), cs = Deno.env.get('WC_CONSUMER_SECRET');
  if (!q.ref) return ['ERROR', 'El producto no está enlazado a la página: enlácelo en el panel (🔗) o créelo en la tienda.', null];
  if (!ck || !cs) { const d0 = await disponible(q.codigo, 'PAGINA', ''); return ['ERROR', 'El 360 no tiene la clave de escritura de la página (WooCommerce). Existencia que debe quedar: ' + (d0?.n ?? '?') + ' (' + (d0?.det ?? '') + ').', d0?.n ?? null]; }
  const url = (Deno.env.get('WC_URL') || 'https://farmaciaamisalud.com') + '/wp-json/wc/v3/products/' + encodeURIComponent(q.ref);
  const au = { 'Authorization': 'Basic ' + btoa(ck + ':' + cs), 'Content-Type': 'application/json' };
  const r0 = await fetch(url, { headers: au }); const p0: any = await r0.json().catch(() => ({}));
  if (!r0.ok) return ['ERROR', 'La página respondió ' + r0.status + ' al leer el producto ' + q.ref + ': ' + corta(p0?.message || '', 160), null];
  if (p0.type === 'variable') return ['ERROR', 'El producto ' + q.ref + ' de la página tiene variaciones: cámbielo a mano y marque «Resuelto».', null];
  const d = await disponible(q.codigo, 'PAGINA', p0.name || '');
  if (!d) return ['ERROR', 'No pude calcular la existencia en el 360.', null];
  const antes = p0.manage_stock ? Number(p0.stock_quantity) : null;
  if (antes === d.n) { if (!seco) await uxGuardar(q.codigo, 'PAGINA', d, p0.name || ''); return ['APLICADO', 'La página ya tenía ' + d.n + ' (' + d.det + ')', d.n]; }
  if (seco) return ['APLICADO', '(PRUEBA) Quedaría en la página = ' + d.n + ' (' + d.det + '; hoy ' + (antes ?? 'sin manejo de existencia') + ')', d.n];
  const r1 = await fetch(url, { method: 'PUT', headers: au, body: JSON.stringify({ manage_stock: true, stock_quantity: d.n, stock_status: d.n > 0 ? 'instock' : 'outofstock' }) }); const p1: any = await r1.json().catch(() => ({}));
  if (!r1.ok) return ['ERROR', 'La página respondió ' + r1.status + ' al guardar: ' + corta(p1?.message || '', 160), d.n];
  await uxGuardar(q.codigo, 'PAGINA', d, p0.name || '');
  return ['APLICADO', 'Existencia en la página = ' + d.n + ' (' + d.det + '; antes ' + (antes ?? '?') + ')', d.n];
}

/* v483 · Precio en la página (WooCommerce): lo que Edwin escribe manda. Si la oferta es igual o mayor al nuevo precio, se quita. */
async function precioWeb(q: any): Promise<[string, string]> {
  const ck = Deno.env.get('WC_CONSUMER_KEY'), cs = Deno.env.get('WC_CONSUMER_SECRET');
  if (!q.ref) return ['ERROR', 'No existe en la página: hay que crear el producto.'];
  if (!ck || !cs) return ['ERROR', 'Falta la clave de la página (WC_CONSUMER_KEY / WC_CONSUMER_SECRET) en Supabase.'];
  const nv = Math.round(Number(q.nuevo)); if (!(nv > 0)) return ['ERROR', 'Precio no válido'];
  const url = (Deno.env.get('WC_URL') || 'https://farmaciaamisalud.com') + '/wp-json/wc/v3/products/' + encodeURIComponent(q.ref);
  const au = { 'Authorization': 'Basic ' + btoa(ck + ':' + cs), 'Content-Type': 'application/json' };
  const r0 = await fetch(url, { headers: au }); const p0: any = await r0.json().catch(() => ({}));
  if (!r0.ok) return ['ERROR', 'La página respondió ' + r0.status + ' al leer el producto ' + q.ref + ': ' + corta(p0?.message || '', 160)];
  if (p0.type === 'variable') return ['ERROR', 'El producto ' + q.ref + ' tiene variaciones: cámbielo a mano y marque «Resuelto».'];
  const antes = Number(p0.regular_price || 0), oferta = Number(p0.sale_price || 0);
  const body: any = { regular_price: String(nv) }; let extra = '';
  if (oferta && oferta >= nv) { body.sale_price = ''; extra = ' · se quitó la oferta de ' + oferta; }
  if (antes === nv && !body.hasOwnProperty('sale_price')) return ['APLICADO', 'La página ya tenía ' + nv];
  const r1 = await fetch(url, { method: 'PUT', headers: au, body: JSON.stringify(body) }); const p1: any = await r1.json().catch(() => ({}));
  if (!r1.ok) return ['ERROR', 'La página respondió ' + r1.status + ' al guardar el precio: ' + corta(p1?.message || '', 160)];
  return ['APLICADO', 'Precio de la página = ' + nv + ' (antes ' + antes + ')' + extra];
}

async function sincronizar(filtro?: { codigo?: string }) {
  /* v434: hasta 60 por pasada (antes 30) y filtro por código para la prueba */
  const Q: any[] = (await db('precios_cola?select=*&estado=eq.PENDIENTE&canal=in.(ML,ML_STOCK,PAGINA,PAGINA_STOCK)' + (filtro?.codigo ? '&codigo=eq.' + encodeURIComponent(filtro.codigo) : '') + '&order=id&limit=60')) || [];
  if (!Q.length) return { ok: true, procesados: 0 };
  let tok = '', err = '';
  if (Q.some(q => q.canal.startsWith('ML'))) { try { tok = (await token()).tok; } catch (e) { err = (e as Error).message; } }
  const res: any[] = [];
  for (const q of Q) {
    const marca = (estado: string, detalle: string) => rpcSR('precios_cola_marcar', { p_id: q.id, p_estado: estado, p_detalle: detalle });
    try {
      if (q.canal === 'PAGINA_STOCK' || q.canal === 'ML_STOCK') {
        if (q.canal === 'ML_STOCK' && !q.ref) { await marca('ERROR', 'No existe en Mercado Libre: crear por portafolio (norma 2-ene: no requiere nuevo OK).'); res.push([q.id, 'ERROR']); continue; }
        if (q.canal === 'ML_STOCK' && !tok) { await marca('ERROR', err || 'Sin conexión con Mercado Libre'); res.push([q.id, 'ERROR']); continue; }
        const [est, det, n] = q.canal === 'ML_STOCK' ? await stockML(q, tok, false) : await stockWeb(q, false);
        if (n != null) await rpcSR('precios_cola_nuevo', { p_id: q.id, p_nuevo: n });
        await marca(est, det); res.push([q.id, est]); continue;
      }
      /* ===== precios: SIN CAMBIOS respecto a v399 ===== */
      if (q.canal === 'PAGINA') { const [est, det] = await precioWeb(q); await marca(est, det); res.push([q.id, est]); continue; }
      if (!q.ref) { await marca('ERROR', 'No existe en Mercado Libre: crear por portafolio (norma 2-ene: no requiere nuevo OK).'); res.push([q.id, 'ERROR']); continue; }
      if (!tok) { await marca('ERROR', err || 'Sin conexión con Mercado Libre'); res.push([q.id, 'ERROR']); continue; }
      const it = await ml('/items/' + q.ref + '?attributes=id,status,price,available_quantity,variations,catalog_listing', tok);
      if (it.status !== 'active' && it.status !== 'paused') { await marca('ERROR', 'La publicación está ' + (({ under_review: 'en revisión', closed: 'cerrada', inactive: 'inactiva', not_yet_active: 'aún no activa', payment_required: 'con pago pendiente' } as Record<string, string>)[it.status] ?? it.status) + ' en Mercado Libre: revísela y marque «Resuelto».'); res.push([q.id, 'ERROR']); continue; }
      if ((it.variations || []).length) { await marca('ERROR', 'La publicación tiene variaciones: cámbiela a mano en Mercado Libre y marque «Resuelto».'); res.push([q.id, 'ERROR']); continue; }
      if (!(Number(q.nuevo) > 0)) { await marca('ERROR', 'Precio no válido'); continue; }
      await ml('/items/' + q.ref, tok, { method: 'PUT', body: JSON.stringify({ price: Math.round(Number(q.nuevo)) }) });
      await marca('APLICADO', 'Precio cambiado en Mercado Libre (antes ' + it.price + ')');
      res.push([q.id, 'APLICADO']);
    } catch (e) { await marca('ERROR', corta((e as Error).message, 400)).catch(() => {}); res.push([q.id, 'ERROR']); }
  }
  return { ok: true, procesados: res.length, res };
}

/* v434 · Prueba con 1 producto (gerencia). seco=true: solo calcula y lee los canales, no escribe nada. */
async function empujar(codigo: string, seco: boolean) {
  if (!seco) { const n = await rpcSR('eng_encolar_', { p_codigo: codigo, p_motivo: 'prueba de gerencia', p_forzar: true }); return { encolados: n, ...(await sincronizar({ codigo })) }; }
  const out: any = { ok: true, seco: true, codigo };
  let tok = ''; try { tok = (await token()).tok; } catch (e) { out.ml_conexion = (e as Error).message; }
  for (const k of ['ML_STOCK', 'PAGINA_STOCK']) {
    const ref = await rpcSR('eng_ref_', { p_codigo: codigo, p_canal: k }).catch(() => null);
    if (!ref) { out[k] = 'no enlazado'; continue; }
    try { out[k] = { ref, r: k === 'ML_STOCK' ? (tok ? await stockML({ codigo, ref }, tok, true) : 'sin conexión ML') : await stockWeb({ codigo, ref }, true) }; }
    catch (e) { out[k] = { ref, error: corta((e as Error).message, 300) }; }
  }
  return out;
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
    if (acc === 'empujar') { /* v434 · prueba con 1 producto (solo gerencia, no por cron) */ if (cron) return R({ ok: false, error: 'Acción no permitida por cron' }, 403); const c = String(b.codigo || '').trim(); if (!c) return R({ ok: false, error: 'Falta el código' }); return R(await empujar(c, b.seco !== false)); }
    return R({ ok: false, error: 'Acción no válida' }, 400);
  } catch (e) { return R({ ok: false, error: corta((e as Error).message, 300) }, 200); }
});

