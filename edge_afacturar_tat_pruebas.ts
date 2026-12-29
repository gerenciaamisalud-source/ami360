// COPIA SOLO PARA PRUEBAS (SETT) de afacturar v362 (prefijo TAT) · 29 dic 2026. Siempre ambiente de pruebas.
// Facturación electrónica del 360 con Afacturar (Teleinte). La llave vive en el secreto AFACTURAR_TOKEN.
// v289 (22 dic 2026): factura una venta del 360 (fac_id). El prefijo lo decide el 360 (fe_previa): AMI si hay servicios, FAR si todo es de farmacia. TAT no se usa.
// Ambiente 'pruebas' = SETT (habilitación DIAN, no vale); 'produccion' = real ante la DIAN.
// v338 (28 dic 2026): FEV DEL SECTOR SALUD (Res. 948/2026 art. 11 y 12; Documento Técnico 2 v001 de MinSalud) detrás de un interruptor:
//   ami360.rips_config clave 'fev_salud' = {"pruebas":true|false,"produccion":true|false}. Solo aplica al prefijo AMI (servicios de salud).
//   FAR (droguería a particulares, sin paciente identificado) sigue como FEV convencional (Guía MinSalud FEVRG02, nota del núm. 6.2).
//   Con el interruptor apagado la solicitud sale EXACTAMENTE igual que antes.
//   Campos: sector SALUD, tipo_operacion SS-SinAporte, colección «usuario» con CODIGO_PRESTADOR (10 dígitos REPS), MODALIDAD_PAGO 04 (evento),
//   COBERTURA_PLAN_BENEFICIOS 15 (particular), NUMERO_CONTRATO/NUMERO_POLIZA vacíos, COPAGO/CUOTA_MODERADORA/CUOTA_RECUPERACION/PAGOS_COMPARTIDOS 0.00,
//   periodo_facturacion (fecha de la atención) y por renglón IDENTIFICACION_USUARIO y CODIGO_PRESTADOR_SERVICIO.
// v347 (28 dic 2026): + SOPORTE_FACTURACION SIN_CONTRATO, FACTURA_SIN_CONTRATO 05 y ANTICIPO 0.00 (Afacturar los exige); errores anidados [[...]] se leen.
// v338: acción 'rips' = valida el RIPS (JSON) de una FEV aceptada en el MUV del Ministerio a través de Afacturar (api/rips/cargar_fe_rips) y guarda el CUV.
//   Interruptor ami360.rips_config clave 'muv_afacturar' = {"pruebas":..,"produccion":..}. Requiere la suscripción FEV-RIPS de Afacturar.
// v350 (28 dic 2026): acción 'rips_pendientes' = REVISIÓN AUTOMÁTICA EN EL SERVIDOR (cron cada 10 min, 6 a. m.–10 p. m.; encabezado x-cron-token, rpc cron_token_ok).
//   Toma las FEV de salud de producción ACEPTADAS por la DIAN, sin CUV y con más de 10 minutos, y les aplica la misma validarRips() de la acción 'rips'
//   con el RIPS que el 360 ya generó y validó (rips_facturas.rips en estado LISTO). Reglas: máximo 3 intentos por factura (eventos AUTO_MUV);
//   CON_ERRORES o rechazo del MUV por datos = no se reintenta, queda para revisión humana (evento AUTO_REVISION); sin RIPS generado = evento AUTO_SIN_RIPS.
//   Nunca toca las VALIDADO ni las ENVIADO (manual). {seco:true} = prueba en seco: solo lista qué haría, no envía ni escribe nada.
// v376 (29 dic 2026): facturas TAT (Tatamá institucional) y de DISPENSACIÓN (bodega 011) llevan en cada renglón la descripción completa
//   (ami360.fe_desc_larga = med_ficha: principio, concentración, forma, presentación, marca/titular, CUM, IUM o «No registra», ATC, INVIMA, lote y vence,
//   y la leyenda de precio regulado si aplica). Máx. 300 caracteres en la descripción; lo que no cabe va en informacion_adicional DETALLE. AMI y FAR comercial no cambian.
//   Dispensación = venta con tipo 'DISPENSACION' o datos.bodega '011' o {dispensacion:true} en la llamada.
// v362 (29 dic 2026): PREFIJO TAT (Distribuciones Tatamá, misma resolución 18764120762012 y mismo NIT). AMI y FAR no cambian.
//   {tat_pedido: id} = factura un pedido del portal de droguerías (ami360.tat_pedidos, estado APARTADO). Solo gerencia.
//   Cliente = la droguería (NIT, razón social); renglones = los del pedido; plazo > 0 = crédito con vencimiento a los días del plazo.
//   En producción, si la DIAN la acepta, marca el pedido con ami360.tat_pedido_facturar (con el usuario de gerencia) y guarda
//   fe_documentos.tat_pedido_id. No deja facturar dos veces el mismo pedido. En 'pruebas' (SETT) no marca el pedido.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-token', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const NIT = '901164275';
type Amb = { url: string; prefijo: string; resolucion: string; inicio: number; tipo: number; rips: string };
const PRUEBAS: Amb = { url: 'https://servicios-pruebas.afacturar.com/api/vp/factura_nacional', prefijo: 'SETT', resolucion: '18760000001', inicio: 900001, tipo: 2, rips: 'https://servicios-pruebas.afacturar.com/api/rips/cargar_fe_rips' };
const PROD = 'https://servicios.afacturar.com/api/vp/factura_nacional';
const PROD_RIPS = 'https://servicios.afacturar.com/api/rips/cargar_fe_rips';
const AMB: Record<string, Record<string, Amb>> = {
  pruebas: { AMI: PRUEBAS, FAR: PRUEBAS, TAT: PRUEBAS },
  produccion: {
    AMI: { url: PROD, prefijo: 'AMI', resolucion: '18764120762012', inicio: 1, tipo: 1, rips: PROD_RIPS },
    FAR: { url: PROD, prefijo: 'FAR', resolucion: '18764120762012', inicio: 1, tipo: 1, rips: PROD_RIPS },
    TAT: { url: PROD, prefijo: 'TAT', resolucion: '18764120762012', inicio: 1, tipo: 1, rips: PROD_RIPS },
  },
};
const TIPO_DOC: Record<string, number> = { RC: 11, TI: 12, CC: 13, TE: 21, CE: 22, NIT: 31, PA: 41, PP: 41, DE: 42, PEP: 47, PPT: 48, NUIP: 91 };
class Mal extends Error {}
const r = (x: unknown) => new Response(JSON.stringify(x), { headers: { ...CORS, 'Content-Type': 'application/json' } });
const txt = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const m2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
// v347: Afacturar a veces devuelve los errores anidados (resultado = [[{propiedad, descripcion}]]): se aplanan antes de leerlos
const plano = (v: unknown): any[] => Array.isArray(v) ? (v as any[]).flat(Infinity as 1).filter((x: any) => x && typeof x === 'object') : [];
async function rpc(f: string, b: unknown, auth: string, key: string) {
  const h = await fetch(URL_ + '/rest/v1/rpc/' + f, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Profile': 'ami360', apikey: key, Authorization: auth }, body: JSON.stringify(b) }), t = await h.text();
  let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* vacío */ }
  if (!h.ok) throw new Mal(j?.message || 'No se pudo consultar el 360'); return j;
}
// Lectura y escritura directa de tablas con la llave de servicio (solo si existe)
async function tabla(path: string, metodo = 'GET', body?: unknown, extra: Record<string, string> = {}) {
  if (!SR) return null;
  const h = await fetch(URL_ + '/rest/v1/' + path, { method: metodo, headers: { 'Content-Type': 'application/json', 'Accept-Profile': 'ami360', 'Content-Profile': 'ami360', apikey: SR, Authorization: 'Bearer ' + SR, ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await h.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* vacío */ }
  return h.ok ? j : null;
}
// Interruptores en ami360.rips_config (si no se pueden leer, quedan apagados)
async function interruptores() {
  const o: Record<string, any> = { fev_salud: {}, muv_afacturar: {}, cod_prestador: '170420263901' };
  try { const L = await tabla('rips_config?select=clave,valor&clave=in.(fev_salud,muv_afacturar,cod_prestador)'); (L || []).forEach((x: any) => { o[x.clave] = x.valor; }); } catch { /* apagados */ }
  return o;
}
function ahora() {
  const d = new Date(Date.now() - 5 * 3600e3).toISOString();
  return { fecha: d.slice(0, 10), hora: d.slice(11, 19) };
}
type Salud = { prestador: string; usuario: string; desde: string; hasta: string };
// items: [{ descripcion, cantidad, valor_unitario (precio final cobrado), iva (porcentaje, 0 si excluido) }]
function armar(numero: number, A: Amb, cli: any, items: any[], pago: { medio: number; metodo: number; vence: string }, idt: string, salud?: Salud | null) {
  const { fecha, hora } = ahora();
  let base = 0, imp = 0; const ivas: Record<string, { b: number; v: number }> = {};
  const det = items.map((it, i) => {
    const cant = Math.max(0.01, Number(it.cantidad) || 1), p = Math.max(0, Number(it.iva) || 0), vu = Math.max(0, Number(it.valor_unitario) || 0) / (1 + p / 100);
    const tot = Math.round(cant * vu * 100) / 100, vi = Math.round(tot * p) / 100; base += tot; imp += vi;
    const k = m2(p); ivas[k] = ivas[k] || { b: 0, v: 0 }; ivas[k].b += tot; ivas[k].v += vi;
    const linea: any = { numero_linea: i + 1, cantidad: cant, unidad_de_cantidad: '94', valor_unitario: m2(vu), descripcion: txt(it.descripcion, 300) || 'Servicio',
      regalo: { es_regalo: false, cod_precio_referencia: 0, precio_referencia: '0.00' },
      cargo_descuento: { es_descuento: false, porcentaje_cargo_descuento: '0.00', valor_base_cargo_descuento: '0.00', valor_cargo_descuento: '0.00' },
      impuestos_detalle: { codigo_impuesto: 1, porcentaje_impuesto: m2(p), valor_base_impuesto: m2(tot), valor_impuesto: m2(vi) },
      retenciones_detalle: [{ codigo: 0, porcentaje: '0.00', valor_base: '0.00', valor_retenido: '0.00' }],
      valor_total_detalle_con_cargo_descuento: m2(tot), valor_total_detalle: m2(tot) };
    if (it.detalle) linea.informacion_adicional = [{ variable: 'DETALLE', valor: txt(it.detalle, 300) }];
    if (salud) linea.informacion_adicional = [
      { variable: 'DESCRIPCION', valor: txt(it.descripcion, 300) || 'Servicio' },
      { variable: 'IDENTIFICACION_USUARIO', valor: salud.usuario },
      { variable: 'CODIGO_PRESTADOR_SERVICIO', valor: salud.prestador },
    ].concat(it.detalle ? [{ variable: 'DETALLE', valor: txt(it.detalle, 300) }] : []);
    return linea;
  });
  base = Math.round(base * 100) / 100; imp = Math.round(imp * 100) / 100;
  const total = Math.round((base + imp) * 100) / 100;
  const doc = String(cli.identificacion || '222222222222').replace(/\D/g, '') || '222222222222';
  const cf = doc === '222222222222';
  const tid = cf ? 13 : Number(cli.tipo_identificacion) || 13;
  const nit = tid === 31;
  const nombre = cf ? 'consumidor final' : (txt(cli.nombre, 120) || 'consumidor final');
  const partes = nombre.split(' ');
  let dir = txt(cli.direccion, 120) || 'Anserma, Caldas'; if (dir.length < 10) dir = (dir + ', Anserma, Caldas').slice(0, 120);
  const fac: any = {
    encabezado: { id_factura: String(numero), fecha, hora, nota: [], moneda: 'COP', tipo_factura: 10, metodo_de_pago: pago.metodo, tipo_de_pago: pago.medio || 10,
      identificador_de_pago: '', numero_resolucion_facturacion: A.resolucion, fecha_vencimiento: pago.metodo === 2 ? pago.vence : '', numero_orden: '', prefijo: A.prefijo },
    informacion_adquiriente: { tipo_contribuyente: nit ? 1 : 2, tipo_regimen: 2, tipo_identificacion: tid, identificacion: doc,
      correo_electronico: txt(cli.correo, 100) || 'gerencia.amisalud@gmail.com', numero_movil: String(cli.celular || '').replace(/\D/g, '').slice(-10),
      nombre: nit ? { razon_social: nombre, primer_nombre: '', segundo_nombre: '', apellido: '' } : { razon_social: '', primer_nombre: partes[0] || 'CONSUMIDOR', segundo_nombre: '', apellido: partes.slice(1).join(' ') || 'FINAL' },
      pais: 'CO', departamento: '17', ciudad: '17042', zona: '', direccion: dir, RUT: { resp_calidades_atributos: ['R-99-PN'], usuario_aduanero: [''] } },
    detalle_factura: det,
    impuestos: Object.entries(ivas).map(([p, x]) => ({ codigo_impuesto: 1, porcentaje_impuesto: p, valor_base_calculo_impuesto: m2(x.b), valor_total_impuesto: m2(x.v) })),
    retenciones: [{ codigo: 0, porcentaje: '0.00', valor_base: '0.00', valor_retenido: '0.00' }],
    recargos: [{ nombre_recargo: '', porcentaje_recargo: '0.00', valor_base_calculo_recargo: '0.00', valor_total_recargo: '0.00' }],
    descuentos: [{ codigo_descuento: 99, porcentaje_descuento: '0.00', valor_base_calculo_descuento: '0.00', valor_total_descuento: '0.00' }],
    valor_factura: { valor_base: m2(base), valor_base_calculo_impuestos: m2(base), valor_base_mas_impuestos: m2(total), valor_anticipo: '0.00', valor_descuento_total: '0.00',
      valor_total_recargos: '0.00', valor_total_impuesto_1: m2(imp), valor_total_impuesto_2: '0.00', valor_total_impuesto_3: '0.00', valor_total_impuesto_4: '0.00',
      valor_total_reteiva: '0.00', valor_total_retefuente: '0.00', valor_total_reteica: '0.00', total_factura: m2(total), valor_total_a_pagar: m2(total) },
  };
  if (salud) {
    // Res. 948/2026 art. 11 (num. 1-6) y art. 12; Documento Técnico 2 v001 (1 jul 2026). Particular / tarjeta de descuentos TTP: cobertura 15, evento 04, sin contrato ni póliza, sin pagos moderadores.
    fac.sector = { tipo: 'SALUD', tipo_operacion: 'SS-SinAporte', coleccion: [{ nombre: 'usuario', informacion_adicional: [
      { variable: 'CODIGO_PRESTADOR', valor: salud.prestador },
      { variable: 'COBERTURA_PLAN_BENEFICIOS', valor: '15' },
      { variable: 'MODALIDAD_PAGO', valor: '04' },
      // v347: SOPORTE_FACTURACION es obligatoria en Afacturar (Res. 948/2026). Particular sin contrato: SIN_CONTRATO + FACTURA_SIN_CONTRATO 05
      // (tabla facturaSinContrato de SISPRO; mismo valor del ejemplo 35 de Afacturar para cobertura 15 particular).
      { variable: 'SOPORTE_FACTURACION', valor: 'SIN_CONTRATO' },
      { variable: 'NUMERO_CONTRATO', valor: '' },
      { variable: 'FACTURA_SIN_CONTRATO', valor: '05' },
      { variable: 'NUMERO_POLIZA', valor: '' },
      { variable: 'COPAGO', valor: '0.00' },
      { variable: 'CUOTA_MODERADORA', valor: '0.00' },
      { variable: 'CUOTA_RECUPERACION', valor: '0.00' },
      { variable: 'PAGOS_COMPARTIDOS', valor: '0.00' },
      { variable: 'ANTICIPO', valor: '0.00' },
    ] }] };
    fac.periodo_facturacion = { fecha_inicio: salud.desde || fecha, fecha_fin: salud.hasta || fecha };
  }
  const data = { facturas: [fac], generalidades: { tipo_ambiente_dian: A.tipo, version: 2, identificador_transmision: idt, integrador: { nombre: 'AMI SALUD 360', tipo: 'WEB' } } };
  return { data, total, doc, nombre };
}
// De la venta del 360 (fe_previa) a cliente, renglones y forma de pago
function deVenta(v: any) {
  const d = v.datos || {}, docu = String(v.documento || '').replace(/\D/g, '');
  const td = String(d.tipo_doc || 'CC').toUpperCase().replace(/[^A-Z]/g, '');
  const cli = docu.length >= 5 && TIPO_DOC[td]
    ? { tipo_identificacion: TIPO_DOC[td], identificacion: docu, nombre: v.paciente, correo: d.correo, celular: d.celular, direccion: [d.direccion, d.municipio].filter(Boolean).join(', ') }
    : { identificacion: '222222222222' };
  const items = (v.items || []).filter((i: any) => Number(i.precio) > 0 && Number(i.cantidad) > 0)
    .map((i: any) => ({ descripcion: (i.codigo ? i.codigo + ' · ' : '') + i.nombre, cantidad: Number(i.cantidad), valor_unitario: Number(i.precio), iva: Number(i.iva) || 0, _codigo: i.codigo || null, _nombre: i.nombre, _lotes: Array.isArray(i.lotes) ? i.lotes : (i.lote ? [{ lote: i.lote, vence: i.vence }] : []) }));
  const suma = items.reduce((a: number, i: any) => a + i.cantidad * i.valor_unitario, 0);
  if (!items.length) throw new Mal('La venta no tiene renglones con valor.');
  if (Math.abs(suma - Number(v.total)) > 1) throw new Mal('Los renglones (' + suma + ') no cuadran con el total de la venta (' + v.total + '). Revísela con gerencia.');
  const ef = Number(v.efectivo) || 0, tr = Number(v.transferencia) || 0, cr = Number(v.credito) || 0;
  const datafono = /^Datáfono/i.test(String(v.transf_ref || ''));
  const medio = cr > 0 ? 1 : tr > ef ? (datafono ? 48 : 47) : 10;
  return { cli, items, pago: { medio, metodo: cr > 0 ? 2 : 1, vence: cr > 0 ? String(v.vence || '').slice(0, 10) : '' } };
}
// v376: descripción larga (normativa) para TAT y dispensación. Si falla la consulta, deja el nombre como estaba (no frena la factura).
async function descLarga(items: any[], srv: { auth: string; key: string }) {
  for (const it of items) {
    if (!it._codigo) continue;
    let d = '';
    try { d = String((await rpc('fe_desc_larga', { p_codigo: String(it._codigo), p_nombre: String(it._nombre || ''), p_lotes: it._lotes || [] }, srv.auth, srv.key)) || ''); } catch { d = ''; }
    d = d.replace(/\s+/g, ' ').trim();
    if (!d) continue;
    const full = String(it._codigo) + ' · ' + d;
    if (full.length <= 300) { it.descripcion = full; continue; }
    // No cabe: se quita el titular entre paréntesis; si aún no cabe, el resto va en DETALLE
    const corto = full.replace(/ \([^)]*\)(?= ·)/, '');
    if (corto.length <= 300) { it.descripcion = corto; continue; }
    const cut = corto.lastIndexOf(' · ', 297);
    it.descripcion = corto.slice(0, cut > 100 ? cut : 297);
    it.detalle = corto.slice(cut > 100 ? cut + 3 : 297);
  }
  return items;
}
// v362: del pedido del portal Tatamá (tat_pedidos + tat_droguerias) a cliente, renglones y forma de pago
function deTatama(p: any, d: any) {
  const nit = String(d.nit || '').split('-')[0].replace(/\D/g, '');
  if (nit.length < 6) throw new Mal('La droguería no tiene un NIT válido.');
  const cli = { tipo_identificacion: 31, identificacion: nit, nombre: d.razon_social || d.nombre_drogueria, correo: d.correo, celular: d.celular,
    direccion: [d.direccion, d.municipio, d.departamento].filter(Boolean).join(', ') };
  const items = (p.items || []).filter((i: any) => Number(i.precio) > 0 && Number(i.cant) > 0)
    .map((i: any) => ({ descripcion: (i.codigo ? i.codigo + ' · ' : '') + i.nombre, cantidad: Number(i.cant), valor_unitario: Number(i.precio), iva: 0, _codigo: i.codigo || null, _nombre: i.nombre, _lotes: Array.isArray(i.lotes) ? i.lotes : (i.lote ? [{ lote: i.lote, vence: i.vence }] : []) }));
  const suma = items.reduce((a: number, i: any) => a + i.cantidad * i.valor_unitario, 0);
  if (!items.length) throw new Mal('El pedido no tiene renglones con valor.');
  if (Math.abs(suma - Number(p.total)) > 1) throw new Mal('Los renglones (' + suma + ') no cuadran con el total del pedido (' + p.total + ').');
  const plazo = Math.max(0, Number(p.plazo) || 0);
  const vence = plazo ? new Date(Date.now() - 5 * 3600e3 + plazo * 864e5).toISOString().slice(0, 10) : '';
  return { cli, items, pago: { medio: plazo ? 1 : 10, metodo: plazo ? 2 : 1, vence } };
}
// Acción 'rips': valida en el MUV (por Afacturar) el RIPS de una FEV ya aceptada y guarda el CUV
async function validarRips(b: any, tk: string, yo: any, cfg: Record<string, any>) {
  if (!SR) throw new Mal('Falta la llave de servicio en la función.');
  const sel = 'fe_documentos?select=id,ambiente,prefijo,numero,cufe,creado,fac_id,estado';
  // Por fe_id (después de facturar) o por fac_id (reenvío desde el módulo RIPS: última FEV de producción aceptada de esa venta)
  const L = b.fe_id ? await tabla(sel + '&id=eq.' + Number(b.fe_id)) : await tabla(sel + '&fac_id=eq.' + Number(b.fac_id) + '&ambiente=eq.produccion&estado=eq.ACEPTADA&order=id.desc&limit=1');
  const d = (L || [])[0]; if (!d) throw new Mal('No encontré la factura electrónica ' + (b.fe_id || ('de la venta ' + b.fac_id)) + '.');
  if (d.estado !== 'ACEPTADA' || !d.cufe) throw new Mal('La factura electrónica todavía no está aceptada por la DIAN.');
  if (!cfg.muv_afacturar?.[d.ambiente]) throw new Mal('La validación automática del RIPS está apagada para ' + d.ambiente + ' (rips_config · muv_afacturar).');
  if (!b.rips || typeof b.rips !== 'object') throw new Mal('Falta el RIPS (JSON).');
  const A = d.ambiente === 'produccion' ? AMB.produccion[d.prefijo] : PRUEBAS;
  if (!A) throw new Mal('Prefijo sin ambiente.');
  const numero = d.prefijo + d.numero;
  const rips = { ...b.rips, numDocumentoIdObligado: NIT, numFactura: numero };
  const fecha = new Date(new Date(d.creado).getTime() - 5 * 3600e3).toISOString().slice(0, 10);
  const data = { informacion_documento: { cufe_cude: d.cufe, fecha_documento: fecha, numero_documento: numero },
    generalidades: { tipo_ambiente_dian: A.tipo, identificador_transmision: 'RIPS360-' + numero + '-' + Date.now().toString(36), integrador: { nombre: 'AMI SALUD 360', tipo: 'WEB' } } };
  const fd = new FormData(); fd.append('documento_obligado', NIT); fd.append('data', JSON.stringify(data)); fd.append('json_rips', JSON.stringify(rips));
  let j: any = null, http = 0;
  try {
    const h = await fetch(A.rips, { method: 'POST', headers: { Accept: 'application/json', Authorization: 'Bearer ' + tk }, body: fd, signal: AbortSignal.timeout(90000) });
    http = h.status; const t = await h.text(); try { j = JSON.parse(t); } catch { j = { texto: t.slice(0, 2000) }; }
  } catch (e) { j = { error_red: String(e) }; }
  const cuv = j?.resultado?.cuv || j?.resultado?.CodigoUnicoValidacion || null;
  const ok = Number(j?.codigo_error) === 0 && !!cuv;
  const estado = ok ? 'VALIDADO' : (http === 403 ? 'SIN_SUSCRIPCION' : 'RECHAZADO');
  const errores = plano(j?.resultado).slice(0, 20).map((x: any) => txt((x.propiedad ? x.propiedad + ': ' : '') + (x.descripcion || x.Descripcion || JSON.stringify(x)), 300));
  const en = new Date().toISOString();
  await tabla('fe_documentos?id=eq.' + d.id, 'PATCH', { cuv, muv_estado: estado, muv_respuesta: { http, ...j, por: yo?.nombre || null }, muv_en: en });
  if (d.ambiente === 'produccion' && d.fac_id) {
    const fila: any = { fac_id: d.fac_id, fe_numero: numero, prefijo: d.prefijo, rips, enviado_en: en, enviado_por: yo?.nombre || null, muv_modo: 'AFACTURAR', muv_respuesta: { http, ...j }, actualizado: en };
    if (ok) Object.assign(fila, { estado: 'VALIDADO', cuv, validado_en: en }); else if (estado === 'RECHAZADO') fila.estado = 'RECHAZADO';
    await tabla('rips_facturas?on_conflict=fac_id', 'POST', fila, { Prefer: 'resolution=merge-duplicates,return=minimal' });
    await tabla('rips_eventos', 'POST', { fac_id: d.fac_id, por: yo?.nombre || 'afacturar', accion: 'MUV_AFACTURAR', detalle: { estado, cuv: !!cuv, http } }, { Prefer: 'return=minimal' });
  }
  return { ok, accion: 'rips', ambiente: d.ambiente, factura: numero, estado, cuv, http, codigo: j?.codigo_error, descripcion: j?.descripcion_error || j?.error_red, errores };
}
// v350 · Revisión automática del RIPS en el servidor (cron). Reutiliza validarRips() tal cual.
const MAX_INTENTOS = 3;
const POR_AUTO = 'Revisión automática (servidor)';
const transitorio = (x: any) => !x || !x.http || x.http >= 500 || x.http === 429 || x.codigo === undefined || x.codigo === null;
async function ripsPendientes(b: any, tk: string, cfg: Record<string, any>) {
  if (!SR) throw new Mal('Falta la llave de servicio en la función.');
  const seco = b.seco === true, ahoraIso = new Date().toISOString();
  const corte = new Date(Date.now() - 10 * 60e3).toISOString();
  if (!cfg.muv_afacturar?.produccion) return { ok: true, accion: 'rips_pendientes', seco, apagado: true, nota: 'rips_config · muv_afacturar.produccion está apagado: no se envía nada.' };
  const L: any[] = (await tabla('fe_documentos?select=id,fac_id,prefijo,numero,creado,cufe,cuv,muv_estado&ambiente=eq.produccion&estado=eq.ACEPTADA&fev_salud=is.true&cuv=is.null&cufe=not.is.null&creado=lt.' + encodeURIComponent(corte) + '&order=id.asc&limit=40')) || [];
  const ids = [...new Set(L.map(d => Number(d.fac_id)).filter(Boolean))];
  const RF: any[] = ids.length ? (await tabla('rips_facturas?select=fac_id,estado,rips,cuv,n_errores,errores,muv_respuesta,generado_en&fac_id=in.(' + ids.join(',') + ')')) || [] : [];
  const EV: any[] = ids.length ? (await tabla('rips_eventos?select=id,fac_id,accion,detalle,en&accion=like.AUTO_*&fac_id=in.(' + ids.join(',') + ')&order=id.asc')) || [] : [];
  const out: any[] = [];
  for (const d of L) {
    const numero = d.prefijo + d.numero, fac = Number(d.fac_id) || null;
    const rf = RF.find(x => Number(x.fac_id) === fac), ev = EV.filter(x => Number(x.fac_id) === fac);
    const intentos = ev.filter(x => x.accion === 'AUTO_MUV').length, ult = ev.filter(x => x.accion === 'AUTO_MUV').pop();
    const yaAviso = (acc: string, marca: string) => ev.some(x => x.accion === acc && (x.detalle?.marca || '') === marca);
    const fila: any = { fe_id: d.id, fac_id: fac, factura: numero, estado_rips: rf?.estado || 'SIN_RIPS', intentos };
    const evento = async (accion: string, detalle: any) => { if (!seco && fac) await tabla('rips_eventos', 'POST', { fac_id: fac, por: POR_AUTO, accion, detalle }, { Prefer: 'return=minimal' }); };
    if (!fac) { fila.decision = 'OMITIR'; fila.motivo = 'La FEV no está ligada a una venta del 360.'; out.push(fila); continue; }
    if (rf && (rf.cuv || rf.estado === 'VALIDADO')) { fila.decision = 'OMITIR'; fila.motivo = 'Ya está validado con CUV.'; out.push(fila); continue; }
    if (rf && /^(ENVIADO|NO_APLICA)$/.test(rf.estado)) { fila.decision = 'OMITIR'; fila.motivo = rf.estado === 'ENVIADO' ? 'Enviado manualmente: se espera el resultado del MUV.' : 'El RIPS no aplica para esta venta.'; out.push(fila); continue; }
    if (!rf || !rf.rips || rf.estado === 'PENDIENTE') {
      fila.decision = 'SIN_RIPS'; fila.motivo = 'El 360 todavía no ha generado el RIPS de esta factura (se genera en el navegador con la historia firmada). Se envía apenas quede LISTO.';
      if (!yaAviso('AUTO_SIN_RIPS', 'sin_rips')) await evento('AUTO_SIN_RIPS', { marca: 'sin_rips', factura: numero, fe_id: d.id });
      out.push(fila); continue;
    }
    if (rf.estado === 'CON_ERRORES') {
      const marca = 'gen:' + (rf.generado_en || '');
      fila.decision = 'REVISION'; fila.motivo = 'El RIPS tiene ' + (rf.n_errores || 0) + ' error(es) de datos: no se envía ni se reintenta. Revisión humana en el módulo RIPS.';
      fila.errores = (rf.errores || []).filter((e: any) => e.n === 'error').slice(0, 8).map((e: any) => e.m);
      if (!yaAviso('AUTO_REVISION', marca)) await evento('AUTO_REVISION', { marca, factura: numero, motivo: 'CON_ERRORES', n_errores: rf.n_errores || 0, errores: fila.errores });
      out.push(fila); continue;
    }
    if (rf.estado === 'RECHAZADO' && !(ult ? ult.detalle?.transitorio : transitorio({ http: rf.muv_respuesta?.http, codigo: rf.muv_respuesta?.codigo_error }))) {
      const marca = 'rech:' + (rf.muv_respuesta?.transaccion || rf.generado_en || '');
      fila.decision = 'REVISION'; fila.motivo = 'El MUV rechazó el RIPS por datos: no se reintenta. Corrija en el módulo RIPS y vuelva a «Revisar».';
      if (!yaAviso('AUTO_REVISION', marca)) await evento('AUTO_REVISION', { marca, factura: numero, motivo: 'RECHAZADO_MUV', descripcion: rf.muv_respuesta?.descripcion_error || null });
      out.push(fila); continue;
    }
    if (intentos >= MAX_INTENTOS) {
      fila.decision = 'REVISION'; fila.motivo = 'Ya se hicieron ' + intentos + ' intentos automáticos sin CUV. Queda para revisión humana.';
      if (!yaAviso('AUTO_REVISION', 'max_intentos')) await evento('AUTO_REVISION', { marca: 'max_intentos', factura: numero, motivo: 'MAX_INTENTOS', intentos });
      out.push(fila); continue;
    }
    fila.decision = 'ENVIAR'; fila.intento = intentos + 1;
    if (seco) { out.push(fila); continue; }
    let res: any;
    try { res = await validarRips({ fe_id: d.id, rips: rf.rips }, tk, { nombre: POR_AUTO }, cfg); } catch (e) { res = { ok: false, estado: 'ERROR', descripcion: e instanceof Mal ? e.message : String(e), http: 0 }; }
    const tr = !res.ok && (res.estado === 'SIN_SUSCRIPCION' || transitorio(res));
    await evento('AUTO_MUV', { intento: intentos + 1, factura: numero, estado: res.estado, ok: !!res.ok, cuv: !!res.cuv, http: res.http || 0, codigo: res.codigo ?? null, transitorio: tr, descripcion: res.descripcion || null, errores: (res.errores || []).slice(0, 8) });
    if (!res.ok && !tr) await evento('AUTO_REVISION', { marca: 'muv:' + ahoraIso, factura: numero, motivo: 'RECHAZADO_MUV', descripcion: res.descripcion || null, errores: (res.errores || []).slice(0, 8) });
    Object.assign(fila, { resultado: res.estado, cuv: res.cuv || null, http: res.http, transitorio: tr, descripcion: res.descripcion || null, errores: res.errores || [] });
    out.push(fila);
  }
  const cuenta = (k: string) => out.filter(x => x.decision === k).length;
  return { ok: true, accion: 'rips_pendientes', seco, en: ahoraIso, revisadas: out.length, enviar: cuenta('ENVIAR'), revision: cuenta('REVISION'), sin_rips: cuenta('SIN_RIPS'), omitidas: cuenta('OMITIR'),
    validadas: out.filter(x => x.resultado === 'VALIDADO').length, facturas: out };
}
async function cronOk(t: string) {
  if (!SR || !t) return false;
  const h = await fetch(URL_ + '/rest/v1/rpc/cron_token_ok', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Profile': 'ami360', apikey: SR, Authorization: 'Bearer ' + SR }, body: JSON.stringify({ p: t }) }).catch(() => null);
  if (!h || !h.ok) return false; return (await h.json().catch(() => false)) === true;
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const auth = req.headers.get('Authorization') || '', key = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '', b = await req.json().catch(() => ({}));
    const tk = (Deno.env.get('AFACTURAR_TOKEN') || '').trim();
    if (!tk) return r({ ok: false, sin_llave: true, error: 'Falta guardar el token de Afacturar (secreto AFACTURAR_TOKEN).' });
    // v350: modo servidor (cron). Solo con el token del cron; no pasa por fe_yo ni toca la emisión de facturas.
    if (b.accion === 'rips_pendientes') {
      if (!(await cronOk(req.headers.get('x-cron-token') || ''))) return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
      return r(await ripsPendientes(b, tk, await interruptores()));
    }
    const ambiente: string = 'pruebas'; // COPIA DE PRUEBAS (SETT): nunca emite en producción
    // Solo en esta copia de pruebas (SETT): una ficha temporal guardada por gerencia en rips_config 'prueba_tat_token' cuenta como gerencia
    let fichaOk = false;
    if (b.prueba_token) { const L = await tabla('rips_config?select=valor&clave=eq.prueba_tat_token'); const v = L && L[0] && L[0].valor; fichaOk = !!v && typeof v === 'object' && v.t === String(b.prueba_token) && Date.parse(v.vence) > Date.now(); }
    const yo = fichaOk ? { puede: true, gerencia: true, nombre: 'Prueba TAT (SETT)' } : await rpc('fe_yo', {}, auth, key);
    if (!yo?.puede) throw new Mal('Su usuario no tiene permiso para facturar.');
    const cfg = await interruptores();
    if (b.accion === 'rips') return r(await validarRips(b, tk, yo, cfg));
    const srv = SR ? { auth: 'Bearer ' + SR, key: SR } : { auth, key };
    let cli: any, items: any[], pago = { medio: Number(b.medio_pago) || 10, metodo: 1, vence: '' }, pre: string, facId: number | null = null, fechaAt = '';
    let tatId: number | null = null, dispensa = false;
    if (b.tat_pedido) {
      // v362: pedido del portal Tatamá → prefijo TAT. Solo gerencia y con la llave de servicio.
      if (!yo.gerencia) throw new Mal('Solo gerencia factura los pedidos de Tatamá.');
      if (!SR) throw new Mal('Falta la llave de servicio para leer el pedido.');
      tatId = Number(b.tat_pedido) || 0;
      const p = ((await tabla('tat_pedidos?select=*&id=eq.' + tatId)) || [])[0];
      if (!p) throw new Mal('No encontré el pedido de Tatamá.');
      if (p.estado !== 'APARTADO') throw new Mal('El pedido ya está ' + p.estado + '.');
      if (ambiente === 'produccion') {
        if (p.factura_electronica) throw new Mal('Este pedido ya tiene factura ' + p.factura_electronica + '.');
        const prev = (await tabla('fe_documentos?select=prefijo,numero,estado&ambiente=eq.produccion&tat_pedido_id=eq.' + tatId + '&estado=in.(ACEPTADA,ENVIANDO,ERROR)')) || [];
        if (prev.length) throw new Mal('Este pedido ya se envió a la DIAN (' + prev[0].prefijo + prev[0].numero + ', ' + prev[0].estado + '). Revíselo en Afacturar antes de repetir.');
      }
      const d = ((await tabla('tat_droguerias?select=*&id=eq.' + Number(p.drogueria_id))) || [])[0];
      if (!d) throw new Mal('No encontré la droguería del pedido.');
      ({ cli, items, pago } = deTatama(p, d)); pre = 'TAT';
    } else if (b.fac_id) {
      const v = await rpc('fe_previa', { p_fac_id: Number(b.fac_id) }, auth, key);
      if (!v.aplica) throw new Mal(v.motivo || 'Esta venta no lleva factura electrónica.');
      if (ambiente === 'produccion' && v.fe_cufe) throw new Mal('Esta venta ya tiene factura electrónica ' + v.fe_numero + '.');
      if (ambiente === 'produccion' && v.enviando) throw new Mal('Esta venta ya se envió y quedó sin respuesta clara. Avise a gerencia para revisarla en Afacturar antes de repetir.');
      ({ cli, items, pago } = deVenta(v)); pre = v.prefijo; facId = v.id; fechaAt = String(v.fecha || v.creado || '').slice(0, 10);
      dispensa = pre === 'FAR' && (String(v.tipo || '').toUpperCase().startsWith('DISPENS') || String(v.datos?.bodega || '') === '011' || b.dispensacion === true);
    } else {
      // Envío suelto (sin venta): solo gerencia y solo en pruebas
      if (!yo.gerencia || ambiente !== 'pruebas') throw new Mal('Para facturar escoja una venta del 360.');
      items = Array.isArray(b.items) && b.items.length ? b.items : [{ descripcion: 'Consulta de medicina general (prueba 360)', cantidad: 1, valor_unitario: 50000, iva: 0 }];
      cli = b.cliente || {}; pre = b.prefijo === 'FAR' ? 'FAR' : b.prefijo === 'TAT' ? 'TAT' : 'AMI';
      items = items.map((i: any) => ({ ...i, _codigo: i._codigo || i.codigo || null, _nombre: i._nombre || i.nombre || i.descripcion, _lotes: i.lotes || [] })); dispensa = pre === 'FAR' && b.dispensacion === true;
    }
    const A = AMB[ambiente][pre]; if (!A) throw new Mal('Prefijo no habilitado.');
    // v376: TAT (institucional) y dispensación llevan la descripción completa; AMI y FAR comercial siguen con el nombre
    if (pre === 'TAT' || dispensa) items = await descLarga(items, srv);
    // FEV del sector salud: solo prefijo AMI y solo si gerencia encendió el interruptor para este ambiente
    let salud: Salud | null = null;
    if (pre === 'AMI' && cfg.fev_salud?.[ambiente] === true) {
      const usuario = String(cli.identificacion || '').replace(/\D/g, '');
      const hoy = ahora().fecha, f0 = /^\d{4}-\d{2}-\d{2}$/.test(fechaAt) && fechaAt <= hoy ? fechaAt : hoy;
      salud = { prestador: String(cfg.cod_prestador || '170420263901').replace(/\D/g, '').slice(0, 10), usuario: usuario && usuario !== '222222222222' ? usuario : '222222222222', desde: f0, hasta: hoy };
    }
    const p0 = armar(0, A, cli, items, pago, '', salud);
    const res = await rpc('fe_reservar', { p_ambiente: ambiente, p_prefijo: A.prefijo, p_inicio: A.inicio, p_cliente_doc: p0.doc, p_cliente_nombre: p0.nombre, p_total: p0.total, p_solicitud: null, p_fac_id: facId, p_por: yo.nombre || null }, srv.auth, srv.key);
    const { data } = armar(Number(res.numero), A, cli, items, pago, 'AMI360-' + A.prefijo + res.numero + '-' + res.id, salud);
    const fd = new FormData(); fd.append('documento_obligado', NIT); fd.append('data', JSON.stringify(data));
    let j: any = null, estado = 'ERROR', cufe: string | null = null, http = 0;
    try {
      const h = await fetch(A.url, { method: 'POST', headers: { Accept: 'application/json', Authorization: 'Bearer ' + tk }, body: fd, signal: AbortSignal.timeout(60000) });
      http = h.status; const t = await h.text(); try { j = JSON.parse(t); } catch { j = { texto: t.slice(0, 2000) }; }
      cufe = j?.resultado?.cufe || j?.resultado?.[0]?.cufe || plano(j?.resultado).find((x: any) => x.cufe)?.cufe || null;
      estado = Number(j?.codigo_error) === 0 && cufe ? 'ACEPTADA' : (http && j && j.codigo_error !== undefined ? 'RECHAZADA' : 'ERROR');
    } catch (e) { j = { error_red: String(e) }; }
    const pdf = j?.resultado?.url_representacion_grafica || j?.resultado?.[0]?.url_representacion_grafica || null, xml = j?.resultado?.url_representacion_xml || j?.resultado?.[0]?.url_representacion_xml || null;
    await rpc('fe_resultado', { p_id: res.id, p_estado: estado, p_cufe: cufe, p_respuesta: { http, ...j }, p_solicitud: data, p_pdf: pdf, p_xml: xml }, srv.auth, srv.key);
    if (salud) await tabla('fe_documentos?id=eq.' + res.id, 'PATCH', { fev_salud: true }, { Prefer: 'return=minimal' });
    // v362: enlaza la factura con el pedido de Tatamá y, si la DIAN la aceptó en producción, marca el pedido como facturado
    let tat: any = null;
    if (tatId) {
      await tabla('fe_documentos?id=eq.' + res.id, 'PATCH', { tat_pedido_id: tatId }, { Prefer: 'return=minimal' });
      if (ambiente === 'produccion' && estado === 'ACEPTADA') {
        try { tat = await rpc('tat_pedido_facturar', { p_id: tatId, p_factura: A.prefijo + res.numero }, auth, key); }
        catch (e) {
          await tabla('tat_pedidos?id=eq.' + tatId, 'PATCH', { factura_electronica: A.prefijo + res.numero }, { Prefer: 'return=minimal' });
          tat = { ok: false, error: 'La factura salió, pero el pedido no se pudo marcar: ' + (e instanceof Error ? e.message : String(e)) };
        }
      }
    }
    const dian = j?.ErrorMessage_DIAN || j?.resultado?.ErrorMessage_DIAN;
    const errores = plano(j?.resultado).filter((x: any) => x.descripcion || x.Descripcion).slice(0, 8).map((x: any) => txt((x.propiedad ? String(x.propiedad).replace(/^facturas->/, '') + ': ' : '') + (x.descripcion || x.Descripcion), 200));
    return r({ ok: estado === 'ACEPTADA', id: res.id, ambiente, prefijo: pre, factura: A.prefijo + res.numero, estado, cufe, http, codigo: j?.codigo_error, descripcion: j?.descripcion_error || j?.error_red, dian, errores, pdf, xml,
      fev_salud: !!salud, muv_auto: !!salud && cfg.muv_afacturar?.[ambiente] === true, tat_pedido: tatId, tat });
  } catch (e) { return r({ ok: false, error: e instanceof Mal ? e.message : String(e) }); }
});
