// AMI SALUD 360 · Pedidos y etiquetas de Mercado Libre por API (Droguería AMI SALUD · cuenta FARMACIAAMISALUD) · v391 (cédula por billing-info v2)
// Acciones (POST JSON):
//   sincronizar {seco?}  (cron con x-cron-token, o gerencia)  trae las ventas pagadas de los últimos 3 días (todas las páginas),
//                        carga en ami360.pagina_pedidos las que falten (on conflict do nothing), actualiza ml_desde de las que ya están,
//                        descarga la etiqueta (PDF) de los envíos listos para imprimir y la guarda en Storage «ml-etiquetas».
//                        seco=true: solo cuenta, no escribe nada ni descarga etiquetas.
//   rellenar {seco?,max?} (gerencia o cron)  trae cédula/NIT (billing-info v2) de los pedidos ML vivos que no la tienen.
//   etiqueta {id}        (cualquier usuario del 360)  devuelve un enlace firmado (10 min) del PDF guardado de ese pedido.
//   explorar {orden?}    (gerencia o cron)  muestra la estructura (sin datos de pago) de una venta y su envío, para revisar el formato.
// Reutiliza la conexión OAuth de ml-preguntas (tabla ami360.ml_conexion). No despacha, no cancela, no escribe a compradores,
// no cambia publicaciones ni precios. Claves: ML_CLIENT_SECRET (Secrets). Ninguna clave va en el código.

// deno-lint-ignore-file no-explicit-any
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-token', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const BASE = Deno.env.get('SUPABASE_URL')!;
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const PUB = Deno.env.get('SUPABASE_ANON_KEY') || '';
const ML_ID = Deno.env.get('ML_CLIENT_ID') || '6017806057197425';
const ML_SECRET = Deno.env.get('ML_CLIENT_SECRET') || '';
const ML = 'https://api.mercadolibre.com';
const BUCKET = 'ml-etiquetas';
const QUIEN = 'API pedidos ML';

