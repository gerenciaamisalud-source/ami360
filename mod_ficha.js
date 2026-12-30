/* AMI SALUD 360 · FICHA DEL PRODUCTO SEGÚN CUM INVIMA (v425 · 30 dic 2026 · orden 127 de Edwin)
   Para cada producto: principios activos con su concentración (%, mg, mg/ml…), forma farmacéutica, envase y contenido real,
   unidad de medida (lo que se vende: tubo, tableta, frasco…) y nombre estándar:
   Comercial + principio y concentración (separados por coma) + forma + envase x contenido - laboratorio.
   Fuente: datos.gov.co (CUM INVIMA: i7cb-raxc vigentes, vgr4-gemg en trámite, spzp-dfuc vencidos, vwwf-4ftk otros).
   Guarda en ami360.prod_ficha (rpc prod_ficha_cargar). Lo que gerencia corrija a mano (fuente 'gerencia') no se pisa. */
(function () {
  const SETS = ['i7cb-raxc', 'vgr4-gemg', 'spzp-dfuc', 'vwwf-4ftk'];
  const SEL = 'expediente,consecutivocum,producto,titular,descripcioncomercial,cantidadcum,unidad,formafarmaceutica,principioactivo,cantidad,unidadmedida,unidadreferencia';
  const MIN = new Set(['de', 'del', 'y', 'con', 'en', 'la', 'el', 'x']);
  const AC = { ACIDO: 'Ácido', OXIDO: 'Óxido', SODICO: 'Sódico', POTASICO: 'Potásico', CALCICO: 'Cálcico', CLORHIDRATO: 'Clorhidrato', TOPICA: 'Tópica', OFTALMICA: 'Oftálmica', OTICA: 'Ótica', CAPSULA: 'Cápsula', CAPSULAS: 'Cápsulas', SOLUCION: 'Solución', SUSPENSION: 'Suspensión', EMULSION: 'Emulsión', UNGUENTO: 'Ungüento', INYECTABLE: 'Inyectable', FUSIDICO: 'Fusídico', ACIDOFUSIDICO: 'Ácido Fusídico', OVULO: 'Óvulo', OVULOS: 'Óvulos', LIQUIDA: 'Líquida', DERMICO: 'Dérmico', DERMICA: 'Dérmica', TRANSDERMICO: 'Transdérmico', MAGNESICO: 'Magnésico', FERRICO: 'Férrico', FOLICO: 'Fólico', ASCORBICO: 'Ascórbico', VALPROICO: 'Valproico', ACETILSALICILICO: 'Acetilsalicílico', ZOLEDRONICO: 'Zoledrónico', ALENDRONICO: 'Alendrónico' };
  const tc = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().split(' ').map((w, i) => { const u = w.toUpperCase(); if (AC[u]) return AC[u]; if (i && MIN.has(w)) return w; if (/^[a-z]{1,3}\d|^\d/.test(w)) return w; return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
  const num = s => { const n = parseFloat(String(s || '').replace(',', '.')); return isFinite(n) ? n : null; };
  const fmt = n => (Math.round(n * 1000) / 1000).toString().replace('.', ',');
  const UN = { g: 'g', mg: 'mg', mcg: 'mcg', µg: 'mcg', ug: 'mcg', ml: 'ml', ui: 'UI', u: 'UI', '%': '%' };

  /* concentración legible a partir de cantidad / unidadmedida / unidadreferencia */
  function conc(r) {
    const c = num(r.cantidad), u = UN[String(r.unidadmedida || '').toLowerCase()] || String(r.unidadmedida || '').toLowerCase(), ref = String(r.unidadreferencia || '').toUpperCase().trim();
    if (c == null) return '';
    const m = ref.match(/^(\d+(?:[.,]\d+)?)\s*(G|ML|MG|L)\b/);
    if (m) {
      const q = num(m[1]), ru = m[2];
      if ((ru === 'G' || ru === 'ML') && q === 100) { if (u === 'g') return fmt(c) + '%'; if (u === 'mg') return fmt(c / 1000) + '%'; }
      if (ru === 'ML' && q > 0) return fmt(c / q) + ' ' + u + '/ml';
      if (ru === 'G' && q > 0 && u !== 'g') return fmt(c / q) + ' ' + u + '/g';
      if (ru === 'G' && q > 0 && u === 'g') return fmt(c / q * 100) + '%';
    }
    return fmt(c) + ' ' + u;
  }
  const limpiaPA = s => String(s || '').replace(/\(.*?\)/g, ' ').replace(/[®™]/g, '').replace(/\s+/g, ' ').trim();
  const FORMAS = [[/CREMA/, 'Crema'], [/UNG[UÜ]ENTO/, 'Ungüento'], [/GEL/, 'Gel'], [/LOCION/, 'Loción'], [/SOLUCION OFTALMICA|OFTALMIC/, 'Solución Oftálmica'], [/SOLUCION INYECTABLE|INYECTABLE/, 'Solución Inyectable'], [/SUSPENSION/, 'Suspensión'], [/JARABE/, 'Jarabe'], [/SOLUCION/, 'Solución'], [/COMPRIMIDO RECUBIERTO|TABLETA RECUBIERTA/, 'Tabletas Recubiertas'], [/COMPRIMIDO|TABLETA/, 'Tabletas'], [/CAPSULA/, 'Cápsulas'], [/OVULO/, 'Óvulos'], [/PARCHE/, 'Parches'], [/POLVO/, 'Polvo'], [/GRANULADO/, 'Granulado'], [/AEROSOL|INHALA/, 'Inhalador'], [/SPRAY/, 'Spray']];
  const ENVS = [['TUBO', 'Tubo'], ['FRASCO', 'Frasco'], ['AMPOLLA', 'Ampolla'], ['VIAL', 'Vial'], ['JERINGA', 'Jeringa'], ['SOBRE', 'Sobre'], ['BOLSA', 'Bolsa'], ['INHALADOR', 'Inhalador'], ['CAJA', 'Caja']];
  const SOLIDO = /Tabletas|Cápsulas|Óvulos|Parches/;

  function ficha(base, rows) {
    const nf = String(base.nombre || '').toUpperCase(), r0 = rows[0] || {};
    const pa = []; const vis = new Set();
    rows.forEach(r => { const n = limpiaPA(r.principioactivo); const k = n + '|' + r.cantidad + '|' + r.unidadmedida; if (!n || vis.has(k)) return; vis.add(k); pa.push({ nombre: tc(n), texto: conc(r), cantidad: num(r.cantidad), unidad: r.unidadmedida || null, referencia: r.unidadreferencia || null }); });
    const ff = String(r0.formafarmaceutica || '').toUpperCase();
    let forma = ''; for (const [re, f] of FORMAS) if (re.test(ff)) { forma = f; break; }
    if (/TOPICA/.test(ff) && /Crema|Gel|Loción|Ungüento/.test(forma)) forma += ' Tópica';
    if (!forma && ff) forma = tc(ff);
    const dc = String(r0.descripcioncomercial || '').toUpperCase(); let envase = '';
    for (const [k, v] of ENVS) if (dc.includes(k)) { envase = v; break; }
    if (SOLIDO.test(forma)) envase = 'Caja';
    if (!envase) envase = /Crema|Gel|Ungüento/.test(forma) ? 'Tubo' : /Solución|Suspensión|Jarabe/.test(forma) ? 'Frasco' : 'Caja';
    const cant = num(r0.cantidadcum), uu = String(r0.unidad || '').toLowerCase();
    const contU = SOLIDO.test(forma) ? forma.toLowerCase().replace(' recubiertas', '') : (UN[uu] || uu || '');
    /* unidad de medida = lo que se vende / dispensa */
    const um = SOLIDO.test(forma) ? forma.replace('s Recubiertas', '').replace(/s$/, '').replace('Tableta', 'Tableta') : envase;
    /* nombre comercial: marca del CUM (antes del ®) si no es el mismo principio */
    let com = String(r0.producto || '').split(/[®™]/)[0].replace(/\d.*$/, '').trim();
    const paTxt = pa.map(p => p.nombre.toUpperCase().replace(/[^A-Z]/g, '')).join('');
    if (!com || paTxt.includes(com.toUpperCase().replace(/[^A-Z]/g, '')) || com.toUpperCase().replace(/[^A-Z]/g, '').includes((pa[0] && pa[0].nombre.toUpperCase().replace(/[^A-Z]/g, '')) || '##')) com = '';
    com = com.split(' ').slice(0, 2).join(' '); /* «PROCICAR CREMA» → «Procicar» se limpia abajo */
    com = com.replace(/\b(CREMA|TABLETAS?|CAPSULAS?|SOLUCION|JARABE|GEL|SUSPENSION|GOTAS|COMPRIMIDOS?|UNGUENTO)\b/gi, '').trim();
    const lab = tc(base.lab || r0.titular || '').replace(/\bS\.?a\.?s\.?\b/i, '').replace(/\bS\.?a\.?\b/i, '').trim();
    const paStr = pa.map(p => p.nombre + (p.texto ? ' ' + p.texto : '')).join(', ');
    const contTxt = cant ? (SOLIDO.test(forma) ? envase + ' x ' + fmt(cant) + ' ' + (cant === 1 ? um : forma.replace(' Recubiertas', '')) : envase + ' x ' + fmt(cant) + ' ' + contU) : envase;
    const formaTxt = SOLIDO.test(forma) ? (/Recubiertas/.test(forma) ? 'Recubiertas' : '') : forma;
    const partes = [com ? tc(com) : '', paStr, formaTxt, contTxt].filter(Boolean);
    const out = []; partes.join(' ').split(' ').forEach(w => { if (!out.length || out[out.length - 1].toLowerCase() !== w.toLowerCase()) out.push(w); });
    const nombre = (out.join(' ') + (lab ? ' - ' + lab : '')).replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
    const revisar = !pa.length || !forma || !cant;
    return { codigo: base.codigo, cum: base.cum, nombre_comercial: com ? tc(com) : null, principios: pa, forma, envase, contenido: cant, contenido_unidad: contU, unidad_medida: um, laboratorio: lab, nombre_std: nombre, fuente: 'CUM INVIMA', revisar, nota: revisar ? 'Faltan datos en el CUM: revisar con la caja' : null };
  }

  async function traer(exps) {
    const todos = [];
    for (const ds of SETS) {
      const faltan = exps.filter(e => !todos.some(r => r.expediente === e));
      for (let i = 0; i < faltan.length; i += 60) {
        const lote = faltan.slice(i, i + 60);
        const q = 'https://www.datos.gov.co/resource/' + ds + '.json?$limit=50000&$select=' + SEL + '&$where=' + encodeURIComponent('expediente in(' + lote.map(e => "'" + e + "'").join(',') + ')');
        try { const j = await (await fetch(q)).json(); if (Array.isArray(j)) todos.push(...j); } catch (_) {}
      }
    }
    return todos;
  }

  /* construir: devuelve las fichas; guardar=true las sube a ami360.prod_ficha */
  window.fichaConstruir = async function (codigos, guardar) {
    const db = (typeof sb !== 'undefined' ? sb : window.sb).schema('ami360');
    const base = ((await db.rpc('prod_ficha_base')).data || []).filter(x => !codigos || codigos.includes(x.codigo));
    const exps = [...new Set(base.map(x => String(x.cum || '').split('-')[0]).filter(Boolean))];
    const rows = await traer(exps);
    const F = base.map(b => { const [e, k] = String(b.cum || '').split('-'); const rr = rows.filter(r => r.expediente === e && String(+r.consecutivocum) === String(+k)); return rr.length ? ficha(b, rr) : { codigo: b.codigo, cum: b.cum, principios: [], nombre_std: null, fuente: 'sin CUM', revisar: true, nota: b.cum ? 'El CUM ' + b.cum + ' no aparece en INVIMA' : 'Producto sin CUM en el 360' }; });
    if (guardar) for (let i = 0; i < F.length; i += 200) await db.rpc('prod_ficha_cargar', { p: F.slice(i, i + 200) });
    return F;
  };
  window.fichaFn = ficha;
})();