const R = (x: unknown, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const corta = (s: any, n: number) => String(s ?? '').slice(0, n);

// ---------- Hora de Bogotá ----------
const partes = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
const diaBog = (d: Date) => { const p = partes(d); return `${p.year}-${p.month}-${p.day}`; };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const horaBog = (d: Date) => { const p = partes(d); const h = Number(p.hour); return `${Number(p.day)} ${MES[Number(p.month) - 1]} ${(h % 12) || 12}:${p.minute} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const sello = (d: Date) => { const p = partes(d); return `${p.year}-${p.month}-${p.day}_${p.hour}${p.minute}`; };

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
const conexion = async () => ((await db('ml_conexion?id=eq.1&select=*')) || [])[0] || null;

// ---------- Mercado Libre (misma lógica de ml-preguntas) ----------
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
class MLError extends Error { status: number; constructor(m: string, s: number) { super(m); this.status = s; } }
async function mlGet(path: string, tok: string, extra: Record<string, string> = {}) {
  const h = await fetch(ML + path, { headers: { Authorization: 'Bearer ' + tok, Accept: 'application/json', ...extra } });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok) throw new MLError('Mercado Libre ' + h.status + ' en ' + path.split('?')[0] + ': ' + corta(j.message || j.error, 120), h.status);
  return j;
}

// ---------- Lectura de ventas ----------
async function buscarOrdenes(tok: string, seller: number, estado: string, desde: Date) {
  const L: any[] = []; let off = 0, total = 0;
  do {
    const r = await mlGet(`/orders/search?seller=${seller}&order.status=${estado}&order.date_created.from=${encodeURIComponent(desde.toISOString().replace('Z', '-00:00'))}&sort=date_desc&limit=50&offset=${off}`, tok);
    const res = r.results || []; L.push(...res); total = Number(r.paging?.total || 0); off += 50;
    if (!res.length) break;
  } while (off < total && off < 1000);
  return L;
}
const envio = (tok: string, id: any) => mlGet('/shipments/' + id, tok, { 'x-format-new': 'true' });
/* v391 · Datos de facturación del comprador. ML ya no manda buyer.identification en /orders y el viejo
   /orders/{id}/billing_info responde 403/404. Lo vigente: GET /orders/{id} → buyer.billing_info.id y luego
   GET /orders/billing-info/MCO/{billing_info_id} con x-version: 2 (buyer.billing_info.identification.type/number,
   name, last_name, address). Si nada lo trae, se devuelve vacío con el motivo (y queda el aviso en el 360). */
const TIPOS: Record<string, string> = { CC: 'CC', 'C.C.': 'CC', CE: 'CE', NIT: 'NIT', PAS: 'PA', PASAPORTE: 'PA', PA: 'PA', TI: 'TI', DNI: 'CC' };
async function facturacion(tok: string, orden: any, det?: any) {
  const diag: string[] = [];
  const vacio = (m: string) => ({ tipo_doc: '', documento: '', nombre: '', direccion: '', ciudad: '', depto: '', motivo: m });
  let o = det;
  if (!o || !o.buyer || !('billing_info' in o.buyer)) { try { o = await mlGet('/orders/' + orden, tok); } catch (e) { diag.push('orden ' + ((e as MLError).status || (e as Error).message)); } }
  const bid = o?.buyer?.billing_info?.id;
  if (bid) {
    try {
      const j = await mlGet('/orders/billing-info/MCO/' + bid, tok, { 'x-version': '2' });
      const b = j.buyer?.billing_info || j.billing_info || j || {};
      const id = b.identification || {}; const ad = b.address || {};
      const doc = String(id.number || b.doc_number || '').replace(/[^0-9A-Za-z-]/g, '');
      if (doc) {
        const t = String(id.type || b.doc_type || '').toUpperCase();
        return { tipo_doc: TIPOS[t] || t, documento: doc, nombre: corta(b.business_name || [b.name, b.last_name].filter(Boolean).join(' '), 120),
          direccion: corta([ad.street_name, ad.street_number].filter(Boolean).join(' ') + (ad.comment ? ', ' + ad.comment : ''), 300),
          ciudad: corta(ad.city_name || ad.city?.name || '', 80), depto: corta(ad.state?.name || ad.state_name || '', 80), motivo: '' };
      }
      diag.push('v2 sin documento' + (b.status || j.status ? ' (' + (b.status || j.status) + ')' : ''));
    } catch (e) { diag.push('v2 ' + ((e as MLError).status || '') + ' ' + corta((e as Error).message, 80)); }
  } else diag.push('la venta no trae billing_info.id');
  try { /* respaldo: versión vieja (para ventas antiguas) */
    const j = await mlGet('/orders/' + orden + '/billing_info', tok);
    const b = j.billing_info || j || {};
    const ad: Record<string, string> = {}; for (const a of b.additional_info || []) ad[a.type] = a.value;
    const doc = b.doc_number || ad.DOC_NUMBER || '';
    if (doc) return { tipo_doc: b.doc_type || ad.DOC_TYPE || '', documento: String(doc), nombre: [ad.FIRST_NAME, ad.LAST_NAME].filter(Boolean).join(' ') || ad.BUSINESS_NAME || '', direccion: '', ciudad: ad.CITY_NAME || '', depto: ad.STATE_NAME || '', motivo: '' };
  } catch (e) { diag.push('v1 ' + ((e as MLError).status || '')); }
  return vacio(diag.join('; '));
}
// Órdenes de un N.º de venta del 360 (pack o venta suelta)
async function ordenesDe(tok: string, num: string): Promise<string[]> {
  try { const k = await mlGet('/packs/' + num, tok); const L = (k.orders || []).map((x: any) => String(x.id)).filter(Boolean); if (L.length) return L; } catch { /* no es carrito */ }
  return [num];
}
const SIN_DOC = '&or=(cliente->>documento.is.null,cliente->>documento.eq.)'; // no pisa una cédula que alguien escribió mientras tanto
// Rellena cédula/NIT de los pedidos ML vivos que no la tienen (cada pedido se reintenta cada 30 min como máximo)
async function rellenar(tok: string, seco: boolean, max = 15, forzar = false) {
  const L: any[] = await db('pagina_pedidos?select=id,numero,cliente,estado&canal=eq.ML&estado=not.in.(completed,cancelled,refunded,failed)&order=fecha.desc&limit=200');
  const sin = L.filter((p) => !String(p.cliente?.documento || '').trim() && (forzar || !p.cliente?.doc_intento || Date.now() - new Date(p.cliente.doc_intento).getTime() > 30 * 60 * 1000)).slice(0, max);
  let con = 0; const siguen: string[] = [], motivos: Record<string, number> = {};
  for (const p of sin) {
    let f: any = null;
    for (const oid of await ordenesDe(tok, String(p.numero || p.id))) { f = await facturacion(tok, oid); if (f.documento) break; }
    if (f?.documento) {
      con++; if (seco) continue;
      const c = { ...(p.cliente || {}), tipo_doc: f.tipo_doc, documento: f.documento, doc_fuente: 'ML', doc_intento: null } as any;
      if (f.nombre) { if (c.nombre && c.nombre !== f.nombre) c.nombre_envio = c.nombre; c.nombre = f.nombre; }
      if (f.direccion || f.ciudad) c.fact = { direccion: f.direccion, ciudad: f.ciudad, depto: f.depto };
      await db('pagina_pedidos?id=eq.' + p.id + SIN_DOC, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ cliente: c }) });
    } else {
      siguen.push(String(p.id)); const m = f?.motivo || '?'; motivos[m] = (motivos[m] || 0) + 1;
      if (!seco) await db('pagina_pedidos?id=eq.' + p.id + SIN_DOC, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ cliente: { ...(p.cliente || {}), doc_intento: new Date().toISOString(), doc_motivo: corta(m, 200) } }) });
    }
  }
  return { revisados: sin.length, con_documento: con, siguen_sin: siguen.length, ids_sin: siguen, motivos, pendientes_total: L.filter((p) => !String(p.cliente?.documento || '').trim()).length };
}
// Fecha desde la que ML deja imprimir la etiqueta (null si ya se puede o no se sabe)
function desdeEtiqueta(s: any, hoy: string): string | null {
  if (!s || s.status !== 'ready_to_ship' && !['pending', 'handling'].includes(s.status)) return null;
  const f = s.lead_time?.buffering?.date;
  if (!f || new Date(f).getTime() <= Date.now()) return null;
  const d = diaBog(new Date(f));
  return d > hoy ? d : null;
}
// Ya deja imprimir: listo para imprimir y sin espera (buffering) vigente
const enEspera = (s: any) => { const f = s?.lead_time?.buffering?.date; return !!f && new Date(f).getTime() > Date.now(); };
const listaImprimir = (s: any) => s && s.status === 'ready_to_ship' && s.substatus === 'ready_to_print' && !enEspera(s);
const porDespachar = (s: any) => s && s.status === 'ready_to_ship' && ['ready_to_print', 'printed', 'ready_for_pickup'].includes(s.substatus) && !enEspera(s);

// ---------- Storage ----------
async function subirPDF(nombre: string, bytes: Uint8Array<ArrayBuffer>) {
  const h = await fetch(BASE + '/storage/v1/object/' + BUCKET + '/' + nombre, { method: 'POST', headers: { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/pdf', 'x-upsert': 'true' }, body: bytes });
  if (!h.ok) throw new Error('Storage ' + h.status + ': ' + corta(await h.text(), 150));
}
async function firmar(nombre: string) {
  const h = await fetch(BASE + '/storage/v1/object/sign/' + BUCKET + '/' + nombre, { method: 'POST', headers: { apikey: SR, Authorization: 'Bearer ' + SR, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
  const j: any = await h.json().catch(() => ({}));
  if (!h.ok || !j.signedURL) throw new Error('No se pudo abrir la etiqueta (' + h.status + ')');
  return BASE + '/storage/v1' + j.signedURL;
}
async function bajarEtiqueta(tok: string, ship: any) {
  const h = await fetch(ML + '/shipment_labels?shipment_ids=' + ship + '&response_type=pdf', { headers: { Authorization: 'Bearer ' + tok, Accept: 'application/pdf' } });
  if (!h.ok) { const t = await h.text(); throw new MLError('etiqueta ' + h.status + ' ' + corta(t, 120), h.status); }
  const b: Uint8Array<ArrayBuffer> = new Uint8Array(await h.arrayBuffer());
  if (b.length < 500 || String.fromCharCode(...b.slice(0, 4)) !== '%PDF') throw new MLError('etiqueta: Mercado Libre no devolvió un PDF', 0);
  return b;
}
const RUTA = /ml-etiquetas\/([0-9_-]+\d\.pdf)/;

// ---------- Sincronizar ----------
async function sincronizar(seco: boolean) {
  const ahora = new Date(), hoy = diaBog(ahora), hora = horaBog(ahora);
  const { tok, seller } = await token();
  const desde = new Date(ahora.getTime() - 3 * 24 * 3600 * 1000);
  const pagadas = await buscarOrdenes(tok, seller, 'paid', desde);
  let canceladasML: any[] = []; try { canceladasML = await buscarOrdenes(tok, seller, 'cancelled', desde); } catch { /* solo es para avisar */ }

  // Agrupa por N.º de venta (pack si es carrito; si no, la orden), que es el número que usa el 360
  const G = new Map<string, any[]>();
  for (const o of pagadas) { const k = String(o.pack_id || o.id); if (!G.has(k)) G.set(k, []); G.get(k)!.push(o); }
  const ids = [...G.keys()];
  const ya: any[] = ids.length ? await db('pagina_pedidos?select=id,numero,estado,nota,ml_desde,envio&id=in.(' + ids.join(',') + ')') : [];
  const porId = new Map(ya.map((p) => [String(p.id), p]));
  // También por número de orden suelta o guía (por si alguna se cargó con otro identificador)
  const ordenes = pagadas.map((o) => String(o.id)).filter((x) => !porId.has(x));
  const extra: any[] = ordenes.length ? await db('pagina_pedidos?select=id,numero,estado,nota,ml_desde,envio&canal=eq.ML&id=in.(' + ordenes.join(',') + ')') : [];
  const porOrden = new Map(extra.map((p) => [String(p.id), p]));

  let cargadas = 0, porDesp = 0, enProc = 0, etiq = 0, actualizadas = 0, sinEnvio = 0;
  const errores: string[] = [], bajadas: string[] = [], nuevas: string[] = [], cambia: string[] = []; const hist: Record<string, number> = {}; let etiqNoDeja = '';
  for (const [num, os] of G) {
    try {
      const o0 = os[0];
      let p = porId.get(num) || os.map((o) => porOrden.get(String(o.id))).find(Boolean) || null;
      const shipId = o0.shipping?.id || null;
      let s: any = null;
      if (shipId) { try { s = await envio(tok, shipId); } catch (e) { errores.push(num + ' envío: ' + (e as Error).message); } } else sinEnvio++;
      if (s?.logistic?.type === 'fulfillment' || s?.logistic_type === 'fulfillment') continue; // lo despacha ML desde su bodega
      if (s && ['cancelled'].includes(s.status)) continue;
      const mlDesde = desdeEtiqueta(s, hoy);
      const hk = s ? s.status + '/' + (s.substatus || '-') + (s.lead_time?.buffering?.date ? '/buf:' + s.lead_time.buffering.date : '') : 'sin_envio'; hist[hk] = (hist[hk] || 0) + 1;
      if (porDespachar(s)) porDesp++; else if (s && (enEspera(s) || ['pending', 'handling'].includes(s.status))) enProc++;

      if (!p) {
        if (seco) { cargadas++; nuevas.push(num); continue; }
        let fac: any = { documento: '' }; for (const o of os) { fac = await facturacion(tok, o.id); if (fac.documento) break; }
        const ra = s?.destination?.shipping_address || s?.receiver_address || {};
        const items = os.flatMap((o) => (o.order_items || []).map((x: any) => ({ sku: x.item?.seller_sku || x.item?.seller_custom_field || x.item?.id || '', cantidad: Number(x.quantity) || 1, total: Math.round(Number(x.unit_price || 0) * Number(x.quantity || 1)), nombre: x.item?.title || '' })));
        const total = items.reduce((a, x) => a + x.total, 0);
        const nombre = fac.nombre || s?.destination?.receiver_name || ra.receiver_name || [o0.buyer?.first_name, o0.buyer?.last_name].filter(Boolean).join(' ') || o0.buyer?.nickname || 'Comprador ML';
        const bta = /bogot/i.test(ra.state?.name || '');
        const dir = [ra.address_line || [ra.street_name, ra.street_number].filter(Boolean).join(' '), ra.comment, bta ? [ra.neighborhood?.name, ra.city?.name].filter(Boolean).join(', ') : ''].filter(Boolean).join(', ');
        const est = !s ? 'sin envío de Mercado Envíos' : listaImprimir(s) || porDespachar(s) ? 'etiqueta lista' : mlDesde ? 'etiqueta desde ' + mlDesde.split('-').reverse().join('/') : s.status + (s.substatus ? '/' + s.substatus : '');
        const fila = { id: Number(num), numero: num, estado: 'processing', fecha: o0.date_created, total, pago: 'ml', pago_titulo: 'Mercado Pago', pagado: true,
          cliente: { nombre: corta(nombre, 120), tipo_doc: fac.tipo_doc || '', documento: fac.documento || '', celular: '', ...(fac.documento ? { doc_fuente: 'ML' } : { doc_intento: new Date().toISOString(), doc_motivo: corta(fac.motivo, 200) }), ...(fac.direccion || fac.ciudad ? { fact: { direccion: fac.direccion, ciudad: fac.ciudad, depto: fac.depto } } : {}) },
          envio: { total: 0, metodo: 'Mercado Envíos', direccion: corta(dir, 300), ciudad: bta ? 'Bogotá' : ra.city?.name || '', depto: ra.state?.name || '', guia_ml: shipId ? String(shipId) : null },
          items, nota: `Cargado por ${QUIEN} ${hora} · ${est[0].toUpperCase() + est.slice(1)}.`, canal: 'ML', ml_desde: mlDesde };
        const r = await db('pagina_pedidos?on_conflict=id', { method: 'POST', headers: { Prefer: 'return=representation,resolution=ignore-duplicates' }, body: JSON.stringify(fila) });
        if (Array.isArray(r) && r.length) { cargadas++; nuevas.push(num); p = r[0]; } else { p = ((await db('pagina_pedidos?select=id,numero,estado,nota,ml_desde,envio&id=eq.' + num)) || [])[0]; }
      } else if (p.estado !== 'completed' && p.estado !== 'cancelled' && (p.ml_desde || null) !== mlDesde) {
        cambia.push(num + ':' + (p.ml_desde || '-') + '→' + (mlDesde || '-'));
        if (seco) continue;
        await db('pagina_pedidos?id=eq.' + p.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ml_desde: mlDesde }) });
        p.ml_desde = mlDesde; actualizadas++;
      }

      // Etiqueta: solo la que ya deja imprimir, una vez por pedido, y nunca de pedidos cerrados o cancelados
      if (!seco && p && shipId && listaImprimir(s) && !etiqNoDeja && !['completed', 'cancelled'].includes(p.estado) && !RUTA.test(p.nota || '') && etiq < 40) {
        try {
          const pdf = await bajarEtiqueta(tok, shipId);
          const nombre = sello(new Date()) + '_' + shipId + '.pdf';
          await subirPDF(nombre, pdf);
          const nota = corta(((p.nota || '').trim() + ` · Etiqueta descargada ${horaBog(new Date())} (${BUCKET}/${nombre})`).replace(/^ · /, ''), 2000);
          await db('pagina_pedidos?id=eq.' + p.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nota }) });
          etiq++; bajadas.push(num);
        } catch (e) {
          const st = (e as MLError).status;
          if (st === 401 || st === 403) etiqNoDeja = 'La API no dejó bajar etiquetas (' + st + '): permiso insuficiente; el agente del navegador sigue descargándolas.';
          else errores.push(num + ' ' + (e as Error).message);
        }
      }
    } catch (e) { errores.push(num + ': ' + (e as Error).message); }
  }

  // v391 · cédula de los que siguen sin ella
  let rel: any = null; if (!seco) { try { rel = await rellenar(tok, false, 12); } catch (e) { errores.push('cédulas: ' + (e as Error).message); } }

  // Canceladas en ML: solo se avisan
  const cG = [...new Set(canceladasML.map((o) => String(o.pack_id || o.id)))].filter((k) => !G.has(k));
  let avisoC = '';
  if (cG.length) {
    const en: any[] = await db('pagina_pedidos?select=id,estado&id=in.(' + cG.join(',') + ')').catch(() => []);
    const vivas = en.filter((p) => !['cancelled', 'refunded', 'failed'].includes(p.estado));
    if (vivas.length) avisoC = ' ⚠️ Canceladas en ML que en el 360 siguen activas (no despachar, revisar): ' + vivas.map((p) => '#' + p.id + ' (' + p.estado + ')').join(', ') + '.';
  }
  const nota = corta(`${hora}: ${G.size} venta(s) pagada(s) en 3 días · ${cargadas} nueva(s) cargada(s)${nuevas.length ? ' (' + nuevas.map((x) => '#' + x).join(', ') + ')' : ''} · ${porDesp} lista(s) para despachar · ${enProc} en espera de etiqueta · ${actualizadas} con fecha de etiqueta actualizada · ${etiq} etiqueta(s) descargada(s)${bajadas.length ? ' (' + bajadas.map((x) => '#' + x).join(', ') + ')' : ''} en Storage «${BUCKET}» · ${cG.length} cancelada(s) en ML.${rel ? ' Cédulas: ' + rel.con_documento + ' traída(s), ' + rel.pendientes_total + ' pedido(s) vivo(s) sin cédula.' : ''}${avisoC}${etiqNoDeja ? ' ' + etiqNoDeja : ''}${errores.length ? ' Errores: ' + errores.join(' | ') : ''}${seco ? ' (PRUEBA EN SECO: no se escribió nada)' : ''}`, 1900);
  if (!seco) {
    await db('ml_revisiones', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ tipo: 'COMPARADO', quien: QUIEN, nota, por_despachar: porDesp, en_proceso: enProc, canceladas: cG.length, cargadas }) });
    await db('meta?on_conflict=clave', { method: 'POST', headers: { Prefer: 'return=minimal,resolution=merge-duplicates' }, body: JSON.stringify({ clave: 'ml_revisado', valor: new Date().toISOString(), actualizado: new Date().toISOString() }) });
  }
  return { ok: true, seco, ventas: G.size, cargadas, nuevas, por_despachar: porDesp, en_proceso: enProc, actualizadas, etiquetas: etiq, bajadas, canceladas: cG.length, cedulas: rel, sin_envio: sinEnvio, hist, cambia, etiq_no_deja: etiqNoDeja || null, errores, nota };
}

// ---------- Explorar (estructura, sin datos personales completos) ----------
async function explorar(orden?: string) {
  const { tok, seller } = await token();
  const L = await buscarOrdenes(tok, seller, 'paid', new Date(Date.now() - 3 * 24 * 3600 * 1000));
  const o = orden ? (await mlGet('/orders/' + orden, tok)) : L[0];
  if (!o) return { ok: true, nada: true, total: L.length };
  let s: any = null; try { if (o.shipping?.id) s = await envio(tok, o.shipping.id); } catch (e) { s = { error: (e as Error).message }; }
  const bi: any = {};
  try { const d = orden ? o : await mlGet('/orders/' + o.id, tok); bi.detalle_buyer = Object.keys(d.buyer || {}); bi.tiene_billing_id = !!d.buyer?.billing_info?.id; const f = await facturacion(tok, o.id, d); bi.resultado = { tipo: f.tipo_doc || null, tiene_doc: !!f.documento, tiene_nombre: !!f.nombre, tiene_dir: !!f.direccion, motivo: f.motivo }; } catch (e) { bi.detalle = (e as Error).message; }
  for (const [k, path, hd] of [['v1', '/orders/' + o.id + '/billing_info', {}], ['v2', o.buyer?.billing_info?.id ? '/orders/billing-info/MCO/' + o.buyer.billing_info.id : '', { 'x-version': '2' }]] as any[]) {
    if (!path) { bi[k] = 'sin id'; continue; }
    try { const j = await mlGet(path, tok, hd); bi[k] = { claves: Object.keys(j), bi: Object.keys(j.billing_info || j.buyer?.billing_info || {}), ident: j.buyer?.billing_info?.identification ? Object.keys(j.buyer.billing_info.identification) : null, tipo: j.billing_info?.doc_type || j.buyer?.billing_info?.identification?.type || null, adicional: (j.billing_info?.additional_info || []).map((a: any) => a.type) }; } catch (e) { bi[k] = (e as Error).message; }
  }
  let etq: any = null;
  if (o.shipping?.id && s && s.status === 'ready_to_ship' && s.substatus !== 'ready_to_print') { try { etq = { ok: true, bytes: (await bajarEtiqueta(tok, o.shipping.id)).length }; } catch (e) { etq = { ok: false, error: (e as Error).message, status: (e as MLError).status }; } } /* solo prueba con una ya impresa: no cambia su estado y no se guarda */
  const da = s?.destination?.shipping_address || {};
  return { ok: true, prueba_etiqueta: etq, total: L.length, buyer: Object.keys(o.buyer || {}), billing: bi, destino_ej: { city: da.city?.name, municipality: da.municipality?.name || da.municipality, neighborhood: da.neighborhood?.name, state: da.state?.name, receiver: s?.destination ? Object.keys(s.destination) : null }, ids: L.slice(0, 30).map((x) => [x.id, x.pack_id, x.shipping?.id]), orden: { id: o.id, pack_id: o.pack_id, status: o.status, date_created: o.date_created, total_amount: o.total_amount, items: (o.order_items || []).map((x: any) => ({ sku: x.item?.seller_sku, title: corta(x.item?.title, 40), q: x.quantity, p: x.unit_price })) },
    envio: s && { status: s.status, substatus: s.substatus, logistic: s.logistic, lead_time: s.lead_time, claves: Object.keys(s), destino: s.destination ? Object.keys(s.destination.shipping_address || {}) : null } };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return R({ ok: true, info: 'Pedidos y etiquetas de Mercado Libre del 360' });
  let acc = '';
  try {
    const b: any = await req.json().catch(() => ({}));
    const cron = req.headers.get('x-cron-token') || '';
    let geren = false;
    acc = String(b.accion || '');
    if (cron) {
      if (!(await rpcSR('cron_token_ok', { p: cron }))) return R({ ok: false, error: 'No autorizado' }, 401);
    } else {
      const auth = req.headers.get('Authorization') || '', apikey = req.headers.get('apikey') || PUB;
      if (!auth.startsWith('Bearer ')) return R({ ok: false, error: 'Entre de nuevo al 360.' }, 401);
      if (acc === 'etiqueta') {
        const u = await fetch(BASE + '/auth/v1/user', { headers: { apikey: PUB || apikey, Authorization: auth } }).catch(() => null);
        if (!u || !u.ok) return R({ ok: false, error: 'Entre de nuevo al 360.' }, 401);
      } else {
        geren = !!(await rpcUser('es_gerencia', {}, auth, apikey));
        if (!geren) return R({ ok: false, error: 'Solo gerencia.' }, 403);
      }
    }
    if (acc === 'sincronizar') return R(await sincronizar(!!b.seco));
    if (acc === 'rellenar') { const { tok } = await token(); return R({ ok: true, ...(await rellenar(tok, !!b.seco, Math.min(Number(b.max) || 60, 80), true)) }); }
    if (acc === 'explorar') return R(await explorar(b.orden ? String(b.orden).replace(/\D/g, '') : undefined));
    if (acc === 'guardar_etiqueta') { /* gerencia o cron: baja y guarda la etiqueta de una venta que ya está lista para despachar (también reimpresión) */
      const p = ((await db('pagina_pedidos?select=id,nota,estado,envio&canal=eq.ML&id=eq.' + Number(b.id))) || [])[0];
      if (!p || !p.envio?.guia_ml) return R({ ok: false, error: 'No está esa venta de Mercado Libre o no tiene envío' });
      if (RUTA.test(p.nota || '')) return R({ ok: true, ya: RUTA.exec(p.nota)![1] });
      const { tok } = await token(); const sh = await envio(tok, p.envio.guia_ml);
      if (sh.status !== 'ready_to_ship' || enEspera(sh)) return R({ ok: false, error: 'Mercado Libre todavía no deja imprimir esa etiqueta (' + sh.status + '/' + sh.substatus + ')' });
      const pdf = await bajarEtiqueta(tok, p.envio.guia_ml); const nombre = sello(new Date()) + '_' + p.envio.guia_ml + '.pdf';
      await subirPDF(nombre, pdf);
      await db('pagina_pedidos?id=eq.' + p.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nota: corta(((p.nota || '').trim() + ` · Etiqueta descargada ${horaBog(new Date())} (${BUCKET}/${nombre})`).replace(/^ · /, ''), 2000) }) });
      return R({ ok: true, archivo: nombre, bytes: pdf.length });
    }
    if (acc === 'etiqueta') {
      if (cron) return R({ ok: false, error: 'Acción no permitida por cron' }, 403);
      const p = ((await db('pagina_pedidos?select=id,nota,canal&id=eq.' + Number(b.id))) || [])[0];
      const m = p && RUTA.exec(p.nota || '');
      if (!m) return R({ ok: false, error: 'Esa venta todavía no tiene la etiqueta descargada. Ábrala en Mercado Libre.' });
      return R({ ok: true, url: await firmar(m[1]), archivo: m[1] });
    }
    return R({ ok: false, error: 'Acción desconocida' }, 400);
  } catch (e) {
    const m = (e as Error).message || String(e);
    try { if (acc === 'sincronizar') await db('ml_revisiones', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ tipo: 'COMPARADO', quien: QUIEN, nota: corta(horaBog(new Date()) + ': Error de la API de pedidos: ' + m, 1000), por_despachar: null, en_proceso: null, canceladas: null, cargadas: null }) }); } catch { /* */ }
    return R({ ok: false, error: m });
  }
});
