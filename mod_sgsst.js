/* AMI SALUD 360 Nube · SG-SST AMI SALUD (v317 · 23 dic 2026; v321 · 24 dic 2026: grupo de estándares configurable, 7 estándares y Vigía de SST; v324: vista sencilla de los 7 estándares tipo Calidad)
   Sistema de Gestión de Seguridad y Salud en el Trabajo PROPIO de la IPS (no confundir con mod_sst.js = medicina laboral de empresas clientes).
   Norma: Decreto 1072/2015 (Libro 2, Parte 2, Título 4, Caps. 6 y 7), Res. 0312/2019 (21 estándares: 11 a 50 trabajadores, riesgo I-III),
   Res. 1401/2007, Res. 1843/2025 (evaluaciones médicas, derogó la 2346/2007), Res. 2764/2022, Res. 3461/2025 (convivencia, derogó 652/1356 de 2012),
   Decreto 728/2025 (salud mental), Decreto 1040/2026 (acoso), GTC 45, Circular 0047/2025 (50 h y 20 h). Detalle y fuentes: investigación del 23 dic 2026.
   Secciones: tablero, autoevaluación + plan de mejoramiento + historial, plan anual, matriz de peligros, matriz legal, accidentes/incidentes/ausentismo,
   indicadores, personas, comités, emergencias y documentos.
   Tablas: ami360.sgsst_* (RLS: lectura personal autorizado; escritura gerencia, calidad y SST; personas/eventos/ausentismo solo gerencia, calidad y SST).
   Archivos: bucket privado «calidad», carpeta SGSST/. Aquí NO hay datos personales: todo sale de la base. */
(function () {
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const yo = () => { try { return YO; } catch (e) { return window.YO; } };
  const ROLES = ['GERENCIA', 'CALIDAD', 'SST'];
  const puede = () => { const u = yo(); return !!u && (ROLES.indexOf(u.rol) >= 0 || (u.roles_extra || []).some(r => ROLES.indexOf(r) >= 0)); }; /* v323: también con rol adicional SST */
  const quien = () => { const u = yo() || {}; return (u.nombre || u.email || 'usuario') + ''; };
  const fch = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 864e5) : null;
  const sumaDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const sumaMeses = (f, n) => { const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); };
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const COL = { verde: '#13a37f', amar: '#e3a21a', rojo: '#d64545', gris: '#9aaba7', azul: '#2e6fbd' };
  const r1 = x => Math.round(x * 10) / 10;
  const drive = id => 'https://drive.google.com/file/d/' + id + '/view';
  const D = { cfg: {} };
  /* v321 · grupo de estándares configurable (sgsst_config «grupo_estandares»). Gerencia, 24 dic 2026: 7 estándares (solo contrato a término indefinido). */
  const EST7_DEF = { '1.1.1': 1, '1.1.4': 2, '1.2.1': 3, '2.4.1': 4, '3.1.4': 5, '4.1.2': 6, '4.2.1': 7 };
  const GRUPO_NOTA = 'Definido por gerencia el 24-dic-2026: se cuentan solo trabajadores con contrato a término indefinido (7). Si se cuentan contratistas (16) aplican 21 estándares — confirmar con ARL SURA';
  const GRUPOS = { '7': '7 estándares (10 o menos trabajadores, riesgo I-III · Res. 0312 art. 3)', '21': '21 estándares (11 a 50 trabajadores, riesgo I-III · Res. 0312 art. 9)', '60': '60 estándares (más de 50 trabajadores o riesgo IV-V · Res. 0312 art. 16)' };
  const grupo = () => { const g = String((D.cfg.grupo_estandares && D.cfg.grupo_estandares.activo) || '21'); return GRUPOS[g] ? g : '21'; };
  const est7 = () => (D.cfg.grupo_estandares && D.cfg.grupo_estandares.est7) || EST7_DEF;
  const aplica = e => { const g = grupo(); return g === '60' ? true : g === '7' ? !!est7()[e.codigo] : !!e.aplica21; };
  const numEst = e => { const g = grupo(); return g === '7' ? est7()[e.codigo] : g === '21' ? e.est21 : null; };
  const GTXT = () => GRUPOS[grupo()];
  const vigia = () => grupo() === '7';
  let VISTA = 'inicio', SUB = {};

  /* ---------- datos ---------- */
  async function tabla(t, orden, filtro) {
    let qy = sb.from(t).select('*'); if (filtro) qy = filtro(qy);
    if (orden) orden.split(',').forEach(o => { const [c, d] = o.trim().split(' '); qy = qy.order(c, { ascending: d !== 'desc', nullsFirst: false }); });
    const all = []; let desde = 0;
    while (true) { const { data, error } = await qy.range(desde, desde + 999); if (error) throw new Error(t + ': ' + error.message); all.push(...(data || [])); if (!data || data.length < 1000) break; desde += 1000; }
    return all;
  }
  const CARGA = {
    cfg: async () => { const L = await tabla('sgsst_config'); D.cfg = {}; L.forEach(x => D.cfg[x.clave] = x.valor || {}); },
    est: async () => D.est = await tabla('sgsst_estandares', 'orden'),
    auto: async () => D.auto = await tabla('sgsst_autoeval'),
    mej: async () => D.mej = await tabla('sgsst_mejoras', 'fecha_limite'),
    plan: async () => D.plan = await tabla('sgsst_plan', 'anio,mes,id'),
    pel: async () => D.pel = await tabla('sgsst_peligros', 'sede,area,id'),
    pcat: async () => D.pcat = await tabla('sgsst_peligros_cat', 'orden'),
    nor: async () => D.nor = await tabla('sgsst_normas', 'orden'),
    ev: async () => D.ev = await tabla('sgsst_eventos', 'fecha desc'),
    aus: async () => D.aus = await tabla('sgsst_ausentismo', 'desde desc'),
    mes: async () => D.mes = await tabla('sgsst_mes'),
    per: async () => D.per = await tabla('sgsst_personas'),
    th: async () => { D.th = await tabla('th_personas', 'orden,nombre', q => q.eq('activo', true)).catch(() => []); D.vac = await tabla('th_req', null, q => q.eq('req', 'vacunas')).catch(() => []); },
    com: async () => D.com = await tabla('sgsst_comites', 'id'),
    reu: async () => D.reu = await tabla('sgsst_reuniones', 'fecha desc'),
    ame: async () => D.ame = await tabla('sgsst_amenazas', 'orden,id'),
    vul: async () => D.vul = await tabla('sgsst_vulnerab', 'orden'),
    sim: async () => D.sim = await tabla('sgsst_simulacros', 'fecha desc'),
    eq: async () => D.eq = await tabla('sgsst_equipos', 'sede,id'),
    doc: async () => D.doc = await tabla('sgsst_documentos', 'tipo,fecha desc'),
    fes: async () => { const L = await tabla('sgsst_festivos'); D.fes = new Set(L.map(x => x.fecha)); },
    ind: async () => D.ind = await tabla('sgsst_indicadores', 'orden'),
    his: async () => D.his = await tabla('sgsst_historial', 'vigencia desc')
  };
  async function cargar(keys) { await Promise.all(keys.map(k => CARGA[k]())); }
  const SIN_ACT = ['sgsst_reuniones', 'sgsst_simulacros', 'sgsst_ausentismo', 'sgsst_historial', 'sgsst_normas'];
  const UPSERT = { sgsst_autoeval: 'anio,codigo', sgsst_personas: 'persona_id', sgsst_config: 'clave', sgsst_mes: 'periodo' };
  async function guardar(t, obj, pk) {
    const o = Object.assign({}, obj); delete o.creado; o.por = quien(); if (SIN_ACT.indexOf(t) < 0) o.actualizado = new Date().toISOString();
    let r;
    if (UPSERT[t]) { if (t === 'sgsst_autoeval') delete o.id; r = await sb.from(t).upsert(o, { onConflict: UPSERT[t] }).select().single(); }
    else if (pk && obj[pk] != null) r = await sb.from(t).update(o).eq(pk, obj[pk]).select().single();
    else { delete o.id; r = await sb.from(t).insert(o).select().single(); }
    if (r.error) throw new Error(r.error.message); return r.data;
  }
  async function borrar(t, id) { const r = await sb.from(t).delete().eq('id', id); if (r.error) throw new Error(r.error.message); }

  /* ---------- archivos ---------- */
  async function subir(carpeta) {
    return new Promise(ok => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,application/pdf,.doc,.docx,.xls,.xlsx';
      i.onchange = async () => { const f = i.files[0]; if (!f) return ok(null); if (f.size > 15e6) { T('El archivo pesa más de 15 MB.'); return ok(null); }
        const ruta = 'SGSST/' + carpeta + '/' + Date.now() + '_' + f.name.replace(/[^\w.\-]+/g, '_').slice(-80);
        T('Subiendo…'); const up = await sb.storage.from('calidad').upload(ruta, f, { contentType: f.type || 'application/octet-stream' });
        if (up.error) { T('No se pudo subir: ' + up.error.message, 6000); return ok(null); } T('✓ Archivo guardado'); ok(ruta); };
      i.click();
    });
  }
  async function abrir(x) {
    if (!x) return; if (/^https?:/.test(x)) return window.open(x, '_blank', 'noopener');
    if (/^[\w-]{25,}$/.test(x) && x.indexOf('/') < 0) return window.open(drive(x), '_blank', 'noopener');
    const { data, error } = await sb.storage.from('calidad').createSignedUrl(x, 600); if (error) return T('No se pudo abrir: ' + error.message);
    window.open(data.signedUrl, '_blank', 'noopener');
  }
  const btnArch = (x, txt) => x ? '<button class="sg-mini" data-abrir="' + E(x) + '">📎 ' + (txt || 'Ver') + '</button>' : '';

  /* ---------- estilos ---------- */
  function estilos() {
    if ($('sgCss')) return; const st = document.createElement('style'); st.id = 'sgCss';
    st.textContent = `.sg{max-width:1100px;margin:0 auto}.sg-hero{background:linear-gradient(135deg,#0b4f43,#0f6f5c 55%,#13a37f);color:#fff;border-radius:20px;padding:16px 18px;display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:center;margin-bottom:12px}
.sg-ring{width:112px;height:112px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--c) var(--p),#ffffff33 0)}.sg-ring div{width:86px;height:86px;border-radius:50%;background:#0f6f5c;display:grid;place-items:center;text-align:center;line-height:1.05}.sg-ring b{font-size:27px;display:block}.sg-ring small{font-size:10.5px;opacity:.9}
.sg-hero h2{margin:0;font-size:21px}.sg-hero p{margin:4px 0 0;opacity:.93;font-size:13.5px}.sg-bar{height:9px;background:#ffffff33;border-radius:9px;overflow:hidden;margin-top:6px;max-width:420px}.sg-bar i{display:block;height:100%;background:var(--c)}
.sg-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin:10px 0}.sg-tile{background:#fff;border:1.5px solid #dfe9e6;border-radius:16px;padding:13px 12px;cursor:pointer;text-align:left;font:inherit;min-height:92px}.sg-tile:hover{box-shadow:0 4px 14px #0001;border-color:#13a37f}
.sg-tile .i{font-size:26px}.sg-tile b{display:block;font-size:15px;color:#123f37;margin-top:3px}.sg-tile small{color:#5d6f6b;font-size:12px}
.sg-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.sg-top h2{margin:0;font-size:20px;flex:1;min-width:200px}
.sg-r{background:#fff;border:1.5px solid #e3ecea;border-left:6px solid var(--c,#9aaba7);border-radius:12px;padding:10px 12px;margin:7px 0;cursor:pointer}.sg-r:hover{background:#f8fbfa}.sg-r b{font-size:14.5px}.sg-r small{display:block;color:#5d6f6b;font-size:12.5px;margin-top:2px}
.sg-r.gris{opacity:.55}.sg-pill{float:right;font-size:12px;font-weight:700;color:#fff;background:var(--c,#9aaba7);border-radius:20px;padding:2px 9px;margin-left:8px;white-space:nowrap}
.sg-f{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}.sg-f button{border:1.5px solid #cfe0db;background:#fff;border-radius:20px;padding:6px 12px;cursor:pointer;font-size:13px}.sg-f button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}
.sg-mini{border:1px solid #cfe0db;background:#f7faf9;border-radius:8px;padding:3px 8px;font-size:12px;cursor:pointer;margin:2px 4px 0 0}
.sg-al{border-radius:12px;padding:9px 12px;margin:6px 0;font-size:14px;display:flex;gap:8px;align-items:flex-start;cursor:pointer}.sg-al.rojo{background:#fde3e0;color:#8f2418}.sg-al.amar{background:#fff3dd;color:#7a4b00}.sg-al.verde{background:#e0f5ec;color:#0f6f5c}
.sg-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:8px 0}.sg-kpi div{background:#fff;border:1.5px solid #e3ecea;border-radius:12px;padding:10px}.sg-kpi b{font-size:22px;display:block;color:#123f37}.sg-kpi small{color:#5d6f6b;font-size:12px}
.sg-dlg{position:fixed;inset:0;background:#05221ccc;z-index:1004;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:10px}.sg-box{background:#fff;border-radius:18px;max-width:640px;width:100%;padding:16px 18px;margin:8px 0 40px;box-shadow:0 10px 40px #0004}
.sg-paso small.k{color:#5d6f6b}.sg-paso h3{margin:6px 0 4px;font-size:19px;color:#123f37}.sg-paso p.ay{margin:0 0 10px;color:#4a5e59;font-size:13.5px}
.sg-op{display:grid;gap:8px;margin:8px 0}.sg-op button{border:2px solid #cfe0db;background:#fff;border-radius:14px;padding:13px 14px;font-size:15.5px;text-align:left;cursor:pointer}.sg-op button.on{border-color:#0f6f5c;background:#e8f7f1;font-weight:700}.sg-op button small{display:block;font-weight:400;color:#5d6f6b;font-size:12.5px;margin-top:2px}
.sg-paso input,.sg-paso select,.sg-paso textarea{width:100%;box-sizing:border-box;padding:12px;border:1.5px solid #cfdcd8;border-radius:12px;font-size:16px}.sg-paso textarea{min-height:110px}
.sg-nav{display:flex;gap:8px;justify-content:space-between;margin-top:14px;flex-wrap:wrap}.sg-nav .btn{min-width:120px;padding:13px 18px;font-size:16px}
.sg-prog{height:6px;background:#eef3f1;border-radius:6px;overflow:hidden;margin:6px 0 10px}.sg-prog i{display:block;height:100%;background:#13a37f}
.sg-tabla{width:100%;border-collapse:collapse;font-size:13px;background:#fff}.sg-tabla th,.sg-tabla td{border:1px solid #e3ecea;padding:6px;text-align:center}.sg-tabla th{background:#f1f7f5}.sg-tabla td:first-child{text-align:left}
.sg-dia{display:inline-grid;grid-template-columns:22px 22px;grid-template-rows:22px 22px;gap:3px;transform:rotate(45deg);margin:10px 14px}.sg-dia i{display:block;border-radius:3px}
.sg-ficha{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 14px;font-size:13.5px}.sg-ficha div small{display:block;color:#6b7f7a;font-size:11.5px}
@media(max-width:600px){.sg-hero{grid-template-columns:1fr;text-align:center}.sg-ring{margin:auto}.sg-bar{margin:6px auto 0}}`;
    document.head.appendChild(st);
  }

  /* ---------- formulario paso a paso (una cosa por pantalla) ---------- */
  /* campos: {k, l, t:'texto|area|fecha|num|op|si', o:[[valor,etiqueta,ayuda]], ay, req, si:(v)=>bool (mostrar si), def} */
  function ficha(titulo, campos, obj, alGuardar, extra) {
    estilos(); const v = Object.assign({}, obj || {}); campos.forEach(c => { if (v[c.k] == null && c.def != null) v[c.k] = typeof c.def === 'function' ? c.def(v) : c.def; });
    let i = 0, todo = !!(extra && extra.todo);
    const visibles = () => campos.filter(c => !c.si || c.si(v));
    const d = document.createElement('div'); d.className = 'sg-dlg'; d.innerHTML = '<div class="sg-box"></div>'; document.body.appendChild(d);
    const box = d.firstChild; const cerrar = () => d.remove();
    d.onclick = e => { if (e.target === d) cerrar(); };
    function leer() { box.querySelectorAll('[data-k]').forEach(el => { const k = el.dataset.k, c = campos.find(x => x.k === k); if (!c || c.t === 'op' || c.t === 'si') return; let x = el.value; if (c.t === 'num') x = x === '' ? null : Number(x); else if (x === '') x = null; v[k] = x; }); }
    function input(c) {
      if (c.t === 'op' || c.t === 'si') { const o = c.t === 'si' ? [[true, 'Sí'], [false, 'No']] : c.o; return '<div class="sg-op" data-op="' + c.k + '">' + o.map(x => '<button type="button" data-v="' + E(JSON.stringify(x[0])) + '"' + (JSON.stringify(v[c.k]) === JSON.stringify(x[0]) ? ' class="on"' : '') + '>' + E(x[1]) + (x[2] ? '<small>' + E(x[2]) + '</small>' : '') + '</button>').join('') + '</div>'; }
      const val = v[c.k] == null ? '' : v[c.k];
      if (c.t === 'area') return '<textarea data-k="' + c.k + '">' + E(val) + '</textarea>';
      if (c.t === 'lista') return '<select data-k="' + c.k + '"><option value="">— Escoja —</option>' + c.o.map(x => '<option value="' + E(x[0]) + '"' + (String(val) === String(x[0]) ? ' selected' : '') + '>' + E(x[1]) + '</option>').join('') + '</select>';
      return '<input data-k="' + c.k + '" type="' + (c.t === 'fecha' ? 'date' : c.t === 'num' ? 'number' : 'text') + '" value="' + E(String(val).slice(0, c.t === 'fecha' ? 10 : 9999)) + '"' + (c.t === 'num' ? ' inputmode="decimal"' : '') + '>';
    }
    function pintar() {
      const V = visibles(); if (i >= V.length) i = V.length - 1; if (i < 0) i = 0;
      const pie = (extra && extra.pie) ? extra.pie(v) : '';
      if (todo) {
        box.innerHTML = '<div class="sg-paso"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3 style="margin:0">' + E(titulo) + '</h3><button class="btn sec peq" data-modo>Paso a paso</button></div>' +
          V.map(c => '<div style="margin-top:10px"><b style="font-size:14px">' + E(c.l) + (c.req ? ' *' : '') + '</b>' + (c.ay ? '<p class="ay">' + E(c.ay) + '</p>' : '') + input(c) + '</div>').join('') + pie +
          '<div class="sg-nav"><button class="btn sec" data-x>Cancelar</button>' + (extra && extra.borrar ? '<button class="btn roj" data-del>Borrar</button>' : '') + '<button class="btn" data-ok>✔ Guardar</button></div></div>';
      } else {
        const c = V[i];
        box.innerHTML = '<div class="sg-paso"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><small class="k">' + E(titulo) + ' · ' + (i + 1) + ' de ' + V.length + '</small><button class="btn sec peq" data-modo>Ver todo junto</button></div>' +
          '<div class="sg-prog"><i style="width:' + Math.round(100 * (i + 1) / V.length) + '%"></i></div><h3>' + E(c.l) + (c.req ? ' *' : '') + '</h3>' + (c.ay ? '<p class="ay">' + E(c.ay) + '</p>' : '') + input(c) + (i === V.length - 1 ? pie : '') +
          '<div class="sg-nav"><button class="btn sec" data-at>' + (i ? '⬅ Atrás' : 'Cancelar') + '</button>' + (i < V.length - 1 ? '<button class="btn" data-sig>Siguiente ➡</button>' : '<button class="btn" data-ok>✔ Guardar</button>') + '</div>' +
          (extra && extra.borrar && i === V.length - 1 ? '<p style="text-align:center;margin:10px 0 0"><button class="btn roj peq" data-del>Borrar este registro</button></p>' : '') + '</div>';
        const f = box.querySelector('input,textarea,select'); if (f) setTimeout(() => f.focus(), 50);
      }
      box.querySelectorAll('[data-op]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { leer(); v[g.dataset.op] = JSON.parse(b.dataset.v); if (!todo && i < visibles().length - 1) { i++; } pintar(); }));
      box.querySelectorAll('input,textarea').forEach(el => el.onkeydown = e => { if (e.key === 'Enter' && el.tagName === 'INPUT') { e.preventDefault(); const s = box.querySelector('[data-sig]') || box.querySelector('[data-ok]'); s && s.click(); } });
      const q = s => box.querySelector(s);
      q('[data-modo]').onclick = () => { leer(); todo = !todo; pintar(); };
      if (q('[data-at]')) q('[data-at]').onclick = () => { leer(); if (i) { i--; pintar(); } else cerrar(); };
      if (q('[data-x]')) q('[data-x]').onclick = cerrar;
      if (q('[data-sig]')) q('[data-sig]').onclick = () => { leer(); const c = visibles()[i]; if (c.req && (v[c.k] == null || v[c.k] === '')) return T('Este dato es obligatorio.'); i++; pintar(); };
      if (q('[data-del]')) q('[data-del]').onclick = async () => { if (!confirm('¿Borrar este registro? No se puede deshacer.')) return; try { await extra.borrar(v); cerrar(); } catch (e) { T('No se pudo borrar: ' + e.message, 6000); } };
      if (q('[data-ok]')) q('[data-ok]').onclick = async () => { leer(); const falta = visibles().find(c => c.req && (v[c.k] == null || v[c.k] === '')); if (falta) return T('Falta: ' + falta.l); const b = q('[data-ok]'); b.disabled = true; b.textContent = 'Guardando…';
        try { await alGuardar(v); cerrar(); T('✓ Guardado'); } catch (e) { b.disabled = false; b.textContent = '✔ Guardar'; T('No se pudo guardar: ' + e.message, 7000); } };
      box.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => abrir(b.dataset.abrir));
      box.querySelectorAll('[data-subir]').forEach(b => b.onclick = async () => { leer(); const r = await subir(b.dataset.subir); if (r) { v[b.dataset.campo || 'evidencia_ruta'] = r; pintar(); } });
      if (extra && extra.enlazar) extra.enlazar(box, v, () => { leer(); pintar(); });
    }
    pintar();
  }
  const archivoPie = (carpeta, campo, ruta, sug) => '<div style="margin-top:12px;padding:10px;border:1.5px dashed #cfe0db;border-radius:12px"><b style="font-size:14px">📎 Soporte</b><br>' +
    (ruta ? btnArch(ruta, 'Ver el archivo guardado') + '<br>' : '<small class="muted">Sin archivo todavía.</small><br>') +
    '<button type="button" class="btn sec peq" style="margin-top:6px" data-subir="' + carpeta + '" data-campo="' + campo + '">' + (ruta ? 'Cambiar archivo' : 'Subir foto o PDF') + '</button>' + (sug || '') + '</div>';

  /* ---------- cálculos ---------- */
  const DH = f => { const d = new Date(f + 'T12:00:00').getDay(); return d !== 0 && d !== 6 && !(D.fes && D.fes.has(f)); };
  function habiles(f, n) { let x = f, k = 0; while (k < n) { x = sumaDias(x, 1); if (DH(x)) k++; } return x; }
  const GTC = {
    ND: [[10, 'Muy alto (10)', 'Hay peligros que pueden causar daño grave y los controles no sirven o no existen'], [6, 'Alto (6)', 'Hay peligros que pueden causar daño y los controles son poco eficaces'], [2, 'Medio (2)', 'Hay peligros que pueden causar daño leve, o los controles se pueden mejorar'], [0, 'Bajo', 'No hay anomalías o el control es eficaz (GTC 45: no se asigna valor)']],
    NE: [[4, 'Continua (4)', 'Varias veces en la jornada, por tiempo prolongado'], [3, 'Frecuente (3)', 'Varias veces en la jornada, por tiempos cortos'], [2, 'Ocasional (2)', 'Alguna vez en la jornada, por poco tiempo'], [1, 'Esporádica (1)', 'De vez en cuando']],
    NC: [[100, 'Mortal o catastrófico (100)', 'Muerte'], [60, 'Muy grave (60)', 'Lesiones o enfermedades graves e irreparables (incapacidad permanente)'], [25, 'Grave (25)', 'Lesiones con incapacidad temporal'], [10, 'Leve (10)', 'Lesiones que no requieren incapacidad']]
  };
  function nivelP(np) { return np >= 24 ? 'Muy alto' : np >= 10 ? 'Alto' : np >= 6 ? 'Medio' : 'Bajo'; }
  function valora(p) {
    const nd = Number(p.nd) || 0, ne = Number(p.ne) || 0, nc = Number(p.nc) || 0, np = nd * ne, nr = np * nc;
    if (!nd || !ne || !nc) return { np, nr, niv: 'IV', interp: nd === 0 && ne && nc ? 'Bajo: no se valora' : 'Sin valorar', acep: nd === 0 && ne && nc ? 'Aceptable' : '—', c: nd === 0 && ne && nc ? COL.verde : COL.gris };
    const niv = nr >= 600 ? 'I' : nr >= 150 ? 'II' : nr >= 40 ? 'III' : 'IV';
    const m = { I: ['Situación crítica: suspender actividades hasta controlar', 'No aceptable', COL.rojo], II: ['Corregir y adoptar medidas de control de inmediato', 'No aceptable o aceptable con control específico', '#e8742a'], III: ['Mejorar si es posible', 'Mejorable', COL.amar], IV: ['Mantener los controles', 'Aceptable', COL.verde] }[niv];
    return { np, nr, niv, npI: nivelP(np), interp: m[0], acep: m[1], c: m[2] };
  }
  function puntajes(anio) {
    const est = D.est || [], A = {}; (D.auto || []).filter(a => a.anio === anio).forEach(a => A[a.codigo] = a);
    let real = 0, realT = 0, ofi = 0, cuenta = { CUMPLE: 0, 'NO CUMPLE': 0, 'NO APLICA': 0, 'POR VERIFICAR': 0 };
    est.forEach(e => { const st = (A[e.codigo] && A[e.codigo].estado) || 'POR VERIFICAR', p = Number(e.peso);
      if (aplica(e)) { cuenta[st] = (cuenta[st] || 0) + 1; if (st !== 'NO APLICA') realT += p; if (st === 'CUMPLE') real += p; if (st === 'CUMPLE' || st === 'NO APLICA') ofi += p; }
      else ofi += p; });
    const pr = realT ? r1(100 * real / realT) : 0, po = r1(ofi);
    const piso = r1(est.filter(e => !aplica(e)).reduce((s, e) => s + Number(e.peso), 0));
    return { real: pr, ofi: po, nivel: nivel(po), cuenta, A, piso };
  }
  function nivel(p) { return p < 60 ? { t: 'CRÍTICO', c: COL.rojo, que: 'Plan de mejoramiento inmediato, informe de avances a la ARL a los 3 meses, seguimiento anual y visita de MinTrabajo (Res. 0312, art. 28).' } : p <= 85 ? { t: 'MODERADAMENTE ACEPTABLE', c: COL.amar, que: 'Plan de mejoramiento, informe de avances a la ARL a los 6 meses y visita de MinTrabajo (Res. 0312, art. 28).' } : { t: 'ACEPTABLE', c: COL.verde, que: 'Mantener la calificación con las evidencias e incluir las mejoras en el plan anual (Res. 0312, art. 28).' }; }
  const anioAuto = () => SUB.anioAuto || Number(hoy().slice(0, 4));
  function trabajadoresMes(per) { const m = (D.mes || []).find(x => x.periodo === per); return m && m.trabajadores ? m.trabajadores : ((D.cfg.empresa && D.cfg.empresa.trabajadores) || (D.th || []).length || 0); }
  function diasProg(per) { const m = (D.mes || []).find(x => x.periodo === per); if (m && m.dias_prog) return m.dias_prog; const [y, mo] = per.split('-').map(Number); let n = 0; const ult = new Date(y, mo, 0).getDate(); for (let d = 1; d <= ult; d++) { const f = per + '-' + String(d).padStart(2, '0'), w = new Date(f + 'T12:00:00').getDay(); if (w !== 0 && !(D.fes && D.fes.has(f))) n++; } return n * trabajadoresMes(per); }
  function indicadoresMes(per) {
    const AT = (D.ev || []).filter(e => e.tipo === 'ACCIDENTE' && String(e.fecha).slice(0, 7) === per), tr = trabajadoresMes(per);
    const diasAT = (D.aus || []).filter(a => a.causa === 'AT' && String(a.desde).slice(0, 7) === per).reduce((s, a) => s + (a.dias || 0), 0) || AT.reduce((s, e) => s + (e.dias_incap || 0), 0);
    const carg = AT.reduce((s, e) => s + (e.dias_cargados || 0), 0), ausMed = (D.aus || []).filter(a => ['AT', 'EL', 'EC'].indexOf(a.causa) >= 0 && String(a.desde).slice(0, 7) === per).reduce((s, a) => s + (a.dias || 0), 0), dp = diasProg(per);
    return { tr, at: AT.length, frec: tr ? r1(AT.length / tr * 100) : 0, sev: tr ? r1((diasAT + carg) / tr * 100) : 0, diasAT, carg, ausMed, dp, aus: dp ? Math.round(ausMed / dp * 10000) / 100 : 0 };
  }
  function indicadoresAnio(y) {
    const AT = (D.ev || []).filter(e => e.tipo === 'ACCIDENTE' && String(e.fecha).slice(0, 4) === String(y)), mort = AT.filter(e => e.mortal).length;
    const EL = (D.ev || []).filter(e => e.tipo === 'ENFERMEDAD LABORAL' && String(e.fecha).slice(0, 4) <= String(y)), nuevos = EL.filter(e => String(e.fecha).slice(0, 4) === String(y));
    const prom = (() => { let s = 0; for (let m = 1; m <= 12; m++) s += trabajadoresMes(y + '-' + String(m).padStart(2, '0')); return s / 12; })();
    return { at: AT.length, mort: AT.length ? r1(mort / AT.length * 100) : 0, prev: prom ? Math.round(EL.length / prom * 100000) : 0, inc: prom ? Math.round(nuevos.length / prom * 100000) : 0, prom: r1(prom), el: EL.length, nuevos: nuevos.length };
  }

  /* ---------- alertas del tablero ---------- */
  function alertas() {
    const A = [], add = (c, t, v) => A.push({ c, t, v });
    (D.ev || []).filter(e => e.tipo !== 'INCIDENTE' && !e.furat_fecha).forEach(e => { const l = habiles(String(e.fecha).slice(0, 10), 2), d = dias(l); add(d < 0 ? 'rojo' : 'amar', (d < 0 ? 'FURAT/FUREL VENCIDO' : 'FURAT/FUREL: quedan ' + d + ' día(s)') + ' · ' + (e.tipo === 'ACCIDENTE' ? 'accidente' : 'enfermedad laboral') + ' del ' + fch(e.fecha) + ' (límite ' + fch(l) + ', 2 días hábiles)', 'eventos'); });
    (D.ev || []).filter(e => !e.invest_fecha && e.estado !== 'CERRADO').forEach(e => { const l = sumaDias(String(e.fecha).slice(0, 10), 15), d = dias(l); if (d <= 7) add(d < 0 ? 'rojo' : 'amar', 'Investigación ' + (d < 0 ? 'VENCIDA' : 'vence en ' + d + ' día(s)') + ' · ' + e.tipo.toLowerCase() + ' del ' + fch(e.fecha) + ' (Res. 1401: 15 días)', 'eventos'); });
    (D.eq || []).forEach(q => { const d = dias(q.vence); if (d != null && d <= 60) add(d < 0 ? 'rojo' : 'amar', q.tipo.toLowerCase() + ' de ' + (q.ubicacion || '') + ' (' + (q.sede || '') + '): ' + (d < 0 ? 'vencido desde ' : 'vence el ') + fch(q.vence), 'emerg'); const di = dias(q.ult_inspeccion); if (di == null || di < -31) add('amar', 'Inspección mensual pendiente: ' + q.tipo.toLowerCase() + ' de ' + (q.ubicacion || '') + (q.ult_inspeccion ? ' (última ' + fch(q.ult_inspeccion) + ')' : ''), 'emerg'); });
    (D.doc || []).forEach(x => { const d = dias(x.vence); if (d != null && d < 0 && x.estado !== 'REEMPLAZADO') add('rojo', 'Documento vencido: ' + x.nombre + ' (' + fch(x.vence) + ')', 'docs'); else if (d != null && d <= 30 && x.estado !== 'REEMPLAZADO') add('amar', 'Documento por vencer: ' + x.nombre + ' (' + fch(x.vence) + ')', 'docs'); });
    (D.com || []).filter(c => c.estado !== 'NO APLICA' && !(vigia() && c.tipo === 'COPASST') && !(!vigia() && c.tipo === 'VIGIA')).forEach(c => { const r = (D.reu || []).filter(x => x.comite_id === c.id)[0]; if (c.estado === 'POR CONFORMAR') return add('rojo', c.nombre + ': falta conformarlo', 'comites'); const prox = r ? sumaMeses(r.fecha, c.periodicidad_meses || 1) : null; if (!r || dias(prox) < 0) add('amar', c.nombre + ': reunión pendiente' + (r ? ' (última ' + fch(r.fecha) + ')' : ' (no hay actas)'), 'comites'); if (c.hasta && dias(c.hasta) < 30) add(dias(c.hasta) < 0 ? 'rojo' : 'amar', c.nombre + ': el periodo ' + (dias(c.hasta) < 0 ? 'venció el ' : 'vence el ') + fch(c.hasta), 'comites'); });
    const s = (D.sim || [])[0]; if (!s || dias(sumaMeses(s.fecha, 12)) < 0) add('rojo', 'Simulacro anual: ' + (s ? 'el último fue el ' + fch(s.fecha) : 'no hay ninguno registrado') + ' (Decreto 1072, art. 2.2.4.6.25)', 'emerg');
    (D.th || []).forEach(p => { const x = (D.per || []).find(y => y.persona_id === p.id) || {}; const ult = x.ex_periodico || x.ex_ingreso; if (!ult) return; const pr = sumaMeses(ult, x.ex_periodicidad_meses || 24), d = dias(pr); if (d <= 30) add(d < 0 ? 'rojo' : 'amar', 'Examen periódico ' + (d < 0 ? 'vencido' : 'por vencer') + ': ' + p.nombre + ' (' + fch(pr) + ')', 'personas'); });
    const sinEx = (D.th || []).filter(p => { const x = (D.per || []).find(y => y.persona_id === p.id) || {}; return !x.ex_ingreso && !x.ex_periodico; }).length; if (sinEx) add('amar', sinEx + ' persona(s) sin examen ocupacional registrado', 'personas');
    (D.plan || []).filter(p => p.estado !== 'EJECUTADA' && p.estado !== 'CANCELADA' && p.fecha_limite && p.alerta_desde && p.alerta_desde <= hoy()).forEach(p => { const d = dias(p.fecha_limite); add(d < 0 ? 'rojo' : d <= 30 ? 'rojo' : 'amar', (d < 0 ? 'VENCIDO: ' : 'Programado (vence ' + fch(p.fecha_limite) + ', faltan ' + d + ' días): ') + p.actividad, 'plan'); });
    const mesHoy = Number(hoy().slice(5, 7)), anHoy = Number(hoy().slice(0, 4)); const pend = (D.plan || []).filter(p => p.anio === anHoy && p.mes && p.mes < mesHoy && p.estado === 'PROGRAMADA' && !p.fecha_limite).length; if (pend) add('amar', pend + ' actividad(es) del plan anual atrasadas', 'plan');
    (D.mej || []).filter(m => m.estado !== 'CERRADA' && m.fecha_limite && dias(m.fecha_limite) < 0).forEach(m => add('rojo', 'Acción vencida: ' + m.accion + ' (' + fch(m.fecha_limite) + ')', 'auto'));
    const cer = (D.doc || []).filter(x => x.tipo === 'CERT_50H' || x.tipo === 'CERT_20H').sort((a, b) => String(b.vence || '').localeCompare(String(a.vence || '')))[0]; if (!cer || (cer.vence && dias(cer.vence) < 0)) add('rojo', 'Responsable del SG-SST: ' + (!cer ? 'falta el certificado del curso de 50 h' : 'la actualización de 20 h está vencida desde ' + fch(cer.vence)) + ' (Circular 0047 de 2025)', 'docs');
    return A.sort((a, b) => (a.c === 'rojo' ? 0 : 1) - (b.c === 'rojo' ? 0 : 1));
  }

  /* ---------- armazón ---------- */
  const SEC = [
    ['auto', '✅', 'Autoevaluación', 'Estándares mínimos (Res. 0312) y plan de mejoramiento'], ['plan', '🗓️', 'Plan anual', 'Actividades del año y avance'],
    ['peligros', '⚠️', 'Matriz de peligros', 'GTC 45 por sede, área y cargo'], ['legal', '⚖️', 'Matriz legal', 'Normas que aplican y su cumplimiento'],
    ['eventos', '🚑', 'Accidentes e incidentes', 'Reporte, FURAT, investigación y ausentismo'], ['indic', '📊', 'Indicadores', 'Frecuencia, severidad, ausentismo…'],
    ['personas', '👩‍⚕️', 'Personas', 'Exámenes, vacunas, EPP e inducción'], ['comites', '🤝', 'Comités', 'Vigía o COPASST, convivencia y brigada'],
    ['emerg', '🧯', 'Emergencias', 'Amenazas, vulnerabilidad, simulacros y extintores'], ['docs', '📁', 'Documentos', 'Política, reglamento, responsable, auditoría…']
  ];
  function marco(titulo, cuerpo, botones) {
    return '<div class="sg"><div class="sg-top"><button class="btn sec peq" data-ir="inicio">⬅ Los 7 estándares</button><button class="btn sec peq" data-ir="avanzado">🔧 Avanzado</button><h2>' + titulo + '</h2>' + (botones || '') + '</div>' + cuerpo + '</div>';
  }
  function enlazar(sec) {
    sec.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => ir(b.dataset.ir));
    sec.querySelectorAll('[data-abrir]').forEach(b => b.onclick = e => { e.stopPropagation(); abrir(b.dataset.abrir); });
  }
  const sec = () => $('t-sgsst');
  async function ir(v) { VISTA = v; window.scrollTo(0, 0); try { await (VISTAS[v] || VISTAS.inicio)(); } catch (e) { sec().innerHTML = '<div class="aviso mal">No se pudo cargar: ' + E(e.message) + '</div><button class="btn sec" data-ir="inicio">⬅ Tablero</button>'; enlazar(sec()); } }
  window.sgEntrar = function () {
    const s = sec(); if (!s) return; estilos();
    if (!puede()) { s.innerHTML = '<div class="aviso info">El SG-SST lo manejan gerencia, calidad y el responsable de SST.</div>'; return; }
    s.innerHTML = '<p class="muted">Cargando el SG-SST…</p>'; ir(VISTA || 'inicio');
  };

  const VISTAS = {};
  /* ===== 1. TABLERO (v324: ahora es «🔧 Detalle / avanzado»; la vista de entrada es la de los 7 estándares) ===== */
  VISTAS.avanzado = async function () {
    await cargar(['cfg', 'est', 'auto', 'mej', 'plan', 'ev', 'aus', 'mes', 'per', 'th', 'com', 'reu', 'sim', 'eq', 'doc', 'fes', 'his', 'pel', 'nor']);
    const an = anioAuto(), P = puntajes(an), N = P.nivel, AL = alertas(), mesAnt = (() => { const d = new Date(hoy() + 'T12:00:00'); d.setDate(0); return d.toISOString().slice(0, 7); })(), I = indicadoresMes(mesAnt);
    const planA = (D.plan || []).filter(p => p.anio === Number(hoy().slice(0, 4)) || p.anio === Number(hoy().slice(0, 4)) + 1);
    const pelB = (D.pel || []).filter(p => p.estado === 'BORRADOR').length, resp = (D.cfg.responsable && D.cfg.responsable.nombre) || 'Edwin Rivera Pérez (Gerente)';
    const cont = { auto: P.cuenta['POR VERIFICAR'] + ' por verificar', plan: planA.length + ' actividades', peligros: (D.pel || []).length + ' peligros · ' + pelB + ' en borrador', legal: (D.nor || []).length + ' normas', eventos: (D.ev || []).length + ' registrados', indic: 'Mes anterior: ' + I.frec + ' frec.', personas: (D.th || []).length + ' personas', comites: (D.com || []).length + ' comités', emerg: (D.eq || []).length + ' equipos', docs: (D.doc || []).length + ' documentos' };
    const s = sec();
    s.innerHTML = '<div class="sg"><div class="sg-top"><button class="btn sec peq" data-ir="inicio">⬅ Los 7 estándares</button><h2>🔧 Detalle / avanzado</h2></div><div class="sg-hero"><div class="sg-ring" style="--p:' + P.ofi + '%;--c:' + N.c + '"><div><span><b>' + Math.round(P.ofi) + '%</b><small>Res. 0312</small></span></div></div>' +
      '<div><h2>🦺 SG-SST AMI SALUD</h2><p>Autoevaluación ' + an + ': <b>' + N.t + '</b> (calificación con la tabla de valores, art. 27). Sus ' + grupo() + ' estándares: <b>' + P.real + '%</b> cumplido.</p><div class="sg-bar" style="--c:' + (P.real >= 85 ? COL.verde : P.real >= 60 ? COL.amar : COL.rojo) + '"><i style="width:' + P.real + '%"></i></div>' +
      '<p style="font-size:12.5px">Responsable: ' + E(resp) + ' · ' + E(GTXT()) + ' · ARL ' + E((D.cfg.empresa && D.cfg.empresa.arl) || 'SURA') + '</p></div></div>' +
      '<div class="aviso info" style="font-size:13px"><b>¿Por qué dos cifras?</b> La Res. 0312 (art. 27) da el puntaje completo de los ítems que no se le exigen a su grupo; por eso la calificación oficial nunca baja de ' + P.piso + ' %. La barra muestra cuánto tiene de verdad de sus ' + grupo() + ' estándares. ' + (grupo() === '7' ? '<br><small>' + E(GRUPO_NOTA) + '</small> ' : '') + E(N.que) + '</div>' +
      '<div class="sg-kpi"><div><b>' + I.frec + '</b><small>Frecuencia de AT · ' + MESES[Number(mesAnt.slice(5)) - 1] + '</small></div><div><b>' + I.sev + '</b><small>Severidad de AT · ' + MESES[Number(mesAnt.slice(5)) - 1] + '</small></div><div><b>' + I.aus + '%</b><small>Ausentismo por causa médica</small></div><div><b>' + I.tr + '</b><small>Trabajadores del mes</small></div></div>' +
      '<div class="sg-tiles">' + SEC.map(x => '<button class="sg-tile" data-ir="' + x[0] + '"><span class="i">' + x[1] + '</span><b>' + x[2] + '</b><small>' + x[3] + '</small><br><small style="color:#0f6f5c;font-weight:700">' + E(cont[x[0]] || '') + '</small></button>').join('') + '</div>' +
      '<h3 style="margin:14px 0 4px">🔔 Alertas y próximos vencimientos (' + AL.length + ')</h3>' + (AL.length ? AL.slice(0, 40).map(a => '<div class="sg-al ' + a.c + '" data-ir="' + a.v + '">' + (a.c === 'rojo' ? '⛔' : '⚠️') + ' <span>' + E(a.t) + '</span></div>').join('') : '<div class="sg-al verde">✔ Sin alertas.</div>') +
      '<p class="muted" style="font-size:12px;margin-top:14px">Lo importado del material de 2024-2025 (matrices, plan de emergencias, extintores, documentos) está marcado «borrador / por revisar». Nada se da por cumplido sin que usted lo verifique.</p></div>';
    enlazar(s);
  };

  /* ===== 2. AUTOEVALUACIÓN ===== */
  VISTAS.auto = async function () {
    await cargar(['cfg', 'est', 'auto', 'mej', 'his']);
    const an = anioAuto(), P = puntajes(an), N = P.nivel, f = SUB.fAuto === '60' ? '60' : 'g', G = grupo();
    const L = (D.est || []).filter(e => f === '60' || aplica(e));
    const gcfg = D.cfg.grupo_estandares || {};
    let html = '<div class="sg-kpi"><div><b style="color:' + N.c + '">' + P.ofi + '%</b><small>Calificación Res. 0312 · ' + N.t + '</small></div><div><b>' + P.real + '%</b><small>Cumplimiento real de sus ' + G + ' estándares</small></div><div><b>' + P.cuenta.CUMPLE + ' / ' + P.cuenta['NO CUMPLE'] + ' / ' + P.cuenta['POR VERIFICAR'] + '</b><small>Cumple / No cumple / Por verificar (de los ítems que le aplican)</small></div></div>' +
      '<div class="card" style="font-size:13.5px"><b>Grupo de estándares:</b> <select id="sgGrupo" style="border-radius:10px;padding:5px 8px;border:1.5px solid #cfe0db;max-width:100%">' + Object.keys(GRUPOS).map(k => '<option value="' + k + '"' + (k === G ? ' selected' : '') + '>' + E(GRUPOS[k]) + '</option>').join('') + '</select><br><small class="muted">' + E(gcfg.nota || GRUPO_NOTA) + (gcfg.cambiado ? ' · Último cambio: ' + fch(gcfg.cambiado) + ' (' + E(gcfg.cambio_por || '') + ')' : '') + '</small></div>' +
      '<div class="sg-f"><select id="sgAn" style="border-radius:20px;padding:6px 10px;border:1.5px solid #cfe0db">' + [an - 1, an, an + 1].map(y => '<option' + (y === an ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>' +
      [['g', 'Sus ' + G + ' estándares'], ['60', 'Los 60 ítems']].map(x => '<button data-fa="' + x[0] + '"' + (f === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '<button data-rap>⚡ Llenar uno por uno</button><button data-pdf>📄 PDF</button><button data-ir="hist">🗂 Historial de reportes</button></div>' +
      '<p class="muted" style="font-size:12.5px">Toque cada estándar y marque si cumple. La evidencia sugerida viene del material que ya existe en el Drive; nada está marcado como cumplido hasta que usted lo verifique.</p>';
    let ciclo = '';
    L.forEach(e => {
      if (e.ciclo !== ciclo) { ciclo = e.ciclo; html += '<h3 style="margin:14px 0 4px">' + E(ciclo) + '</h3>'; }
      const a = P.A[e.codigo] || {}, ap = aplica(e), ne = numEst(e), st = ap ? (a.estado || 'POR VERIFICAR') : (a.estado && a.estado !== 'POR VERIFICAR' ? a.estado : 'NO EXIGIDO');
      const c = { CUMPLE: COL.verde, 'NO CUMPLE': COL.rojo, 'NO APLICA': COL.gris, 'POR VERIFICAR': COL.amar, 'NO EXIGIDO': '#b8c6c2' }[st];
      html += '<div class="sg-r' + (ap ? '' : ' gris') + '" style="--c:' + c + '" data-cod="' + e.codigo + '"><span class="sg-pill">' + st + '</span><b>' + E(e.codigo) + ' · ' + E(e.item) + '</b><small>Peso ' + e.peso + ' %' + (ap ? (ne ? ' · Estándar ' + ne + ' de ' + G : '') : ' · no exigido a su grupo (puntaje máximo, art. 27)') + (a.responsable ? ' · ' + E(a.responsable) : '') + (a.fecha ? ' · ' + fch(a.fecha) : '') + '</small>' +
        (e.sugerencia && !a.evidencia_url && !a.evidencia_ruta ? '<small>💡 Evidencia candidata: ' + E(e.sugerencia.nombre) + '</small>' : '') + btnArch(a.evidencia_ruta || a.evidencia_url, 'Evidencia') + '</div>';
    });
    const M = (D.mej || []).filter(m => m.estado !== 'CERRADA');
    html += '<h3 style="margin:18px 0 4px">🛠 Plan de mejoramiento (' + M.length + ' abiertas)</h3><button class="btn peq" data-nm>+ Nueva acción</button>' +
      (D.mej || []).map(m => { const d = dias(m.fecha_limite), c = m.estado === 'CERRADA' ? COL.verde : d != null && d < 0 ? COL.rojo : COL.amar; return '<div class="sg-r" style="--c:' + c + '" data-mej="' + m.id + '"><span class="sg-pill">' + E(m.estado) + ' · ' + (m.avance || 0) + '%</span><b>' + E(m.accion) + '</b><small>' + E(m.origen || '') + (m.ref ? ' ' + E(m.ref) : '') + ' · ' + E(m.responsable || 'sin responsable') + ' · límite ' + fch(m.fecha_limite) + '</small></div>'; }).join('');
    const s = sec(); s.innerHTML = marco('✅ Autoevaluación de estándares mínimos ' + an, html); enlazar(s);
    $('sgAn').onchange = e => { SUB.anioAuto = Number(e.target.value); VISTAS.auto(); };
    $('sgGrupo').onchange = async e => { const g = e.target.value; if (!confirm('¿Cambiar el grupo activo a ' + GRUPOS[g] + '?\n\nNo se borra nada: solo cambia qué estándares se califican y cómo se calcula el puntaje.')) { e.target.value = G; return; }
      try { await guardar('sgsst_config', { clave: 'grupo_estandares', valor: Object.assign({}, gcfg, { activo: g, est7: est7(), cambiado: hoy(), cambio_por: quien() }) }); await cargar(['cfg']); T('✓ Grupo de estándares: ' + GRUPOS[g]); VISTAS.auto(); } catch (z) { e.target.value = G; T('No se pudo cambiar: ' + z.message, 6000); } };
    s.querySelectorAll('[data-fa]').forEach(b => b.onclick = () => { SUB.fAuto = b.dataset.fa; VISTAS.auto(); });
    s.querySelectorAll('[data-cod]').forEach(b => b.onclick = () => editarEst(b.dataset.cod));
    s.querySelector('[data-rap]').onclick = () => { const cola = (D.est || []).filter(e => aplica(e) && !['CUMPLE', 'NO APLICA'].includes((P.A[e.codigo] || {}).estado)).map(e => e.codigo); if (!cola.length) return T('Todos sus estándares ya están calificados.'); const sig = k => k < cola.length && editarEst(cola[k], () => sig(k + 1)); sig(0); };
    s.querySelector('[data-pdf]').onclick = () => pdfAuto(an);
    s.querySelector('[data-nm]').onclick = () => editarMej({ origen: 'AUTOEVALUACIÓN ' + an });
    s.querySelectorAll('[data-mej]').forEach(b => b.onclick = () => editarMej((D.mej || []).find(m => m.id == b.dataset.mej)));
  };
  function editarEst(cod, luego) {
    const an = anioAuto(), e = (D.est || []).find(x => x.codigo === cod), a = Object.assign({ anio: an, codigo: cod, estado: 'POR VERIFICAR', responsable: (D.cfg.responsable && D.cfg.responsable.nombre) || 'Edwin Rivera Pérez (Gerente)', fecha: hoy() }, (D.auto || []).find(x => x.anio === an && x.codigo === cod) || {});
    const sg = e.sugerencia;
    const sugH = sg ? '<div style="margin-top:8px;font-size:13px">💡 <b>Evidencia candidata:</b> ' + E(sg.nombre) + (sg.nota ? '<br><small class="muted">' + E(sg.nota) + '</small>' : '') + '<br><button type="button" class="sg-mini" data-abrir="' + E(sg.drive) + '">Abrir en Drive</button><button type="button" class="sg-mini" data-usar>Usar como evidencia</button></div>' : '';
    ficha(cod + ' · ' + e.item, [
      { k: 'estado', l: '¿Cumple?', t: 'op', ay: e.criterio + ' · Se verifica con: ' + e.verificacion, o: [['CUMPLE', '✔ Cumple', 'Tengo la evidencia'], ['NO CUMPLE', '✖ No cumple', 'Falta o está incompleto: va al plan de mejoramiento'], ['NO APLICA', '— No aplica', 'Hay que justificarlo'], ['POR VERIFICAR', '⏳ Por verificar', 'Lo reviso después']] },
      { k: 'justificacion', l: '¿Por qué no aplica?', t: 'area', req: true, si: v => v.estado === 'NO APLICA' },
      { k: 'responsable', l: 'Responsable', t: 'texto' }, { k: 'fecha', l: 'Fecha de verificación', t: 'fecha' }, { k: 'nota', l: 'Nota (opcional)', t: 'area' }
    ], a, async v => {
      const o = { anio: an, codigo: cod, estado: v.estado, justificacion: v.justificacion, evidencia_url: v.evidencia_url, evidencia_ruta: v.evidencia_ruta, responsable: v.responsable, fecha: v.fecha, nota: v.nota };
      await guardar('sgsst_autoeval', o); await cargar(['auto']);
      if (v.estado === 'NO CUMPLE' && !(D.mej || []).some(m => m.ref === cod && m.estado !== 'CERRADA') && confirm('¿Agregar una acción al plan de mejoramiento para ' + cod + '?')) return editarMej({ origen: 'AUTOEVALUACIÓN ' + an, ref: cod, accion: 'Cumplir: ' + e.item }, luego);
      if (luego) luego(); else VISTAS.auto();
    }, { pie: v => archivoPie('AUTO/' + an, 'evidencia_ruta', v.evidencia_ruta || v.evidencia_url, sugH), enlazar: (box, v, re) => { const u = box.querySelector('[data-usar]'); if (u) u.onclick = () => { v.evidencia_url = drive(sg.drive); re(); T('Evidencia enlazada. Revise que de verdad cumpla.'); }; } });
  }
  function editarMej(m, luego) {
    ficha(m && m.id ? 'Acción de mejora' : 'Nueva acción de mejora', [
      { k: 'accion', l: '¿Qué hay que hacer?', t: 'area', req: true }, { k: 'responsable', l: 'Responsable', t: 'texto', def: (D.cfg.responsable && D.cfg.responsable.nombre) || '' },
      { k: 'fecha_limite', l: 'Fecha límite', t: 'fecha' }, { k: 'estado', l: 'Estado', t: 'op', def: 'PENDIENTE', o: [['PENDIENTE', 'Pendiente'], ['EN CURSO', 'En curso'], ['CERRADA', 'Cerrada (hecha)']] },
      { k: 'avance', l: 'Avance (%)', t: 'op', def: 0, o: [[0, '0 %'], [25, '25 %'], [50, '50 %'], [75, '75 %'], [100, '100 %']] }, { k: 'origen', l: 'Origen', t: 'texto' }, { k: 'nota', l: 'Nota', t: 'area' }
    ], m || {}, async v => { await guardar('sgsst_mejoras', v, 'id'); await cargar(['mej']); if (luego) luego(); else ir(VISTA); }, { pie: v => archivoPie('MEJORAS', 'evidencia_ruta', v.evidencia_ruta), borrar: m && m.id ? async v => { await borrar('sgsst_mejoras', v.id); await cargar(['mej']); ir(VISTA); } : null });
  }
  function cargaScript(src) { return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); }); }
  async function pdfAuto(an) {
    T('Armando el PDF…'); if (!window.jspdf) await cargaScript('lib_jspdf.js?v=133');
    const P = puntajes(an), N = P.nivel, d = new window.jspdf.jsPDF({ unit: 'mm', format: 'letter', compress: true }), X = 14, W = 188; let y = 0;
    const encab = () => { d.setFont('helvetica', 'bold').setFontSize(7).setTextColor(120); d.text('USO INSTITUCIONAL', X + W / 2, 6, { align: 'center' }); if (window.AMI_LOGO) try { d.addImage(window.AMI_LOGO, 'PNG', X, 8, 22, 18, 'logo', 'FAST'); } catch (z) {}
      d.setTextColor(24, 50, 44).setFontSize(11); d.text('AMI SALUD I.P.S. S.A.S.', X + W, 13, { align: 'right' }); d.setFont('helvetica', 'normal').setFontSize(8); d.text('NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas · REPS 1704202639-01', X + W, 17.5, { align: 'right' }); y = 32; };
    const pie = () => { const n = d.getNumberOfPages(); for (let k = 1; k <= n; k++) { d.setPage(k); d.setFontSize(7.5).setTextColor(120); d.text('AMI SALUD IPS · Tel. 606 347 0173 · WhatsApp 311 362 0668 · amisaludips.com · Página ' + k + ' de ' + n, X + W / 2, 272, { align: 'center' }); } };
    const hoja = n => { if (y + n > 262) { d.addPage(); encab(); } };
    const txt = (t, s, b, c) => { d.setFont('helvetica', b ? 'bold' : 'normal').setFontSize(s || 9.5).setTextColor(...(c || [24, 50, 44])); d.splitTextToSize(String(t || ''), W).forEach(l => { hoja(s ? s * .45 : 4.4); d.text(l, X, y); y += (s || 9.5) * .45; }); };
    encab(); txt('Autoevaluación de estándares mínimos del SG-SST · vigencia ' + an, 15, true, [15, 111, 92]); y += 1;
    txt('Resolución 0312 de 2019 · Grupo: ' + GTXT() + ' · Generado el ' + fch(hoy()), 9.5); if (grupo() === '7') txt(GRUPO_NOTA, 8.5, false, [122, 75, 0]); y += 2;
    txt('Calificación (tabla de valores, art. 27): ' + P.ofi + ' %  ·  Valoración: ' + N.t, 12, true, N.t === 'ACEPTABLE' ? [19, 163, 127] : N.t === 'CRÍTICO' ? [192, 57, 43] : [180, 120, 0]);
    txt('Cumplimiento real de los ' + grupo() + ' estándares: ' + P.real + ' %. ' + N.que, 9.5); y += 3;
    let ci = ''; (D.est || []).filter(e => aplica(e)).forEach(e => { if (e.ciclo !== ci) { ci = e.ciclo; y += 2; txt(ci, 11.5, true, [15, 111, 92]); } const a = P.A[e.codigo] || {}, st = a.estado || 'POR VERIFICAR'; hoja(12);
      txt(e.codigo + ' · ' + e.item + ' (peso ' + e.peso + ' %)', 9.5, true); txt('Estado: ' + st + (a.responsable ? ' · Responsable: ' + a.responsable : '') + (a.fecha ? ' · ' + fch(a.fecha) : '') + (a.justificacion ? ' · Justificación: ' + a.justificacion : ''), 8.5, false, st === 'CUMPLE' ? [19, 163, 127] : st === 'NO CUMPLE' ? [192, 57, 43] : [110, 120, 118]);
      if (a.evidencia_url || a.evidencia_ruta) txt('Evidencia: ' + (a.evidencia_url || 'archivo en el 360 (' + String(a.evidencia_ruta).split('/').pop() + ')'), 8, false, [74, 95, 90]); y += 1; });
    const M = (D.mej || []); if (M.length) { y += 3; txt('Plan de mejoramiento', 11.5, true, [15, 111, 92]); M.forEach(m => txt('• ' + m.accion + ' · ' + (m.responsable || '') + ' · límite ' + fch(m.fecha_limite) + ' · ' + m.estado + ' (' + (m.avance || 0) + ' %)', 8.5)); }
    y += 14; hoja(20); d.setDrawColor(120); d.line(X, y, X + 70, y); y += 4; txt((D.cfg.responsable && D.cfg.responsable.nombre) || 'Edwin Rivera Pérez', 9, true); txt('Representante legal / responsable del SG-SST', 8.5); if (vigia()) { y += 10; hoja(14); d.line(X, y, X + 70, y); y += 4; txt('Vigía de SST', 9, true); }
    pie(); d.save('Autoevaluacion estandares minimos SG-SST ' + an + '.pdf'); T('✓ PDF descargado');
  }
  /* Historial de reportes */
  VISTAS.hist = async function () {
    await cargar(['his', 'plan', 'cfg']);
    const prog = (D.plan || []).filter(p => /autoevaluación/i.test(p.actividad) && p.fecha_limite);
    let html = '<button class="btn peq" data-nh>+ Registrar un reporte</button>' + (D.his || []).map(h => '<div class="sg-r" style="--c:' + (h.nivel === 'ACEPTABLE' ? COL.verde : h.nivel === 'CRÍTICO' ? COL.rojo : COL.amar) + '" data-h="' + h.id + '"><span class="sg-pill">' + (h.puntaje != null ? h.puntaje + ' % · ' : '') + E(h.nivel || '') + '</span><b>Vigencia ' + h.vigencia + ' · ' + E(h.plataforma || '') + '</b><small>' + fch(h.fecha_reporte) + ' · ' + E(h.grupo || '') + ' · ' + E(h.estado || '') + '</small><small>' + E(h.nota || '') + '</small>' + btnArch(h.soporte_drive || h.soporte_ruta || h.soporte_url, 'Soporte') + '</div>').join('') +
      '<h3 style="margin:16px 0 4px">📅 Próximos reportes programados</h3>' + prog.map(p => '<div class="sg-r" style="--c:' + (dias(p.fecha_limite) < 0 ? COL.rojo : COL.azul) + '"><span class="sg-pill">' + E(p.estado) + '</span><b>' + E(p.actividad) + '</b><small>Límite ' + fch(p.fecha_limite) + ' · alertas desde ' + fch(p.alerta_desde) + ' · ' + E(p.responsable || '') + '</small><small>' + E(p.nota || '') + '</small></div>').join('');
    const s = sec(); s.innerHTML = marco('🗂 Historial de autoevaluaciones y reportes', html, '<button class="btn sec peq" data-ir="auto">Autoevaluación</button>'); enlazar(s);
    const ed = h => ficha('Reporte de autoevaluación', [{ k: 'vigencia', l: 'Vigencia evaluada (año)', t: 'num', req: true }, { k: 'plataforma', l: 'Dónde se reportó', t: 'op', o: [['MinTrabajo (plataforma SGRL)', 'MinTrabajo (plataforma SGRL)'], ['ARL SURA (autoevaluación en línea)', 'ARL SURA']] }, { k: 'fecha_reporte', l: 'Fecha del reporte', t: 'fecha' }, { k: 'radicado', l: 'Número de radicado', t: 'texto', ay: 'El que da la plataforma del Ministerio, p. ej. REME-SGSST-…' }, { k: 'responsable_sst', l: 'Responsable del SG-SST que figura en el reporte', t: 'texto' }, { k: 'trabajadores', l: 'Número de trabajadores reportados', t: 'num' }, { k: 'puntaje', l: 'Puntaje (%)', t: 'num' }, { k: 'nivel', l: 'Valoración', t: 'op', o: [['ACEPTABLE', 'Aceptable'], ['MODERADAMENTE ACEPTABLE', 'Moderadamente aceptable'], ['CRÍTICO', 'Crítico']] }, { k: 'grupo', l: 'Grupo de estándares usado', t: 'texto', def: GTXT() }, { k: 'estado', l: 'Estado', t: 'op', def: 'REPORTADO', o: [['REPORTADO', 'Reportado'], ['SOPORTE POR UBICAR', 'Reportado, soporte por ubicar'], ['PENDIENTE', 'Pendiente']] }, { k: 'nota', l: 'Nota', t: 'area' }], h || {}, async v => { await guardar('sgsst_historial', v, 'id'); VISTAS.hist(); }, { pie: v => archivoPie('REPORTES', 'soporte_ruta', v.soporte_ruta || v.soporte_drive) });
    s.querySelector('[data-nh]').onclick = () => ed(null);
    s.querySelectorAll('[data-h]').forEach(b => b.onclick = () => ed((D.his || []).find(h => h.id == b.dataset.h)));
  };

  /* ===== 3. PLAN ANUAL ===== */
  VISTAS.plan = async function () {
    await cargar(['plan', 'cfg']);
    const an = SUB.anioPlan || (Number(hoy().slice(5, 7)) >= 11 ? Number(hoy().slice(0, 4)) + 1 : Number(hoy().slice(0, 4)));
    const L = (D.plan || []).filter(p => p.anio === an), ej = L.filter(p => p.estado === 'EJECUTADA').length, tot = L.filter(p => p.estado !== 'CANCELADA').length, pct = tot ? Math.round(100 * ej / tot) : 0;
    let html = '<div class="sg-kpi"><div><b>' + pct + '%</b><small>Ejecución (' + ej + ' de ' + tot + ')</small></div><div><b>' + L.filter(p => /sugerencia/i.test(p.origen || '')).length + '</b><small>Sugeridas por revisar</small></div></div>' +
      '<div class="sg-f"><select id="sgAnP" style="border-radius:20px;padding:6px 10px;border:1.5px solid #cfe0db">' + [an - 1, an, an + 1].map(y => '<option' + (y === an ? ' selected' : '') + '>' + y + '</option>').join('') + '</select><button data-np>+ Nueva actividad</button></div>' +
      '<p class="muted" style="font-size:12.5px">El plan debe tener objetivos, metas, responsables, recursos y cronograma, y lo firman el empleador y el responsable (Decreto 1072, art. 2.2.4.6.8; Res. 0312, estándar 8).</p>';
    for (let m = 1; m <= 12; m++) { const X = L.filter(p => p.mes === m); if (!X.length) continue; html += '<h3 style="margin:12px 0 4px">' + MESES[m - 1] + '</h3>' + X.map(p => { const c = p.estado === 'EJECUTADA' ? COL.verde : p.estado === 'CANCELADA' ? COL.gris : (p.fecha_limite && dias(p.fecha_limite) < 0) || (an === Number(hoy().slice(0, 4)) && m < Number(hoy().slice(5, 7))) ? COL.rojo : COL.amar; return '<div class="sg-r" style="--c:' + c + '" data-p="' + p.id + '"><span class="sg-pill">' + E(p.estado) + ' · ' + (p.avance || 0) + '%</span><b>' + E(p.actividad) + '</b><small>' + E(p.responsable || '') + (p.recursos ? ' · ' + E(p.recursos) : '') + (p.fecha_limite ? ' · límite ' + fch(p.fecha_limite) : '') + (p.origen ? ' · ' + E(p.origen) : '') + '</small></div>'; }).join(''); }
    const s = sec(); s.innerHTML = marco('🗓️ Plan anual de trabajo ' + an, html); enlazar(s);
    $('sgAnP').onchange = e => { SUB.anioPlan = Number(e.target.value); VISTAS.plan(); };
    const ed = p => ficha('Actividad del plan', [{ k: 'actividad', l: 'Actividad', t: 'area', req: true }, { k: 'mes', l: 'Mes', t: 'lista', req: true, o: MESES.map((x, i) => [i + 1, x]) }, { k: 'responsable', l: 'Responsable', t: 'texto', def: (D.cfg.responsable && D.cfg.responsable.nombre) || '' }, { k: 'recursos', l: 'Recursos (dinero, personas, ARL…)', t: 'texto' }, { k: 'objetivo', l: 'Objetivo o meta', t: 'texto' },
      { k: 'estado', l: 'Estado', t: 'op', def: 'PROGRAMADA', o: [['PROGRAMADA', 'Programada'], ['EN CURSO', 'En curso'], ['EJECUTADA', '✔ Ejecutada'], ['CANCELADA', 'Cancelada']] }, { k: 'avance', l: 'Avance', t: 'op', def: 0, o: [[0, '0 %'], [25, '25 %'], [50, '50 %'], [75, '75 %'], [100, '100 %']] }, { k: 'fecha_real', l: 'Fecha en que se hizo', t: 'fecha', si: v => v.estado === 'EJECUTADA' }, { k: 'fecha_limite', l: 'Fecha límite (si tiene)', t: 'fecha' }, { k: 'nota', l: 'Nota', t: 'area' }],
      Object.assign({ anio: an }, p || {}), async v => { v.anio = an; v.mes = Number(v.mes); if (v.estado === 'EJECUTADA') v.avance = 100; if (/sugerencia/i.test(v.origen || '')) v.origen = 'Sugerencia revisada'; await guardar('sgsst_plan', v, 'id'); VISTAS.plan(); }, { pie: v => archivoPie('PLAN/' + an, 'evidencia_ruta', v.evidencia_ruta), borrar: p && p.id ? async v => { await borrar('sgsst_plan', v.id); VISTAS.plan(); } : null });
    s.querySelector('[data-np]').onclick = () => ed(null);
    s.querySelectorAll('[data-p]').forEach(b => b.onclick = () => ed((D.plan || []).find(p => p.id == b.dataset.p)));
  };

  /* ===== 4. MATRIZ DE PELIGROS (GTC 45) ===== */
  VISTAS.peligros = async function () {
    await cargar(['pel', 'pcat']);
    const sedes = [...new Set((D.pel || []).map(p => p.sede).filter(Boolean))], fs = SUB.pSede || '', fe = SUB.pEst || '', fn = SUB.pNiv || '';
    let L = (D.pel || []).filter(p => (!fs || p.sede === fs) && (!fe || p.estado === fe)).map(p => Object.assign({ v: valora(p) }, p));
    if (fn) L = L.filter(p => p.v.niv === fn);
    L.sort((a, b) => b.v.nr - a.v.nr);
    const cnt = n => (D.pel || []).filter(p => (!fs || p.sede === fs) && valora(p).niv === n).length;
    let html = '<div class="sg-kpi">' + [['I', COL.rojo], ['II', '#e8742a'], ['III', COL.amar], ['IV', COL.verde]].map(x => '<div style="border-left:6px solid ' + x[1] + ';cursor:pointer" data-niv="' + x[0] + '"><b>' + cnt(x[0]) + '</b><small>Nivel de riesgo ' + x[0] + '</small></div>').join('') + '</div>' +
      '<div class="sg-f"><select id="sgPS" style="border-radius:20px;padding:6px 10px;border:1.5px solid #cfe0db"><option value="">Todas las sedes</option>' + sedes.map(x => '<option' + (x === fs ? ' selected' : '') + '>' + E(x) + '</option>').join('') + '</select>' +
      [['', 'Todos'], ['BORRADOR', 'Borrador (revisar)'], ['REVISADO', 'Revisados']].map(x => '<button data-pe="' + x[0] + '"' + (fe === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + (fn ? '<button data-niv="" class="on">Nivel ' + fn + ' ✕</button>' : '') + '<button data-npel>+ Nuevo peligro</button></div>' +
      '<p class="muted" style="font-size:12.5px">GTC 45: NP = ND × NE; NR = NP × NC. El módulo recalcula todo; en lo importado de 2024 se indica cuando la matriz original tenía mal el nivel.</p>' +
      L.slice(0, 300).map(p => '<div class="sg-r" style="--c:' + p.v.c + '" data-pel="' + p.id + '"><span class="sg-pill">' + (p.v.nr ? 'NR ' + p.v.nr + ' · ' : '') + p.v.niv + '</span><b>' + E(p.clasificacion || '') + ' · ' + E(p.peligro) + '</b><small>' + E(p.sede || '') + ' · ' + E(p.area || '') + (p.actividad ? ' · ' + E(String(p.actividad).slice(0, 90)) : '') + '</small><small>' + E(p.v.acep) + ' · ' + (p.estado === 'BORRADOR' ? '📝 Borrador, revisar' : '✔ Revisado') + (/OJO/.test(p.nota_original || '') ? ' · ⚠️ la matriz 2024 tenía otro nivel' : '') + '</small></div>').join('');
    const s = sec(); s.innerHTML = marco('⚠️ Matriz de peligros (GTC 45)', html); enlazar(s);
    $('sgPS').onchange = e => { SUB.pSede = e.target.value; VISTAS.peligros(); };
    s.querySelectorAll('[data-pe]').forEach(b => b.onclick = () => { SUB.pEst = b.dataset.pe; VISTAS.peligros(); });
    s.querySelectorAll('[data-niv]').forEach(b => b.onclick = () => { SUB.pNiv = b.dataset.niv; VISTAS.peligros(); });
    s.querySelector('[data-npel]').onclick = () => editarPel(null);
    s.querySelectorAll('[data-pel]').forEach(b => b.onclick = () => editarPel((D.pel || []).find(p => p.id == b.dataset.pel)));
  };
  function editarPel(p) {
    const CL = ['Biológico', 'Físico', 'Químico', 'Psicosocial', 'Biomecánico', 'Condiciones de seguridad', 'Fenómenos naturales'], sedes = [...new Set((D.pel || []).map(x => x.sede).filter(Boolean))];
    ficha(p ? 'Peligro' : 'Nuevo peligro', [
      { k: 'sede', l: 'Sede', t: 'op', o: sedes.concat(['Todas las sedes']).filter((x, i, a) => a.indexOf(x) === i).map(x => [x, x]) },
      { k: 'area', l: 'Área o proceso', t: 'texto', req: true }, { k: 'cargo', l: 'Cargos expuestos', t: 'texto' }, { k: 'actividad', l: 'Actividad o tarea', t: 'area' },
      { k: 'clasificacion', l: 'Clasificación del peligro', t: 'op', req: true, o: CL.map(x => [x, x]) },
      { k: 'peligro', l: 'Peligro', t: 'op', req: true, o: [], ay: 'Escoja del catálogo de la GTC 45 o escriba otro abajo.' },
      { k: 'efectos', l: 'Efectos posibles en la salud', t: 'area' }, { k: 'fuente', l: 'Fuente que lo genera', t: 'texto' },
      { k: 'ctrl_fuente', l: 'Controles que ya existen · en la fuente', t: 'texto' }, { k: 'ctrl_medio', l: 'Controles que ya existen · en el medio', t: 'texto' }, { k: 'ctrl_individuo', l: 'Controles que ya existen · en la persona (EPP, capacitación)', t: 'texto' },
      { k: 'nd', l: 'Nivel de deficiencia (ND)', t: 'op', req: true, o: GTC.ND, ay: '¿Qué tan bien controlado está el peligro hoy?' }, { k: 'ne', l: 'Nivel de exposición (NE)', t: 'op', req: true, o: GTC.NE, ay: '¿Cada cuánto se expone la persona?' }, { k: 'nc', l: 'Nivel de consecuencia (NC)', t: 'op', req: true, o: GTC.NC, ay: '¿Qué es lo peor que razonablemente podría pasar?' },
      { k: 'expuestos', l: 'Número de expuestos', t: 'num' },
      { k: 'eliminacion', l: 'Medidas propuestas · eliminación', t: 'texto' }, { k: 'sustitucion', l: 'Medidas propuestas · sustitución', t: 'texto' }, { k: 'ingenieria', l: 'Medidas propuestas · controles de ingeniería', t: 'texto' }, { k: 'administrativo', l: 'Medidas propuestas · administrativas (señalización, procedimientos, capacitación)', t: 'area' }, { k: 'epp', l: 'Medidas propuestas · EPP', t: 'texto' },
      { k: 'estado', l: '¿Ya lo revisó?', t: 'op', def: 'BORRADOR', o: [['REVISADO', '✔ Sí, queda revisado'], ['BORRADOR', '📝 Todavía es borrador']] }
    ], p || { estado: 'BORRADOR' }, async v => { await guardar('sgsst_peligros', v, 'id'); await cargar(['pel']); VISTAS.peligros(); }, {
      pie: v => { const r = valora(v); return '<div style="margin-top:12px;padding:12px;border-radius:12px;background:' + r.c + '22;border:2px solid ' + r.c + '"><b>Resultado:</b> NP ' + r.np + (r.npI ? ' (' + r.npI + ')' : '') + ' · NR ' + r.nr + ' · Nivel ' + r.niv + '<br>' + E(r.interp) + ' · <b>' + E(r.acep) + '</b></div>' + (v.nota_original ? '<p class="muted" style="font-size:12px">' + E(v.nota_original) + '</p>' : '') + (v.origen ? '<p class="muted" style="font-size:12px">Origen: ' + E(v.origen) + '</p>' : ''); },
      enlazar: (box, v, re) => { const g = box.querySelector('[data-op="peligro"]'); if (!g) return; const cat = (D.pcat || []).filter(c => c.clasificacion === v.clasificacion);
        g.innerHTML = cat.map(c => '<button type="button" data-d="' + E(c.descripcion) + '" data-ef="' + E(c.efectos || '') + '"' + (v.peligro === c.descripcion ? ' class="on"' : '') + '>' + E(c.descripcion) + '<small>' + E(c.efectos || '') + '</small></button>').join('') + '<input placeholder="Otro: escríbalo aquí" value="' + E(cat.some(c => c.descripcion === v.peligro) ? '' : (v.peligro || '')) + '" data-otro>';
        g.querySelectorAll('button').forEach(b => b.onclick = () => { v.peligro = b.dataset.d; if (!v.efectos) v.efectos = b.dataset.ef; const s = box.querySelector('[data-sig]'); s ? s.click() : re(); });
        const o = g.querySelector('[data-otro]'); o.oninput = () => { v.peligro = o.value || null; }; },
      borrar: p ? async v => { await borrar('sgsst_peligros', v.id); await cargar(['pel']); VISTAS.peligros(); } : null
    });
  }

  /* ===== 5. MATRIZ LEGAL ===== */
  const PERFIL = [['mas10', '¿Tiene 10 o más trabajadores (contando contratistas)?'], ['salud', '¿Presta servicios de salud (IPS)?'], ['residuos', '¿Genera residuos peligrosos de atención en salud?'], ['quimicos', '¿Usa sustancias químicas (reactivos, desinfectantes)?'], ['alturas', '¿Alguien trabaja a más de 1,5 m de altura (techos, letreros)?'], ['vehiculos', '¿Tiene vehículos propios o conductores en misión?'], ['rayosx', '¿Tiene equipos de rayos X?'], ['casa', '¿Alguien trabaja desde la casa?']];
  VISTAS.legal = async function () {
    await cargar(['nor', 'cfg']);
    const pf = Object.assign({}, D.cfg.perfil || {}), aplica = n => n.perfil === 'base' || pf[n.perfil] === true;
    const L = (D.nor || []).slice().sort((a, b) => (aplica(b) ? 1 : 0) - (aplica(a) ? 1 : 0) || a.orden - b.orden), ap = L.filter(aplica), ok = ap.filter(n => n.estado === 'CUMPLE').length;
    let html = '<div class="sg-kpi"><div><b>' + ap.length + '</b><small>Normas que le aplican</small></div><div><b>' + (ap.length ? Math.round(100 * ok / ap.length) : 0) + '%</b><small>Con cumplimiento verificado</small></div></div>' +
      '<div class="card"><b>Preguntas de perfil</b> <small class="muted">(marcan qué normas le aplican; las demás quedan en gris)</small>' + PERFIL.map(x => '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0"><span style="flex:1;min-width:220px;font-size:14px">' + x[1] + '</span><span class="sg-f" style="margin:0"><button data-pf="' + x[0] + '" data-v="1"' + (pf[x[0]] === true ? ' class="on"' : '') + '>Sí</button><button data-pf="' + x[0] + '" data-v="0"' + (pf[x[0]] === false ? ' class="on"' : '') + '>No</button></span></div>').join('') + '</div>' +
      L.map(n => { const a = aplica(n), c = !a ? COL.gris : { CUMPLE: COL.verde, 'NO CUMPLE': COL.rojo, PARCIAL: COL.amar }[n.estado] || COL.amar; return '<div class="sg-r' + (a ? '' : ' gris') + '" style="--c:' + c + '" data-n="' + n.id + '"><span class="sg-pill">' + (a ? E(n.estado || 'POR VERIFICAR') : 'NO APLICA') + '</span><b>' + E(n.norma) + (n.anio ? ' de ' + n.anio : '') + ' · ' + E(n.tema || '') + '</b><small>' + E(n.articulo || '') + ' · ' + E(n.exige || '') + '</small><small>Evidencia: ' + E(n.evidencia || '') + ' · ' + E(n.vigencia || '') + (n.url ? ' · <a href="' + E(n.url) + '" target="_blank" rel="noopener">norma ↗</a>' : '') + '</small>' + btnArch(n.evid_ruta || n.evid_url, 'Evidencia') + '</div>'; }).join('');
    const s = sec(); s.innerHTML = marco('⚖️ Matriz legal', html, '<button class="btn sec peq" data-nn>+ Norma</button>'); enlazar(s);
    s.querySelectorAll('[data-pf]').forEach(b => b.onclick = async () => { pf[b.dataset.pf] = b.dataset.v === '1'; try { await guardar('sgsst_config', { clave: 'perfil', valor: pf }); await cargar(['cfg']); VISTAS.legal(); } catch (e) { T(e.message); } });
    const ed = n => ficha(n ? n.norma : 'Nueva norma', (n ? [] : [{ k: 'norma', l: 'Norma', t: 'texto', req: true }, { k: 'anio', l: 'Año', t: 'num' }, { k: 'articulo', l: 'Artículos', t: 'texto' }, { k: 'tema', l: 'Tema', t: 'texto' }, { k: 'exige', l: 'Qué exige', t: 'area' }, { k: 'evidencia', l: 'Cómo se evidencia', t: 'texto' }]).concat([
      { k: 'estado', l: '¿Cumple?', t: 'op', ay: n ? n.exige : '', o: [['CUMPLE', '✔ Cumple'], ['PARCIAL', '◐ Parcial'], ['NO CUMPLE', '✖ No cumple'], ['POR VERIFICAR', '⏳ Por verificar']] }, { k: 'revisado', l: 'Fecha de revisión', t: 'fecha', def: hoy() }, { k: 'evid_url', l: 'Enlace de la evidencia (opcional)', t: 'texto' }, { k: 'nota', l: 'Nota', t: 'area' }]),
      n || { perfil: 'base' }, async v => { await guardar('sgsst_normas', v, 'id'); VISTAS.legal(); }, { pie: v => archivoPie('LEGAL', 'evid_ruta', v.evid_ruta) });
    s.querySelector('[data-nn]').onclick = () => ed(null);
    s.querySelectorAll('[data-n]').forEach(b => b.onclick = e => { if (e.target.tagName === 'A') return; ed((D.nor || []).find(n => n.id == b.dataset.n)); });
  };

  /* ===== 6. ACCIDENTES, INCIDENTES Y AUSENTISMO ===== */
  const nomPer = id => { const p = (D.th || []).find(x => x.id == id); return p ? p.nombre : ''; };
  VISTAS.eventos = async function () {
    await cargar(['ev', 'aus', 'th', 'fes', 'mej']);
    const t = SUB.evTab || 'ev';
    let html = '<div class="sg-f">' + [['ev', '🚑 Accidentes, incidentes y EL'], ['aus', '🛌 Ausentismo']].map(x => '<button data-et="' + x[0] + '"' + (t === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>';
    if (t === 'ev') {
      html += '<button class="btn" data-nev style="width:100%;padding:16px;font-size:17px">🚨 Reportar un accidente, incidente o enfermedad laboral</button>' +
        '<p class="muted" style="font-size:12.5px">FURAT/FUREL a la ARL y la EPS dentro de 2 días hábiles (Decreto 1295/94 art. 62; graves y mortales también a MinTrabajo). Investigación dentro de los 15 días siguientes con el COPASST (Res. 1401/2007). Los días se cuentan descontando fines de semana y festivos de Colombia.</p>' +
        (D.ev || []).map(e => { const lf = habiles(String(e.fecha).slice(0, 10), 2), li = sumaDias(String(e.fecha).slice(0, 10), 15); const furat = e.tipo === 'INCIDENTE' ? '' : e.furat_fecha ? '✔ FURAT ' + fch(e.furat_fecha) : (dias(lf) < 0 ? '⛔ FURAT vencido (' + fch(lf) + ')' : '⏳ FURAT hasta ' + fch(lf) + ' (' + dias(lf) + ' d)'); const inv = e.invest_fecha ? '✔ Investigado ' + fch(e.invest_fecha) : (dias(li) < 0 ? '⛔ Investigación vencida (' + fch(li) + ')' : '⏳ Investigar hasta ' + fch(li)); const c = e.estado === 'CERRADO' ? COL.verde : /⛔/.test(furat + inv) ? COL.rojo : COL.amar;
          return '<div class="sg-r" style="--c:' + c + '" data-ev="' + e.id + '"><span class="sg-pill">' + E(e.estado) + '</span><b>' + E(e.tipo) + ' · ' + fch(e.fecha) + ' · ' + E(e.persona || nomPer(e.persona_id)) + '</b><small>' + E(String(e.descripcion || '').slice(0, 140)) + '</small><small>' + furat + ' · ' + inv + (e.dias_incap ? ' · ' + e.dias_incap + ' días de incapacidad' : '') + '</small><button class="sg-mini" data-inv="' + e.id + '">🔎 Investigación</button>' + btnArch(e.archivo_ruta, 'Soporte') + '</div>'; }).join('');
    } else {
      html += '<button class="btn" data-naus>+ Registrar una ausencia</button><p class="muted" style="font-size:12.5px">Con esto se calculan la severidad y el ausentismo por causa médica.</p>' +
        (D.aus || []).map(a => '<div class="sg-r" style="--c:' + ({ AT: COL.rojo, EL: '#e8742a', EC: COL.amar }[a.causa] || COL.gris) + '" data-aus="' + a.id + '"><span class="sg-pill">' + a.dias + ' día(s)</span><b>' + E(a.persona || nomPer(a.persona_id)) + ' · ' + ({ AT: 'Accidente de trabajo', EL: 'Enfermedad laboral', EC: 'Enfermedad común', OTRA: 'Otra causa' }[a.causa] || a.causa) + '</b><small>' + fch(a.desde) + (a.hasta ? ' a ' + fch(a.hasta) : '') + (a.nota ? ' · ' + E(a.nota) : '') + '</small></div>').join('');
    }
    const s = sec(); s.innerHTML = marco('🚑 Accidentes, incidentes y ausentismo', html); enlazar(s);
    s.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { SUB.evTab = b.dataset.et; VISTAS.eventos(); });
    const perOps = (D.th || []).map(p => [p.id, p.nombre + (p.cargo ? ' · ' + p.cargo : '')]);
    if (s.querySelector('[data-nev]')) s.querySelector('[data-nev]').onclick = () => editarEv(null, perOps);
    s.querySelectorAll('[data-ev]').forEach(b => b.onclick = e => { if (e.target.closest('[data-inv]') || e.target.closest('[data-abrir]')) return; editarEv((D.ev || []).find(x => x.id == b.dataset.ev), perOps); });
    s.querySelectorAll('[data-inv]').forEach(b => b.onclick = e => { e.stopPropagation(); investigar((D.ev || []).find(x => x.id == b.dataset.inv)); });
    const edA = a => ficha('Ausencia', [{ k: 'persona_id', l: '¿Quién?', t: 'lista', req: true, o: perOps }, { k: 'causa', l: 'Causa', t: 'op', req: true, o: [['AT', 'Accidente de trabajo'], ['EL', 'Enfermedad laboral'], ['EC', 'Enfermedad común (incapacidad)'], ['OTRA', 'Otra (permiso, calamidad)']] }, { k: 'desde', l: 'Desde', t: 'fecha', req: true, def: hoy() }, { k: 'hasta', l: 'Hasta', t: 'fecha' }, { k: 'dias', l: 'Días de ausencia', t: 'num', req: true, def: v => v.desde && v.hasta ? Math.round((new Date(v.hasta) - new Date(v.desde)) / 864e5) + 1 : 1 }, { k: 'nota', l: 'Nota', t: 'texto' }],
      a || {}, async v => { v.persona_id = Number(v.persona_id); v.persona = nomPer(v.persona_id); await guardar('sgsst_ausentismo', v, 'id'); await cargar(['aus']); VISTAS.eventos(); }, { borrar: a ? async v => { await borrar('sgsst_ausentismo', v.id); await cargar(['aus']); VISTAS.eventos(); } : null });
    if (s.querySelector('[data-naus]')) s.querySelector('[data-naus]').onclick = () => edA(null);
    s.querySelectorAll('[data-aus]').forEach(b => b.onclick = () => edA((D.aus || []).find(x => x.id == b.dataset.aus)));
  };
  function editarEv(e, perOps) {
    ficha(e ? 'Evento' : 'Reporte rápido', [
      { k: 'tipo', l: '¿Qué pasó?', t: 'op', req: true, o: [['ACCIDENTE', '🚑 Accidente de trabajo', 'Hubo lesión'], ['INCIDENTE', '⚠️ Incidente (casi accidente)', 'No hubo lesión'], ['ENFERMEDAD LABORAL', '🩺 Enfermedad laboral', 'Diagnosticada o calificada']] },
      { k: 'persona_id', l: '¿A quién le pasó?', t: 'lista', o: perOps }, { k: 'fecha', l: '¿Cuándo?', t: 'fecha', req: true, def: hoy() }, { k: 'hora', l: 'Hora (aprox.)', t: 'texto', si: v => v.tipo !== 'ENFERMEDAD LABORAL' },
      { k: 'lugar', l: '¿Dónde?', t: 'texto', si: v => v.tipo !== 'ENFERMEDAD LABORAL' }, { k: 'descripcion', l: 'Cuente qué pasó', t: 'area', req: true },
      { k: 'lesion', l: 'Tipo de lesión o diagnóstico', t: 'texto', si: v => v.tipo !== 'INCIDENTE' }, { k: 'parte_cuerpo', l: 'Parte del cuerpo', t: 'texto', si: v => v.tipo === 'ACCIDENTE' }, { k: 'agente', l: 'Con qué (agente: aguja, piso mojado, caja…)', t: 'texto' },
      { k: 'dias_incap', l: 'Días de incapacidad', t: 'num', def: 0, si: v => v.tipo !== 'INCIDENTE' }, { k: 'grave', l: '¿Es grave (fractura, amputación, pérdida de un sentido…)?', t: 'si', def: false, si: v => v.tipo === 'ACCIDENTE' }, { k: 'mortal', l: '¿Fue mortal?', t: 'si', def: false, si: v => v.tipo === 'ACCIDENTE' },
      { k: 'dias_cargados', l: 'Días cargados (solo si hubo muerte o incapacidad permanente)', t: 'num', def: 0, si: v => v.tipo === 'ACCIDENTE' && (v.grave || v.mortal) },
      { k: 'el_nueva', l: '¿Es un caso nuevo este año?', t: 'si', def: true, si: v => v.tipo === 'ENFERMEDAD LABORAL' },
      { k: 'furat_fecha', l: 'Fecha en que se envió el FURAT/FUREL a la ARL', t: 'fecha', si: v => v.tipo !== 'INCIDENTE', ay: 'Déjela vacía si todavía no se ha enviado: el tablero le avisa.' }, { k: 'furat_numero', l: 'Número de radicado del FURAT/FUREL', t: 'texto', si: v => v.tipo !== 'INCIDENTE' },
      { k: 'mintrabajo_fecha', l: 'Fecha del reporte a MinTrabajo (graves y mortales)', t: 'fecha', si: v => v.grave || v.mortal },
      { k: 'estado', l: 'Estado', t: 'op', def: 'ABIERTO', o: [['ABIERTO', 'Abierto'], ['EN INVESTIGACIÓN', 'En investigación'], ['CERRADO', 'Cerrado']] }
    ], e || {}, async v => { v.persona_id = v.persona_id ? Number(v.persona_id) : null; v.persona = nomPer(v.persona_id) || v.persona; const r = await guardar('sgsst_eventos', v, 'id'); await cargar(['ev']);
      if (!e && v.tipo !== 'INCIDENTE') T('Plazo del FURAT/FUREL: ' + fch(habiles(v.fecha, 2)) + ' (2 días hábiles).', 7000);
      if (!e && v.dias_incap > 0 && confirm('¿Registrar también los ' + v.dias_incap + ' días de incapacidad en el ausentismo?')) await guardar('sgsst_ausentismo', { persona_id: v.persona_id, persona: v.persona, desde: v.fecha, dias: v.dias_incap, causa: v.tipo === 'ACCIDENTE' ? 'AT' : 'EL', evento_id: r.id });
      await cargar(['aus']); VISTAS.eventos(); }, { pie: v => archivoPie('EVENTOS', 'archivo_ruta', v.archivo_ruta) + (v.fecha && v.tipo && v.tipo !== 'INCIDENTE' ? '<p class="aviso nar" style="font-size:13px">FURAT/FUREL a más tardar el <b>' + fch(habiles(v.fecha, 2)) + '</b>; investigación a más tardar el <b>' + fch(sumaDias(v.fecha, 15)) + '</b>.</p>' : ''), borrar: e ? async v => { await borrar('sgsst_eventos', v.id); await cargar(['ev']); VISTAS.eventos(); } : null });
  }
  function investigar(e) {
    ficha('Investigación (Res. 1401 de 2007) · ' + e.tipo + ' del ' + fch(e.fecha), [
      { k: 'invest_equipo', l: 'Equipo investigador', t: 'area', ay: 'Jefe inmediato, un representante del COPASST y el responsable del SG-SST (y un profesional con licencia en SST si fue grave o mortal).' },
      { k: 'causas_inmediatas', l: 'Causas inmediatas', t: 'area', ay: 'Actos inseguros (lo que hizo la persona) y condiciones inseguras (cómo estaba el sitio, el equipo).' },
      { k: 'causas_basicas', l: 'Causas básicas', t: 'area', ay: 'Factores personales (falta de conocimiento, cansancio…) y factores del trabajo (falta de procedimiento, de mantenimiento, de supervisión…).' },
      { k: 'lecciones', l: 'Lecciones aprendidas', t: 'area' }, { k: 'acciones', l: 'Plan de acción (una acción por renglón)', t: 'area', ay: 'Cada renglón se crea como acción en el plan de mejoramiento.' },
      { k: 'invest_fecha', l: 'Fecha en que se terminó la investigación', t: 'fecha', def: hoy() }
    ], e, async v => { const acc = String(v.acciones || '').split('\n').map(x => x.trim()).filter(Boolean); delete v.acciones; v.estado = v.invest_fecha ? (v.estado === 'CERRADO' ? 'CERRADO' : 'EN INVESTIGACIÓN') : v.estado; await guardar('sgsst_eventos', v, 'id');
      for (const a of acc) await guardar('sgsst_mejoras', { origen: 'INVESTIGACIÓN', ref: 'Evento ' + e.id + ' (' + e.fecha + ')', accion: a, responsable: (D.cfg.responsable && D.cfg.responsable.nombre) || '', fecha_limite: sumaDias(hoy(), 30), estado: 'PENDIENTE' });
      await cargar(['ev', 'mej']); VISTAS.eventos(); }, { todo: true, pie: v => archivoPie('EVENTOS', 'archivo_ruta', v.archivo_ruta) });
  }

  /* ===== 7. INDICADORES ===== */
  VISTAS.indic = async function () {
    await cargar(['ev', 'aus', 'mes', 'cfg', 'th', 'fes', 'ind']);
    const y = SUB.anioInd || Number(hoy().slice(0, 4)), A = indicadoresAnio(y);
    let html = '<div class="sg-f"><select id="sgAnI" style="border-radius:20px;padding:6px 10px;border:1.5px solid #cfe0db">' + [y - 1, y, y + 1].map(x => '<option' + (x === y ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
      '<div style="overflow:auto"><table class="sg-tabla"><tr><th>Mes</th><th>Trabajadores</th><th>AT</th><th>Frecuencia</th><th>Días incap. AT + cargados</th><th>Severidad</th><th>Días ausencia médica</th><th>Días programados</th><th>Ausentismo %</th><th></th></tr>';
    for (let m = 1; m <= 12; m++) { const per = y + '-' + String(m).padStart(2, '0'), I = indicadoresMes(per); html += '<tr><td>' + MESES[m - 1] + '</td><td>' + I.tr + '</td><td>' + I.at + '</td><td><b>' + I.frec + '</b></td><td>' + (I.diasAT + I.carg) + '</td><td><b>' + I.sev + '</b></td><td>' + I.ausMed + '</td><td>' + I.dp + '</td><td><b>' + I.aus + '</b></td><td><button class="sg-mini" data-mes="' + per + '">✏️</button></td></tr>'; }
    html += '</table></div><div class="sg-kpi" style="margin-top:12px"><div><b>' + A.mort + '%</b><small>Proporción de AT mortales ' + y + ' (' + A.at + ' AT)</small></div><div><b>' + A.prev + '</b><small>Prevalencia de EL por 100.000 (' + A.el + ' casos)</small></div><div><b>' + A.inc + '</b><small>Incidencia de EL por 100.000 (' + A.nuevos + ' nuevos)</small></div><div><b>' + A.prom + '</b><small>Promedio de trabajadores</small></div></div>' +
      '<h3 style="margin:14px 0 4px">Fichas (Res. 0312, art. 30)</h3>' + (D.ind || []).map(i => '<div class="sg-r" style="--c:#2e6fbd;cursor:default"><b>' + E(i.nombre) + ' · ' + E(i.periodicidad) + '</b><small>' + E(i.formula) + '</small><small>' + E(i.interpretacion) + '</small></div>').join('') +
      '<p class="muted" style="font-size:12.5px">Los trabajadores del mes salen de lo que usted registre con ✏️ o, si no, del total de la empresa (' + ((D.cfg.empresa && D.cfg.empresa.trabajadores) || (D.th || []).length) + '). Los días programados se calculan con los días hábiles (lunes a sábado, sin festivos) × trabajadores, si no los escribe.</p>';
    const s = sec(); s.innerHTML = marco('📊 Indicadores del SG-SST', html); enlazar(s);
    $('sgAnI').onchange = e => { SUB.anioInd = Number(e.target.value); VISTAS.indic(); };
    s.querySelectorAll('[data-mes]').forEach(b => b.onclick = () => { const per = b.dataset.mes, m = (D.mes || []).find(x => x.periodo === per) || { periodo: per };
      ficha('Datos de ' + MESES[Number(per.slice(5)) - 1] + ' ' + per.slice(0, 4), [{ k: 'trabajadores', l: 'Número de trabajadores del mes (incluya contratistas)', t: 'num', def: trabajadoresMes(per) }, { k: 'dias_prog', l: 'Días de trabajo programados del mes (opcional)', t: 'num', ay: 'Días hábiles × trabajadores. Si lo deja vacío se calcula solo.' }, { k: 'nota', l: 'Nota', t: 'texto' }], m, async v => { v.periodo = per; await guardar('sgsst_mes', v); await cargar(['mes']); VISTAS.indic(); }, { todo: true }); });
  };

  /* ===== 8. PERSONAS ===== */
  const VAC = [['hepb', 'Hepatitis B', 'Esquema completo (3 dosis) y títulos de anticuerpos'], ['influenza', 'Influenza', 'Una dosis cada año'], ['td', 'Tétanos-difteria (Td)', 'Refuerzo cada 10 años'], ['srp', 'Sarampión-rubéola', 'Una dosis si no es inmune'], ['varicela', 'Varicela', 'Si no es inmune'], ['covid', 'COVID-19', 'Según el lineamiento vigente']];
  function semPersona(p) {
    const x = (D.per || []).find(y => y.persona_id === p.id) || {}, ult = x.ex_periodico || x.ex_ingreso, pr = ult ? sumaMeses(ult, x.ex_periodicidad_meses || 24) : null, v = x.vacunas || {};
    const ex = !ult ? ['rojo', 'Sin examen'] : dias(pr) < 0 ? ['rojo', 'Examen vencido'] : dias(pr) <= 30 ? ['amar', 'Examen por vencer'] : ['verde', 'Examen al día'];
    const inf = v.influenza && String(v.influenza).slice(0, 4) >= String(Number(hoy().slice(0, 4)) - 1), vac = v.hepb && inf ? ['verde', 'Vacunas al día'] : (v.hepb || inf) ? ['amar', 'Vacunas incompletas'] : ['rojo', 'Sin vacunas registradas'];
    const ind = x.induccion ? ['verde', 'Inducción SST'] : ['rojo', 'Sin inducción SST'], epp = (x.epp || []).length ? ['verde', 'EPP entregado'] : ['amar', 'Sin EPP registrado'];
    const r = [ex, vac, ind, epp], peor = r.some(z => z[0] === 'rojo') ? 'rojo' : r.some(z => z[0] === 'amar') ? 'amar' : 'verde';
    return { x, r, peor, pr };
  }
  VISTAS.personas = async function () {
    await cargar(['th', 'per']);
    const L = (D.th || []).map(p => Object.assign({ s: semPersona(p) }, p));
    let html = (SUB.socio ? socio() : '<button class="btn sec peq" data-soc>📋 Perfil sociodemográfico</button>') +
      '<p class="muted" style="font-size:12.5px">Lista tomada de Talento humano. Exámenes según la Res. 1843 de 2025: periódicos máximo cada 3 años (el manual de 2024 dice cada 2). Restricciones: adaptar el puesto en 20 días hábiles o menos. La historia clínica ocupacional la guarda la IPS que hace el examen.</p>' +
      (L.length ? L.map(p => '<div class="sg-r" style="--c:' + COL[p.s.peor] + '" data-per="' + p.id + '"><b>' + E(p.nombre) + '</b><small>' + E(p.cargo || '') + ' · ' + E(({ LABORAL: 'Laboral', CONTRATISTA_EVENTO: 'Contratista', SIN_CONTRATO: 'Sin contrato formal' })[p.vinculacion] || p.vinculacion || '') + (p.s.pr ? ' · próximo examen ' + fch(p.s.pr) : '') + '</small><small>' + p.s.r.map(z => '<span style="color:' + COL[z[0]] + ';font-weight:700">● ' + z[1] + '</span>').join(' &nbsp; ') + '</small></div>').join('') : '<div class="aviso info">No se pudo leer el personal de Talento humano (o está vacío).</div>');
    const s = sec(); s.innerHTML = marco('👩‍⚕️ Personas', html); enlazar(s);
    const so = s.querySelector('[data-soc]'); if (so) so.onclick = () => { SUB.socio = 1; VISTAS.personas(); };
    s.querySelectorAll('[data-per]').forEach(b => b.onclick = () => fichaPersona((D.th || []).find(p => p.id == b.dataset.per)));
  };
  function socio() {
    const L = (D.th || []).map(p => (D.per || []).find(y => y.persona_id === p.id) || {}), c = k => { const o = {}; L.forEach(x => { const v = x[k] || 'Sin dato'; o[v] = (o[v] || 0) + 1; }); return Object.entries(o).map(e => E(e[0]) + ': <b>' + e[1] + '</b>').join(' · '); };
    const vinc = {}; (D.th || []).forEach(p => vinc[p.vinculacion || 'Sin dato'] = (vinc[p.vinculacion || 'Sin dato'] || 0) + 1);
    return '<div class="card"><b>Perfil sociodemográfico (' + L.length + ' personas)</b><div class="sg-ficha" style="margin-top:6px"><div><small>Vinculación</small>' + Object.entries(vinc).map(e => E(e[0]) + ': <b>' + e[1] + '</b>').join(' · ') + '</div><div><small>Sexo</small>' + c('sexo') + '</div><div><small>Edad</small>' + c('rango_edad') + '</div><div><small>Escolaridad</small>' + c('escolaridad') + '</div><div><small>Estado civil</small>' + c('estado_civil') + '</div><div><small>Estrato</small>' + c('estrato') + '</div><div><small>Personas a cargo</small>' + c('personas_cargo') + '</div><div><small>Antigüedad</small>' + c('antiguedad') + '</div></div><p class="muted" style="font-size:12px">El diagnóstico de condiciones de salud lo entrega cada año la IPS que hace los exámenes (Res. 1843 de 2025).</p></div>';
  }
  function fichaPersona(p) {
    const s = semPersona(p), x = Object.assign({ persona_id: p.id }, s.x), v = x.vacunas || {};
    estilos(); const d = document.createElement('div'); d.className = 'sg-dlg';
    d.innerHTML = '<div class="sg-box"><div style="display:flex;justify-content:space-between;gap:8px"><h3 style="margin:0">' + E(p.nombre) + '</h3><button class="btn sec peq" data-x>Cerrar</button></div><p class="muted" style="margin:2px 0 8px">' + E(p.cargo || '') + '</p>' +
      '<div class="sg-tiles" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">' + [['ex', '🩺', 'Exámenes', s.r[0]], ['vac', '💉', 'Vacunas', s.r[1]], ['ind', '🎓', 'Inducción', s.r[2]], ['epp', '🧤', 'EPP', s.r[3]], ['soc', '📋', 'Sociodemográfico', ['gris', x.sexo ? 'Con datos' : 'Sin datos']]].map(t => '<button class="sg-tile" data-t="' + t[0] + '" style="border-left:6px solid ' + COL[t[3][0]] + '"><span class="i">' + t[1] + '</span><b>' + t[2] + '</b><small>' + t[3][1] + '</small></button>').join('') + '</div>' +
      '<div class="sg-ficha"><div><small>Examen de ingreso</small>' + fch(x.ex_ingreso) + '</div><div><small>Último periódico</small>' + fch(x.ex_periodico) + '</div><div><small>Próximo</small>' + fch(s.pr) + '</div><div><small>Concepto</small>' + E(x.ex_concepto || '—') + '</div><div><small>Restricciones</small>' + E(x.restricciones || 'Ninguna registrada') + '</div><div><small>Hepatitis B</small>' + E(v.hepb || '—') + '</div><div><small>Influenza</small>' + fch(v.influenza) + '</div><div><small>Td</small>' + fch(v.td) + '</div><div><small>Inducción SST</small>' + fch(x.induccion) + '</div><div><small>EPP entregados</small>' + ((x.epp || []).map(e => E(e.elemento) + ' (' + fch(e.fecha) + ')').join(', ') || '—') + '</div></div>' +
      (() => { const r = (D.vac || []).find(q => q.persona_id === p.id); return r ? '<p class="muted" style="font-size:12px">En Talento humano, el requisito «vacunas» está: ' + E(r.estado) + (r.vence ? ' (vence ' + fch(r.vence) + ')' : '') + '.</p>' : ''; })() + '</div>';
    document.body.appendChild(d); d.onclick = e => { if (e.target === d) d.remove(); }; d.querySelector('[data-x]').onclick = () => d.remove();
    const g = async v2 => { await guardar('sgsst_personas', Object.assign({}, x, v2, { persona_id: p.id })); await cargar(['per']); d.remove(); VISTAS.personas(); };
    d.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = b.dataset.t;
      if (t === 'ex') ficha('Exámenes ocupacionales', [{ k: 'ex_ingreso', l: 'Fecha del examen de ingreso', t: 'fecha' }, { k: 'ex_periodico', l: 'Fecha del último examen periódico', t: 'fecha' }, { k: 'ex_periodicidad_meses', l: '¿Cada cuánto le toca el periódico?', t: 'op', def: 24, o: [[12, 'Cada año'], [24, 'Cada 2 años'], [36, 'Cada 3 años (máximo, Res. 1843)']] }, { k: 'ex_concepto', l: 'Concepto de aptitud', t: 'op', o: [['Apto sin restricciones', 'Apto sin restricciones'], ['Apto con recomendaciones', 'Apto con recomendaciones'], ['Apto con restricciones', 'Apto con restricciones'], ['Pendiente', 'Pendiente']] }, { k: 'restricciones', l: 'Restricciones o recomendaciones', t: 'area' }, { k: 'restr_seguimiento', l: '¿Qué se hizo con las restricciones? (fecha y acción)', t: 'area' }, { k: 'ex_egreso', l: 'Fecha del examen de egreso', t: 'fecha' }], x, v2 => g(v2));
      if (t === 'vac') ficha('Vacunación', VAC.map(q => ({ k: q[0], l: q[1], t: q[0] === 'hepb' ? 'op' : 'fecha', ay: q[2], o: [['Esquema completo con títulos', 'Esquema completo con títulos'], ['Esquema completo sin títulos', 'Esquema completo sin títulos'], ['Incompleto', 'Incompleto'], ['Sin dato', 'Sin dato']] })), v, v2 => g({ vacunas: v2 }));
      if (t === 'ind') ficha('Inducción y reinducción SST', [{ k: 'induccion', l: 'Fecha de la inducción SST', t: 'fecha' }, { k: 'reinduccion', l: 'Fecha de la última reinducción (anual)', t: 'fecha' }], x, v2 => g(v2));
      if (t === 'epp') ficha('Entrega de EPP', [{ k: 'elemento', l: '¿Qué se entregó?', t: 'op', req: true, o: ['Guantes', 'Tapabocas', 'Respirador N95', 'Bata', 'Gafas de protección', 'Careta', 'Gorro', 'Polainas', 'Guantes de caucho', 'Botas', 'Otro'].map(z => [z, z]) }, { k: 'cantidad', l: 'Cantidad', t: 'num', def: 1 }, { k: 'fecha', l: 'Fecha', t: 'fecha', def: hoy() }, { k: 'capacitado', l: '¿Se le explicó el uso?', t: 'si', def: true }], {}, v2 => g({ epp: (x.epp || []).concat([v2]) }));
      if (t === 'soc') ficha('Datos sociodemográficos', [{ k: 'sexo', l: 'Sexo', t: 'op', o: [['Mujer', 'Mujer'], ['Hombre', 'Hombre'], ['Otro', 'Otro']] }, { k: 'rango_edad', l: 'Edad', t: 'op', o: ['18-25', '26-35', '36-45', '46-55', 'Más de 55'].map(z => [z, z]) }, { k: 'escolaridad', l: 'Escolaridad', t: 'op', o: ['Primaria', 'Bachillerato', 'Técnico o tecnólogo', 'Universitario', 'Posgrado'].map(z => [z, z]) }, { k: 'estado_civil', l: 'Estado civil', t: 'op', o: ['Soltero(a)', 'Casado(a)', 'Unión libre', 'Separado(a)', 'Viudo(a)'].map(z => [z, z]) }, { k: 'estrato', l: 'Estrato', t: 'op', o: ['1', '2', '3', '4', '5', '6'].map(z => [z, z]) }, { k: 'personas_cargo', l: 'Personas a cargo', t: 'op', o: ['Ninguna', '1-2', '3-4', '5 o más'].map(z => [z, z]) }, { k: 'antiguedad', l: 'Antigüedad en la IPS', t: 'op', o: ['Menos de 1 año', '1-3 años', '3-5 años', 'Más de 5 años'].map(z => [z, z]) }, { k: 'eps', l: 'EPS', t: 'texto' }, { k: 'afp', l: 'Fondo de pensiones', t: 'texto' }], x, v2 => g(v2));
    });
  }

  /* ===== 9. COMITÉS ===== */
  VISTAS.comites = async function () {
    await cargar(['com', 'reu', 'cfg']);
    const noAp = c => c.estado === 'NO APLICA' || (vigia() && c.tipo === 'COPASST') || (!vigia() && c.tipo === 'VIGIA');
    const html = (vigia() ? '<div class="aviso info" style="font-size:13px"><b>Grupo de 10 o menos trabajadores:</b> va el <b>Vigía de SST</b> (Res. 2013/1986 art. 2 parágrafo; Decreto 1295/1994 art. 35; Ley 1562/2012) en vez del COPASST. El COPASST queda guardado pero <b>no aplica mientras el grupo sea ≤10</b>. <small>' + E(GRUPO_NOTA) + '</small></div>' : '') +
      '<p class="muted" style="font-size:12.5px">COPASST (Res. 2013/1986): obligatorio desde 10 trabajadores; reunión mensual; periodo de 2 años. Vigía de SST: menos de 10 trabajadores, 1 persona (suplente sugerido), periodo de 2 años, reunión mensual con gerencia. Comité de Convivencia (Res. 3461 de 2025, art. 3): obligatorio sin importar el tamaño; menos de 5 trabajadores 1 + 1; de 5 a 20, 1 del empleador y 1 de los trabajadores con sus suplentes; más de 20, 2 + 2 con suplentes. Reunión mensual, informes trimestrales y anual a la gerencia; no tramita acoso sexual (Ley 2365 de 2024).</p>' +
      (D.com || []).slice().sort((a, b) => (noAp(a) ? 1 : 0) - (noAp(b) ? 1 : 0)).map(c => { const R = (D.reu || []).filter(r => r.comite_id === c.id), ult = R[0], prox = ult ? sumaMeses(ult.fecha, c.periodicidad_meses || 1) : null, col = noAp(c) ? COL.gris : c.estado === 'POR CONFORMAR' ? COL.rojo : !ult || dias(prox) < 0 ? COL.amar : COL.verde, I = c.integrantes || [];
        return '<div class="card" style="border-left:6px solid ' + col + (noAp(c) ? ';opacity:.6' : '') + '"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:17px;flex:1">' + E(c.nombre || c.tipo) + '</b><span class="sg-pill" style="--c:' + col + ';float:none">' + (noAp(c) ? 'NO APLICA (grupo ' + (vigia() ? '≤10' : '>10') + ')' : E(c.estado)) + '</span></div>' +
          '<small class="muted">' + (c.desde ? 'Periodo ' + fch(c.desde) + ' a ' + fch(c.hasta) + ' · ' : '') + 'Reunión cada ' + (c.periodicidad_meses || 1) + ' mes(es) · ' + (ult ? 'última ' + fch(ult.fecha) + ' · próxima ' + fch(prox) : 'sin actas') + '</small>' +
          '<p style="font-size:13.5px;margin:6px 0">' + (I.length ? I.map(i => '👤 ' + E(i.nombre) + ' <small class="muted">' + E([i.rol, i.tipo].filter(Boolean).join(' · ')) + '</small>').join('<br>') : '<span class="muted">Sin integrantes registrados.</span>') + '</p>' +
          (c.nota ? '<p class="muted" style="font-size:12.5px">' + E(c.nota) + '</p>' : '') + btnArch(c.acta_ruta, 'Acta de conformación') +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn peq" data-reu="' + c.id + '">+ Reunión y acta</button><button class="btn sec peq" data-ec="' + c.id + '">✏️ Integrantes y periodo</button></div>' +
          (R.length ? '<div style="margin-top:6px">' + R.slice(0, 6).map(r => '<div class="sg-r" style="--c:#2e6fbd" data-r="' + r.id + '"><b>' + fch(r.fecha) + ' · ' + E(r.tipo) + '</b><small>' + E(String(r.temas || '').slice(0, 120)) + '</small>' + btnArch(r.acta_ruta, 'Acta') + '</div>').join('') + '</div>' : '') + '</div>'; }).join('');
    const s = sec(); s.innerHTML = marco('🤝 Comités', html, '<button class="btn sec peq" data-nc>+ Comité</button>'); enlazar(s);
    const edC = c => ficha(c ? c.nombre : 'Nuevo comité', [{ k: 'tipo', l: 'Tipo', t: 'op', req: true, o: [['COPASST', 'COPASST'], ['VIGIA', 'Vigía de SST (menos de 10 trabajadores)'], ['CONVIVENCIA', 'Comité de Convivencia'], ['BRIGADA', 'Brigada de emergencias'], ['EMERGENCIAS', 'Comité de emergencias']] }, { k: 'nombre', l: 'Nombre', t: 'texto' },
      { k: 'integrantes_txt', l: 'Integrantes (uno por renglón: nombre · rol · principal o suplente)', t: 'area', ay: 'Ej.: Ana Pérez · representante de los trabajadores · principal', def: v => (v.integrantes || []).map(i => [i.nombre, i.rol, i.tipo].filter(Boolean).join(' · ')).join('\n') },
      { k: 'desde', l: 'Inicio del periodo', t: 'fecha' }, { k: 'hasta', l: 'Fin del periodo (2 años)', t: 'fecha', def: v => v.desde ? sumaMeses(v.desde, 24) : null }, { k: 'periodicidad_meses', l: '¿Cada cuánto se reúne?', t: 'op', def: 1, o: [[1, 'Cada mes'], [3, 'Cada 3 meses'], [6, 'Cada 6 meses']] },
      { k: 'estado', l: 'Estado', t: 'op', o: [['POR CONFORMAR', 'Por conformar'], ['CONFORMADO', 'Conformado y activo'], ['VENCIDO', 'Periodo vencido'], ['NO APLICA', 'No aplica a su grupo']] }, { k: 'nota', l: 'Nota', t: 'area' }],
      c || {}, async v => { v.integrantes = String(v.integrantes_txt || '').split('\n').map(z => z.trim()).filter(Boolean).map(z => { const p = z.split('·').map(w => w.trim()); return { nombre: p[0], rol: p[1] || '', tipo: p[2] || '' }; }); delete v.integrantes_txt; if (v.desde && !v.hasta) v.hasta = sumaMeses(v.desde, 24); await guardar('sgsst_comites', v, 'id'); VISTAS.comites(); }, { pie: v => archivoPie('COMITES', 'acta_ruta', v.acta_ruta) });
    s.querySelector('[data-nc]').onclick = () => edC(null);
    s.querySelectorAll('[data-ec]').forEach(b => b.onclick = () => edC((D.com || []).find(c => c.id == b.dataset.ec)));
    const edR = (cid, r) => ficha('Reunión', [{ k: 'fecha', l: 'Fecha', t: 'fecha', req: true, def: hoy() }, { k: 'tipo', l: 'Tipo', t: 'op', def: 'ORDINARIA', o: [['ORDINARIA', 'Ordinaria'], ['EXTRAORDINARIA', 'Extraordinaria']] }, { k: 'temas', l: 'Temas tratados', t: 'area' }, { k: 'compromisos', l: 'Compromisos', t: 'area' }], r || { comite_id: cid }, async v => { v.comite_id = cid; await guardar('sgsst_reuniones', v, 'id'); VISTAS.comites(); }, { pie: v => archivoPie('COMITES/ACTAS', 'acta_ruta', v.acta_ruta), borrar: r ? async v => { await borrar('sgsst_reuniones', v.id); VISTAS.comites(); } : null });
    s.querySelectorAll('[data-reu]').forEach(b => b.onclick = () => edR(Number(b.dataset.reu)));
    s.querySelectorAll('[data-r]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; const r = (D.reu || []).find(x => x.id == b.dataset.r); edR(r.comite_id, r); });
  };

  /* ===== 10. EMERGENCIAS ===== */
  function vulnerab() {
    const out = {}; ['PERSONAS', 'RECURSOS', 'SISTEMAS'].forEach(el => { const L = (D.vul || []).filter(v => v.elemento === el), asp = [...new Set(L.map(v => v.aspecto))]; let tot = 0, conDoc = false;
      asp.forEach(a => { const Q = L.filter(v => v.aspecto === a); const s = Q.reduce((x, q) => { const val = q.valor != null ? Number(q.valor) : q.valor_doc != null ? (conDoc = true, Number(q.valor_doc)) : 1; return x + val; }, 0); tot += Q.length ? s / Q.length : 0; });
      tot = r1(tot); out[el] = { tot, c: tot <= 1 ? 'verde' : tot <= 2 ? 'amar' : 'rojo', conDoc }; }); return out;
  }
  function diamante(a, V) {
    const ca = { POSIBLE: 'verde', PROBABLE: 'amar', INMINENTE: 'rojo' }[a.calificacion] || 'gris', cs = [ca, V.PERSONAS.c, V.RECURSOS.c, V.SISTEMAS.c];
    const rojos = cs.filter(c => c === 'rojo').length, amar = cs.filter(c => c === 'amar').length, niv = rojos >= 3 ? ['ALTO', 'rojo'] : (rojos >= 1 || amar >= 3) ? ['MEDIO', 'amar'] : ['BAJO', 'verde'];
    return { niv, html: '<span class="sg-dia" title="Amenaza · Personas · Recursos · Sistemas"><i style="background:' + COL[cs[0]] + '"></i><i style="background:' + COL[cs[1]] + '"></i><i style="background:' + COL[cs[2]] + '"></i><i style="background:' + COL[cs[3]] + '"></i></span>' };
  }
  VISTAS.emerg = async function () {
    await cargar(['ame', 'vul', 'sim', 'eq', 'com']);
    const t = SUB.emTab || 'ame', V = vulnerab();
    let html = '<div class="sg-f">' + [['ame', '🌋 Amenazas y diamante'], ['vul', '🧩 Vulnerabilidad'], ['sim', '🏃 Simulacros'], ['eq', '🧯 Extintores y botiquines']].map(x => '<button data-tt="' + x[0] + '"' + (t === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>';
    if (t === 'ame') {
      html += '<div class="sg-kpi">' + ['PERSONAS', 'RECURSOS', 'SISTEMAS'].map(el => '<div style="border-left:6px solid ' + COL[V[el].c] + '"><b>' + V[el].tot + '</b><small>Vulnerabilidad en ' + el.toLowerCase() + (V[el].conDoc ? ' (con respuestas del plan 2024 sin confirmar)' : '') + '</small></div>').join('') + '</div>' +
        '<p class="muted" style="font-size:12.5px">Método del diamante: rombo de arriba = amenaza (posible verde, probable amarillo, inminente rojo); los otros = vulnerabilidad en personas, recursos y sistemas. 3-4 rojos: riesgo alto; 1-2 rojos o 3-4 amarillos: medio; el resto: bajo.</p><button class="btn peq" data-na>+ Amenaza</button>' +
        (D.ame || []).map(a => { const dm = diamante(a, V); return '<div class="sg-r" style="--c:' + COL[dm.niv[1]] + '" data-am="' + a.id + '"><span class="sg-pill">Riesgo ' + dm.niv[0] + '</span>' + dm.html + '<b>' + E(a.amenaza) + '</b><small>' + E(a.tipo || '') + ' · ' + E(a.origen || '') + ' · ' + E(a.calificacion || 'sin calificar') + (a.nivel_doc ? ' · el plan 2024 decía ' + E(a.nivel_doc) : '') + (a.estado === 'BORRADOR' ? ' · 📝 revisar' : '') + '</small><small>' + E(a.descripcion || '') + '</small></div>'; }).join('');
    } else if (t === 'vul') {
      let el = ''; html += '<button class="btn" data-vr>⚡ Responder una por una</button><p class="muted" style="font-size:12.5px">Sí = 0 · Parcial = 0,5 · No = 1. Las respuestas en gris vienen del plan de emergencias 2024: confírmelas.</p>';
      (D.vul || []).forEach(q => { if (q.elemento !== el) { el = q.elemento; html += '<h3 style="margin:12px 0 4px">' + E(el) + ' · ' + V[el].tot + '</h3>'; } const val = q.valor != null ? Number(q.valor) : null, vd = q.valor_doc != null ? Number(q.valor_doc) : null, lab = x => x === 0 ? 'Sí' : x === 0.5 ? 'Parcial' : x === 1 ? 'No' : '—';
        html += '<div class="sg-r" style="--c:' + (val == null ? COL.gris : val === 0 ? COL.verde : val === 1 ? COL.rojo : COL.amar) + '" data-vq="' + q.id + '"><span class="sg-pill">' + (val != null ? lab(val) : 'Plan 2024: ' + lab(vd)) + '</span><b>' + E(q.pregunta) + '</b><small>' + E(q.aspecto) + '</small></div>'; });
    } else if (t === 'sim') {
      const s0 = (D.sim || [])[0]; html += (!s0 || dias(sumaMeses(s0.fecha, 12)) < 0 ? '<div class="aviso mal">Falta el simulacro anual (Decreto 1072, art. 2.2.4.6.25). ' + (s0 ? 'El último fue el ' + fch(s0.fecha) + '.' : 'No hay ninguno registrado.') + '</div>' : '') + '<button class="btn peq" data-ns>+ Registrar simulacro</button>' +
        (D.sim || []).map(x => '<div class="sg-r" style="--c:#2e6fbd" data-si="' + x.id + '"><b>' + fch(x.fecha) + ' · ' + E(x.escenario || '') + '</b><small>' + E(x.sede || '') + ' · ' + (x.participantes || 0) + ' participantes · evacuación en ' + (x.tiempo_min || '—') + ' min</small><small>' + E(x.hallazgos || '') + '</small>' + btnArch(x.informe_ruta, 'Informe') + '</div>').join('');
      const br = (D.com || []).find(c => c.tipo === 'BRIGADA'); html += '<div class="card" style="margin-top:10px"><b>Brigada de emergencias:</b> ' + (br ? E(br.estado) + ' · ' + (br.integrantes || []).length + ' integrantes' : 'no registrada') + ' <button class="sg-mini" data-ir="comites">Ver en Comités</button></div>';
    } else {
      html += '<button class="btn peq" data-ne>+ Equipo</button><p class="muted" style="font-size:12.5px">Recarga anual de extintores (NTC 2885) e inspección mensual. Revise las fechas de vencimiento de los botiquines.</p>' +
        (D.eq || []).map(q => { const d = dias(q.vence), di = dias(q.ult_inspeccion), c = d != null && d < 0 ? COL.rojo : (d != null && d <= 60) || di == null || di < -31 ? COL.amar : COL.verde; return '<div class="sg-r" style="--c:' + c + '" data-eq="' + q.id + '"><span class="sg-pill">' + (d == null ? 'sin fecha' : d < 0 ? 'VENCIDO' : 'vence en ' + d + ' d') + '</span><b>' + E(q.tipo) + ' · ' + E(q.ubicacion || '') + '</b><small>' + E(q.sede || '') + ' · ' + E(q.agente || '') + ' ' + E(q.capacidad || '') + ' · recarga ' + fch(q.recarga) + ' · vence ' + fch(q.vence) + ' · inspección ' + fch(q.ult_inspeccion) + '</small><small>' + E(q.nota || '') + '</small><button class="sg-mini" data-insp="' + q.id + '">✔ Inspeccionado hoy</button></div>'; }).join('');
    }
    const s = sec(); s.innerHTML = marco('🧯 Emergencias', html); enlazar(s);
    s.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => { SUB.emTab = b.dataset.tt; VISTAS.emerg(); });
    const edA = a => ficha('Amenaza', [{ k: 'amenaza', l: 'Amenaza', t: 'texto', req: true }, { k: 'tipo', l: 'Tipo', t: 'op', o: [['Natural', 'Natural'], ['Tecnológico', 'Tecnológica'], ['Social', 'Social']] }, { k: 'origen', l: 'Origen', t: 'op', o: [['Interno', 'Interno'], ['Externo', 'Externo']] }, { k: 'calificacion', l: 'Calificación', t: 'op', req: true, o: [['POSIBLE', '🟢 Posible', 'Nunca ha sucedido'], ['PROBABLE', '🟡 Probable', 'Ya ha ocurrido'], ['INMINENTE', '🔴 Inminente', 'Evidente, detectable']] }, { k: 'descripcion', l: 'Descripción', t: 'area' }, { k: 'estado', l: '¿Revisada?', t: 'op', def: 'BORRADOR', o: [['REVISADA', '✔ Sí'], ['BORRADOR', '📝 Todavía no']] }], a || {}, async v => { await guardar('sgsst_amenazas', v, 'id'); VISTAS.emerg(); }, { borrar: a ? async v => { await borrar('sgsst_amenazas', v.id); VISTAS.emerg(); } : null });
    const na = s.querySelector('[data-na]'); if (na) na.onclick = () => edA(null);
    s.querySelectorAll('[data-am]').forEach(b => b.onclick = () => edA((D.ame || []).find(a => a.id == b.dataset.am)));
    const opV = [[0, 'Sí', 'Cumple'], [0.5, 'Parcial', 'Cumple a medias'], [1, 'No', 'No cumple']];
    const edV = (q, luego) => ficha(q.elemento + ' · ' + q.aspecto, [{ k: 'valor', l: q.pregunta, t: 'op', o: opV, ay: q.valor_doc != null ? 'El plan 2024 respondió: ' + ({ 0: 'Sí', 0.5: 'Parcial', 1: 'No' })[Number(q.valor_doc)] : '' }], q, async v => { await guardar('sgsst_vulnerab', { id: q.id, valor: v.valor }, 'id'); await cargar(['vul']); luego ? luego() : VISTAS.emerg(); });
    s.querySelectorAll('[data-vq]').forEach(b => b.onclick = () => edV((D.vul || []).find(q => q.id == b.dataset.vq)));
    const vr = s.querySelector('[data-vr]'); if (vr) vr.onclick = () => { const cola = (D.vul || []).filter(q => q.valor == null); if (!cola.length) return T('Ya respondió todas.'); const sig = k => k < cola.length ? edV(cola[k], () => sig(k + 1)) : VISTAS.emerg(); sig(0); };
    const edS = x => ficha('Simulacro', [{ k: 'fecha', l: 'Fecha', t: 'fecha', req: true, def: hoy() }, { k: 'sede', l: 'Sede', t: 'texto' }, { k: 'escenario', l: 'Escenario (sismo, incendio…)', t: 'texto', req: true }, { k: 'participantes', l: 'Participantes', t: 'num' }, { k: 'tiempo_min', l: 'Tiempo de evacuación (minutos)', t: 'num' }, { k: 'hallazgos', l: 'Hallazgos y mejoras', t: 'area' }], x || {}, async v => { await guardar('sgsst_simulacros', v, 'id'); VISTAS.emerg(); }, { pie: v => archivoPie('SIMULACROS', 'informe_ruta', v.informe_ruta), borrar: x ? async v => { await borrar('sgsst_simulacros', v.id); VISTAS.emerg(); } : null });
    const ns = s.querySelector('[data-ns]'); if (ns) ns.onclick = () => edS(null);
    s.querySelectorAll('[data-si]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; edS((D.sim || []).find(x => x.id == b.dataset.si)); });
    const edE = q => ficha('Equipo de emergencia', [{ k: 'tipo', l: 'Tipo', t: 'op', req: true, o: ['EXTINTOR', 'BOTIQUÍN', 'CAMILLA', 'DEA (desfibrilador)', 'SEÑALIZACIÓN', 'ALARMA', 'LÁMPARA DE EMERGENCIA'].map(z => [z, z]) }, { k: 'sede', l: 'Sede', t: 'texto' }, { k: 'ubicacion', l: 'Ubicación', t: 'texto', req: true }, { k: 'agente', l: 'Agente (extintor) o contenido', t: 'texto' }, { k: 'capacidad', l: 'Capacidad', t: 'texto' }, { k: 'recarga', l: 'Fecha de recarga o revisión', t: 'fecha' }, { k: 'vence', l: 'Fecha de vencimiento', t: 'fecha', def: v => v.recarga ? sumaMeses(v.recarga, 12) : null }, { k: 'ult_inspeccion', l: 'Última inspección', t: 'fecha' }, { k: 'estado', l: 'Estado', t: 'op', def: 'BUENO', o: [['BUENO', 'Bueno'], ['REGULAR', 'Regular'], ['MALO', 'Malo']] }, { k: 'nota', l: 'Nota', t: 'area' }], q || {}, async v => { await guardar('sgsst_equipos', v, 'id'); VISTAS.emerg(); }, { borrar: q ? async v => { await borrar('sgsst_equipos', v.id); VISTAS.emerg(); } : null });
    const ne = s.querySelector('[data-ne]'); if (ne) ne.onclick = () => edE(null);
    s.querySelectorAll('[data-eq]').forEach(b => b.onclick = e => { if (e.target.closest('[data-insp]')) return; edE((D.eq || []).find(q => q.id == b.dataset.eq)); });
    s.querySelectorAll('[data-insp]').forEach(b => b.onclick = async e => { e.stopPropagation(); try { await guardar('sgsst_equipos', { id: Number(b.dataset.insp), ult_inspeccion: hoy() }, 'id'); T('✓ Inspección registrada'); VISTAS.emerg(); } catch (z) { T(z.message); } });
  };

  /* ===== 11. DOCUMENTOS ===== */
  const REQ = [['POLITICA', 'Política de SST firmada y divulgada', 12, 'Decreto 1072 art. 2.2.4.6.5'], ['OBJETIVOS', 'Objetivos del SG-SST', 12, 'Decreto 1072 art. 2.2.4.6.18'], ['REGLAMENTO', 'Reglamento de higiene y seguridad industrial', 0, 'CST arts. 349-352'], ['DESIGNACION', 'Designación del responsable del SG-SST', 0, 'Res. 0312, estándar 1'], ['CERT_50H', 'Certificado del curso de 50 horas', 0, 'Res. 4927/2016'], ['CERT_20H', 'Actualización de 20 horas (cada 3 años)', 36, 'Circular 0047/2025'], ['PLAN_ANUAL', 'Plan anual de trabajo firmado', 12, 'Res. 0312, estándar 8'], ['RECURSOS', 'Asignación de recursos (presupuesto SST)', 12, 'Res. 0312, estándar 2'], ['RENDICION', 'Rendición de cuentas anual', 12, 'Decreto 1072 art. 2.2.4.6.8'], ['REVISION_DIRECCION', 'Revisión por la alta dirección', 12, 'Decreto 1072 art. 2.2.4.6.31'], ['AUDITORIA', 'Informe de auditoría anual', 12, 'Decreto 1072 art. 2.2.4.6.29'], ['PLAN_EMERGENCIAS', 'Plan de prevención, preparación y respuesta ante emergencias', 12, 'Decreto 1072 art. 2.2.4.6.25'], ['CAPACITACION', 'Programa de capacitación anual', 12, 'Res. 0312, estándar 6'], ['POLITICA_ACOSO', 'Política y protocolo de acoso laboral y sexual', 12, 'Res. 3461/2025, Ley 2365/2024, Decreto 1040/2026'], ['SALUD_MENTAL', 'Programa de salud mental y prevención de SPA', 12, 'Decreto 728/2025'], ['POLITICA_SPA', 'Política de prevención de consumo de SPA', 12, 'Decreto 728/2025'], ['PROFESIOGRAMA', 'Profesiograma', 0, 'Res. 1843/2025'], ['DIAG_SALUD', 'Diagnóstico de condiciones de salud (lo entrega la IPS de exámenes)', 12, 'Res. 1843/2025'], ['PSICOSOCIAL', 'Informe de la batería de riesgo psicosocial', 24, 'Res. 2764/2022'], ['BIOSEGURIDAD', 'Programa de riesgo biológico y bioseguridad (cortopunzantes)', 12, 'Res. 3100/2019'], ['PGIRASA', 'PGIRASA (manejo de residuos)', 12, 'Res. 591/2024'], ['MANUAL', 'Manual del SG-SST', 12, 'Decreto 1072']];
  VISTAS.docs = async function () {
    await cargar(['doc', 'cfg']);
    const ok = REQ.map(r => { const L = (D.doc || []).filter(d => d.tipo === r[0] && d.estado !== 'REEMPLAZADO').sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))), d = L[0], st = !d ? ['rojo', 'Falta'] : d.vence && dias(d.vence) < 0 ? ['rojo', 'Vencido ' + fch(d.vence)] : d.estado === 'POR REVISAR' ? ['amar', 'Por revisar'] : ['verde', 'Vigente']; return { r, d, st }; });
    const resp = D.cfg.responsable || {};
    let html = '<div class="card"><b>👤 Responsable del SG-SST:</b> ' + E(resp.nombre || 'Edwin Rivera Pérez (Gerente)') + ' <button class="sg-mini" data-resp>✏️ Cambiar</button><br><small class="muted">' + E(resp.nota || '') + '</small></div>' +
      '<div class="sg-kpi"><div><b>' + ok.filter(x => x.st[0] === 'verde').length + ' / ' + REQ.length + '</b><small>Documentos vigentes y revisados</small></div><div><b>' + ok.filter(x => x.st[1] === 'Falta').length + '</b><small>Faltan</small></div></div>' +
      '<h3 style="margin:12px 0 4px">Lo que exige la norma</h3>' + ok.map(x => '<div class="sg-r" style="--c:' + COL[x.st[0]] + '" data-req="' + x.r[0] + '"><span class="sg-pill">' + x.st[1] + '</span><b>' + E(x.r[1]) + '</b><small>' + E(x.r[3]) + (x.r[2] ? ' · se renueva cada ' + x.r[2] + ' meses' : '') + (x.d ? ' · ' + E(x.d.nombre) + ' (' + fch(x.d.fecha) + ')' : '') + '</small>' + (x.d ? btnArch(x.d.drive_id || x.d.ruta || x.d.url, 'Abrir') : '') + '</div>').join('') +
      '<h3 style="margin:14px 0 4px">Todos los documentos (' + (D.doc || []).length + ')</h3>' + (D.doc || []).map(d => '<div class="sg-r' + (/^NO APLICA/.test(d.estado || '') ? ' gris' : '') + '" style="--c:' + (/^NO APLICA/.test(d.estado || '') ? COL.gris : d.vence && dias(d.vence) < 0 ? COL.rojo : d.estado === 'POR REVISAR' ? COL.amar : COL.verde) + '" data-doc="' + d.id + '"><span class="sg-pill">' + E(d.estado) + '</span><b>' + E(d.nombre) + (d.codigo ? ' · ' + E(d.codigo) : '') + '</b><small>' + E(d.tipo) + ' · ' + fch(d.fecha) + (d.vence ? ' · vence ' + fch(d.vence) : '') + (d.origen ? ' · ' + E(d.origen) : '') + '</small><small>' + E(d.nota || '') + '</small>' + btnArch(d.drive_id || d.ruta || d.url, 'Abrir') + '</div>').join('');
    const s = sec(); s.innerHTML = marco('📁 Documentos del sistema', html, '<button class="btn sec peq" data-nd>+ Documento</button>'); enlazar(s);
    const edD = (d, tipo) => { const r = REQ.find(x => x[0] === (tipo || (d && d.tipo))); ficha(d ? d.nombre : 'Nuevo documento', [{ k: 'tipo', l: 'Tipo', t: 'lista', req: true, o: REQ.map(x => [x[0], x[1]]).concat([['MATRIZ_PELIGROS', 'Matriz de peligros'], ['INSPECCION', 'Inspección'], ['SALUD', 'Salud ocupacional'], ['AUTOEVALUACION', 'Autoevaluación'], ['OTRO', 'Otro']]) }, { k: 'nombre', l: 'Nombre', t: 'texto', req: true, def: r ? r[1] : '' }, { k: 'codigo', l: 'Código', t: 'texto' }, { k: 'version', l: 'Versión', t: 'texto' }, { k: 'fecha', l: 'Fecha del documento', t: 'fecha', def: hoy() }, { k: 'vence', l: 'Vence o se revisa', t: 'fecha', def: v => { const rr = REQ.find(x => x[0] === v.tipo); return rr && rr[2] && v.fecha ? sumaMeses(v.fecha, rr[2]) : null; } }, { k: 'url', l: 'Enlace (Drive u otro), si no sube archivo', t: 'texto' }, { k: 'estado', l: 'Estado', t: 'op', def: 'VIGENTE', o: [['VIGENTE', '✔ Vigente y revisado'], ['POR REVISAR', '📝 Por revisar'], ['REEMPLAZADO', 'Reemplazado por uno nuevo']] }, { k: 'nota', l: 'Nota', t: 'area' }],
      d || { tipo: tipo }, async v => { await guardar('sgsst_documentos', v, 'id'); VISTAS.docs(); }, { pie: v => archivoPie('DOCUMENTOS', 'ruta', v.ruta || v.drive_id), borrar: d ? async v => { await borrar('sgsst_documentos', v.id); VISTAS.docs(); } : null }); };
    s.querySelector('[data-nd]').onclick = () => edD(null);
    s.querySelectorAll('[data-doc]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; edD((D.doc || []).find(d => d.id == b.dataset.doc)); });
    s.querySelectorAll('[data-req]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; const x = ok.find(o => o.r[0] === b.dataset.req); edD(x.d || null, b.dataset.req); });
    s.querySelector('[data-resp]').onclick = () => ficha('Responsable del SG-SST', [{ k: 'nombre', l: 'Nombre y cargo', t: 'texto', req: true }, { k: 'nota', l: 'Nota (licencia SST, curso 50 h, actualización 20 h)', t: 'area' }], resp, async v => { await guardar('sgsst_config', { clave: 'responsable', valor: v }); await cargar(['cfg']); VISTAS.docs(); }, { todo: true });
  };
  /* ===== v324 · VISTA SENCILLA «LOS 7 ESTÁNDARES» (gerencia, 24 dic 2026: que se vea y se use como el módulo de Calidad, para enseñarle a la responsable a llenarlo)
     Una tarjeta por estándar con semáforo, qué pide la norma, «¿Qué debo subir aquí?», la evidencia cargada y botones grandes.
     Evidencias y avances nuevos: tabla sgsst_evidencias (aditiva). También muestra la evidencia ya guardada en sgsst_autoeval y sgsst_documentos.
     El tablero completo de antes quedó en «🔧 Detalle / avanzado» (VISTAS.avanzado). ===== */
  const S7 = [
    { n: 1, cod: '1.1.1', ico: '👩‍💼', t: 'Responsable del SG-SST', pide: 'Una persona encargada del SG-SST, con el curso virtual de 50 horas (y la actualización de 20 horas cada 3 años).',
      subir: ['Carta de designación como responsable del SG-SST, firmada por el representante legal', 'Certificado del curso de 50 horas (SENA, ARL u otra entidad)', 'Certificado de la actualización de 20 horas, cuando le toque', 'Hoja de vida o licencia en SST, si la tiene'], docs: ['CERT_50H', 'CERT_20H', 'DESIGNACION', 'RESPONSABLE'] },
    { n: 2, cod: '1.1.4', ico: '🧾', t: 'Afiliación a seguridad social', pide: 'Todos los trabajadores afiliados y al día en salud, pensión, riesgos laborales (ARL) y caja de compensación.',
      subir: ['Planilla PILA pagada de cada mes (una por mes)', 'Certificado de afiliación a la ARL de cada trabajador nuevo', 'Si entra alguien nuevo: soporte de que se afilió antes de empezar a trabajar'], docs: ['PLANILLA', 'PILA', 'AFILIACION'] },
    { n: 3, cod: '1.2.1', ico: '🎓', t: 'Capacitación en SST', pide: 'Un programa de capacitación del año en seguridad y salud en el trabajo para todos, con inducción a quien entra.',
      subir: ['Programa o cronograma de capacitaciones del año', 'Listas de asistencia firmadas de cada capacitación', 'Fotos de la capacitación y la evaluación, si se hizo', 'Formato de inducción firmado por cada persona que entra'], docs: ['CAPACITACION', 'PROG_CAPACITACION', 'INDUCCION'] },
    { n: 4, cod: '2.4.1', ico: '🗓️', t: 'Plan anual de trabajo', pide: 'Un plan del año con objetivos, metas, actividades, responsables, recursos y fechas, firmado por el empleador y el responsable.',
      subir: ['Plan anual de trabajo del año, firmado', 'Seguimiento: qué actividades se hicieron cada mes (actas, fotos, listas)'], docs: ['PLAN_ANUAL', 'OBJETIVOS'] },
    { n: 5, cod: '3.1.4', ico: '🩺', t: 'Evaluaciones médicas ocupacionales', pide: 'Exámenes médicos de ingreso, periódicos y de egreso, según los peligros de cada cargo.',
      subir: ['Certificado de aptitud de cada trabajador (ingreso o periódico)', 'Profesiograma: qué exámenes necesita cada cargo', 'OJO: solo el certificado de aptitud, nunca la historia clínica (es reservada)'], docs: ['EVAL_MEDICA', 'EXAMEN', 'PROFESIOGRAMA'] },
    { n: 6, cod: '4.1.2', ico: '⚠️', t: 'Peligros y valoración de riesgos', pide: 'Una matriz de peligros con la valoración de los riesgos, hecha con participación de los trabajadores y revisada cada año.',
      subir: ['Matriz de peligros actualizada (de cada sede)', 'Lista de asistencia o acta de la reunión donde participaron los trabajadores', 'Soporte de la revisión anual'], docs: ['MATRIZ_PELIGROS'] },
    { n: 7, cod: '4.2.1', ico: '🧯', t: 'Medidas de prevención y control', pide: 'Las medidas para controlar los peligros (elementos de protección, señalización, extintores, orden y aseo…) aplicadas y revisadas.',
      subir: ['Entrega de elementos de protección personal (EPP) firmada', 'Inspecciones de seguridad (formato diligenciado)', 'Fotos de la señalización y de los extintores con su recarga vigente', 'Soporte de recarga de extintores'], docs: ['INSPECCION', 'MEDIDAS', 'EPP', 'EXTINTORES'] }
  ];
  const cod7 = e => { const m = est7(); return Object.keys(m).find(k => Number(m[k]) === e.n) || e.cod; }; /* el código sale de la configuración del grupo (p. ej. 4.1.1 o 4.1.2) */
  CARGA.evi = async () => { D.evi = await tabla('sgsst_evidencias', 'fecha desc,id desc').catch(() => []); };
  const anio7 = () => SUB.anio7 || (Number(hoy().slice(5, 7)) <= 3 ? Number(hoy().slice(0, 4)) - 1 : Number(hoy().slice(0, 4)));
  function css7() {
    if ($('sg7Css')) return; const st = document.createElement('style'); st.id = 'sg7Css';
    st.textContent = `.s7{max-width:1100px;margin:0 auto}.s7-hero{background:linear-gradient(135deg,#0d5e74,#13a37f);color:#fff;border-radius:20px;padding:18px 20px;display:grid;grid-template-columns:auto 1fr auto;gap:18px;align-items:center;margin-bottom:12px}
.s7-ring{width:108px;height:108px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#fff var(--p),#ffffff33 0)}.s7-ring div{width:84px;height:84px;border-radius:50%;background:#0f6f5c;display:grid;place-items:center;text-align:center;line-height:1.05}.s7-ring b{font-size:28px;display:block}.s7-ring small{font-size:11px;opacity:.9}
.s7-hero h2{margin:0;font-size:21px}.s7-hero p{margin:4px 0 0;opacity:.93;font-size:14px}.s7-cd{background:#ffffff22;border:1px solid #fff6;border-radius:16px;padding:10px 14px;text-align:center}.s7-cd b{font-size:30px;display:block;line-height:1.1}.s7-cd small{font-size:12px}
.s7-cuenta{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.s7-cuenta span{background:#ffffff26;border-radius:20px;padding:3px 10px;font-size:13px;font-weight:600}
.s7-sem{background:#fff;border:1px solid #e3ecea;border-radius:18px;padding:10px 14px;margin-bottom:12px}.s7-sem h3{margin:0 0 4px;font-size:15px;color:#18322c}.s7-sem div{display:flex;gap:10px;padding:6px 0;border-bottom:1px dashed #e3ecea;font-size:14px;align-items:center}.s7-sem div:last-child{border:0}.s7-sem b{min-width:64px;color:var(--c,#0f6f5c);font-size:13px}
.s7-go{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:12px}.s7-go button{border:0;border-radius:16px;padding:12px 14px;font-size:15px;font-weight:700;cursor:pointer;color:#fff;text-align:left;font-family:inherit}.s7-go button small{display:block;font-weight:400;font-size:12px;opacity:.92;margin-top:2px}
.s7-c{background:#fff;border:1px solid #e3ecea;border-left:8px solid var(--c);border-radius:18px;padding:14px 16px;margin:10px 0;box-shadow:0 1px 4px #0001}
.s7-h{display:flex;gap:12px;align-items:flex-start}.s7-n{font-size:26px;font-weight:800;color:#fff;background:var(--c);border-radius:14px;min-width:46px;height:46px;display:grid;place-items:center}.s7-tt{flex:1}.s7-tt b{font-size:18px;color:#18322c;display:block}.s7-tt small{font-size:12.5px;color:#5b6f6a}
.s7-pill{border-radius:20px;padding:4px 12px;font-size:13px;font-weight:700;color:#fff;background:var(--c);white-space:nowrap}
.s7-pide{margin:8px 0 6px;font-size:14.5px;color:#26413b}.s7-pide i{font-style:normal;color:#0f6f5c;font-weight:700}
.s7-ay{background:#f3faf7;border:1px dashed #13a37f88;border-radius:12px;padding:6px 10px;margin:6px 0}.s7-ay summary{cursor:pointer;font-weight:700;color:#0f6f5c;font-size:14px}.s7-ay ul{margin:6px 0 2px 18px;padding:0;font-size:13.5px;color:#26413b}.s7-ay li{margin:2px 0}
.s7-ev{margin:8px 0 4px}.s7-ev h4{margin:0 0 4px;font-size:13px;color:#5b6f6a;text-transform:uppercase;letter-spacing:.04em}.s7-e{display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:10px;background:#f7faf9;margin:4px 0;font-size:13.5px}.s7-e span{flex:1;min-width:0}.s7-e small{display:block;color:#5b6f6a;font-size:12px}
.s7-e button{border:1px solid #cfe0db;background:#fff;border-radius:8px;padding:4px 9px;font-size:12.5px;cursor:pointer;white-space:nowrap}.s7-e.av{background:#fff8e6}.s7-nada{font-size:13.5px;color:#a0392b;font-weight:600;margin:4px 0}
.s7-bt{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}.s7-bt button{border:2px solid var(--b);background:#fff;color:var(--b);border-radius:14px;padding:12px 8px;font-size:15.5px;font-weight:700;cursor:pointer;font-family:inherit}.s7-bt button:hover{background:var(--b);color:#fff}
.s7-bt button.ok{background:#13a37f;color:#fff;border-color:#13a37f}
.s7-mas{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:12px 0}.s7-mas button{background:#fff;border:1.5px solid #dfe9e6;border-radius:16px;padding:13px 12px;cursor:pointer;text-align:left;font:inherit;min-height:84px}.s7-mas button:hover{box-shadow:0 4px 14px #0001;border-color:#13a37f}.s7-mas b{display:block;font-size:15px;color:#123f37;margin-top:3px}.s7-mas small{color:#5d6f6b;font-size:12px}
@media(max-width:700px){.s7-hero{grid-template-columns:auto 1fr}.s7-cd{grid-column:1/-1}.s7-bt{grid-template-columns:1fr}.s7-tt b{font-size:16.5px}}`;
    document.head.appendChild(st);
  }
  function evid7(e, an) {
    const L = [], a = (D.auto || []).find(x => x.anio === an && x.codigo === e.cod) || {};
    if (a.evidencia_url || a.evidencia_ruta) L.push({ fuente: 'auto', titulo: 'Evidencia de la autoevaluación', abrir: a.evidencia_ruta || a.evidencia_url, fecha: a.fecha });
    (D.evi || []).filter(x => x.codigo === e.cod && x.anio === an && x.tipo !== 'AVANCE').forEach(x => L.push({ fuente: 'evi', id: x.id, titulo: x.titulo || 'Evidencia', abrir: x.ruta || x.url, fecha: x.fecha, nota: x.nota, por: x.por }));
    (D.doc || []).filter(d => e.docs.indexOf(d.tipo) >= 0 && d.estado !== 'REEMPLAZADO').forEach(d => L.push({ fuente: 'doc', titulo: d.nombre + (d.codigo ? ' (' + d.codigo + ')' : ''), abrir: d.ruta || d.url || d.drive_id, fecha: d.fecha, nota: d.nota }));
    const av = (D.evi || []).filter(x => x.codigo === e.cod && x.anio === an && x.tipo === 'AVANCE');
    return { L, av, a };
  }
  function estado7(e, an) {
    const R = evid7(e, an), st = R.a.estado || 'POR VERIFICAR';
    if (st === 'CUMPLE') return Object.assign(R, { k: 'ok', c: COL.verde, txt: '✅ Cumple' });
    if (st === 'NO APLICA') return Object.assign(R, { k: 'na', c: COL.gris, txt: '— No aplica' });
    if (R.L.length || R.av.length) return Object.assign(R, { k: 'proc', c: COL.amar, txt: '🟡 En proceso' });
    return Object.assign(R, { k: 'falta', c: COL.rojo, txt: '🔴 Falta' });
  }
  function venc7() {
    const an = Number(hoy().slice(0, 4)), sig = Number(hoy().slice(5, 7)) <= 3 ? an : an + 1, V = [];
    V.push({ f: sig + '-03-31', t: 'Reportar la autoevaluación de estándares mínimos al Ministerio del Trabajo (y el plan de mejora)', v: 'auto' });
    const ext = (D.eq || []).filter(q => q.tipo === 'EXTINTOR' && q.vence).map(q => String(q.vence).slice(0, 10)).sort()[0];
    V.push({ f: ext || '2027-03-18', t: 'Recargar los extintores (antes de que se venza la carga)', v: 'emerg' });
    V.push({ f: sig + '-01-31', t: 'Elegir el Vigía de SST (y su suplente) con votación de los trabajadores', v: 'comites' });
    V.push({ f: sig + '-01-31', t: 'Tener firmado el plan anual de trabajo ' + sig, v: 'plan' });
    return V.filter(x => dias(x.f) > -60).sort((a, b) => a.f.localeCompare(b.f));
  }
  VISTAS.inicio = async function () {
    css7(); estilos();
    await cargar(['cfg', 'est', 'auto', 'mej', 'doc', 'eq', 'com', 'evi', 'his']);
    const an = anio7(), E7 = S7.map(e0 => { const e = Object.assign({}, e0, { cod: cod7(e0) }); return Object.assign(e, estado7(e, an)); });
    const n = { ok: 0, proc: 0, falta: 0, na: 0 }; E7.forEach(e => n[e.k]++);
    const tot = 7 - n.na, pct = tot ? Math.round(100 * n.ok / tot) : 0;
    const V = venc7(), rep = V.find(x => x.v === 'auto'), dRep = rep ? dias(rep.f) : null;
    const resp = (D.cfg.responsable && D.cfg.responsable.nombre) || 'por definir', mejAb = (D.mej || []).filter(m => m.estado !== 'CERRADA').length;
    const vig = (D.com || []).find(c => c.tipo === 'VIGIA');
    let h = '<div class="s7"><div class="s7-hero"><div class="s7-ring" style="--p:' + pct + '%"><div><span><b>' + pct + '%</b><small>cumplido</small></span></div></div>' +
      '<div><h2>🦺 SG-SST AMI SALUD · Los 7 estándares</h2><p>Res. 0312 de 2019, art. 3 (empresas de 10 o menos trabajadores, riesgo I a III). Vigencia ' + an + '. Responsable: <b>' + E(resp) + '</b>' + (D.cfg.responsable && D.cfg.responsable.apoyo_interno ? ' · Apoyo interno: ' + E(D.cfg.responsable.apoyo_interno) : '') + '.</p>' +
      '<div class="s7-cuenta"><span>✅ ' + n.ok + ' cumplen</span><span>🟡 ' + n.proc + ' en proceso</span><span>🔴 ' + n.falta + ' faltan</span></div></div>' +
      '<div class="s7-cd"><b>' + (dRep == null ? '—' : dRep) + '</b><small>días para reportar<br>al Ministerio (' + (rep ? fch(rep.f) : '') + ')</small></div></div>';
    h += '<div class="s7-sem"><h3>📅 Próximos vencimientos</h3>' + V.map(x => { const d = dias(x.f), c = d < 0 ? COL.rojo : d <= 30 ? COL.rojo : d <= 90 ? COL.amar : COL.verde; return '<div style="--c:' + c + ';cursor:pointer" data-ir="' + x.v + '"><b>' + (d < 0 ? 'Vencido' : d === 0 ? 'Hoy' : 'en ' + d + ' d') + '</b><span style="flex:1">' + E(x.t) + '</span><small class="muted">' + fch(x.f) + '</small></div>'; }).join('') + '</div>';
    h += '<div class="s7-go"><button style="background:#0f6f5c" data-s7rap>⚡ Llenar uno por uno<small>Le muestro cada estándar que falta, en orden</small></button>' +
      '<button style="background:#2e6fbd" data-ir="auto">📝 Autoevaluación y reporte<small>Calificación anual y PDF para el Ministerio</small></button>' +
      '<button style="background:#e08a1e" data-ir="auto">🛠 Plan de mejora<small>' + mejAb + ' acción(es) abierta(s)</small></button>' +
      '<button style="background:#5b6f6a" data-ir="avanzado">🔧 Detalle / avanzado<small>Matrices, accidentes, indicadores, emergencias…</small></button></div>';
    h += '<p class="muted" style="font-size:13px;margin:0 0 4px">Toque <b>«¿Qué debo subir aquí?»</b> en cada tarjeta. Suba la evidencia (foto, PDF o enlace del Drive), anote lo que va avanzando y, cuando esté completo, márquelo como cumplido.</p>';
    E7.forEach(e => {
      h += '<div class="s7-c" style="--c:' + e.c + '" id="s7c' + e.n + '"><div class="s7-h"><div class="s7-n">' + e.n + '</div><div class="s7-tt"><b>' + e.ico + ' ' + E(e.t) + '</b><small>Estándar ' + e.n + ' de 7 · ítem ' + e.cod + (e.a.fecha && e.k === 'ok' ? ' · cumplido el ' + fch(e.a.fecha) : '') + '</small></div><span class="s7-pill">' + e.txt + '</span></div>' +
        '<p class="s7-pide"><i>Lo que pide la norma:</i> ' + E(e.pide) + '</p>' +
        '<details class="s7-ay"><summary>❓ ¿Qué debo subir aquí?</summary><ul>' + e.subir.map(x => '<li>' + E(x) + '</li>').join('') + '</ul></details>' +
        (e.a.nota ? '<p style="font-size:13px;color:#4a5f5a;margin:6px 0">📌 ' + E(e.a.nota) + '</p>' : '') +
        '<div class="s7-ev"><h4>Evidencia cargada (' + e.L.length + ')</h4>' + (e.L.length ? e.L.map(x => '<div class="s7-e"><span>📎 ' + E(x.titulo) + '<small>' + (x.fecha ? fch(x.fecha) : '') + (x.nota ? ' · ' + E(String(x.nota).slice(0, 140)) : '') + '</small></span>' + (x.abrir ? '<button data-abrir="' + E(x.abrir) + '">Abrir</button>' : '') + (x.fuente === 'evi' ? '<button data-s7del="' + x.id + '" title="Quitar esta evidencia">🗑</button>' : '') + '</div>').join('') : '<p class="s7-nada">Todavía no hay evidencia.</p>') +
        (e.av.length ? '<h4 style="margin-top:8px">Avances anotados</h4>' + e.av.slice(0, 4).map(x => '<div class="s7-e av"><span>✏️ ' + E(x.nota || '') + '<small>' + fch(x.fecha) + (x.avance != null ? ' · ' + x.avance + ' %' : '') + (x.por ? ' · ' + E(x.por) : '') + '</small></span><button data-s7del="' + x.id + '" title="Quitar">🗑</button></div>').join('') : '') + '</div>' +
        (puede() ? '<div class="s7-bt"><button style="--b:#0f6f5c" data-s7ev="' + e.n + '">➕ Agregar evidencia</button><button style="--b:#e08a1e" data-s7av="' + e.n + '">✏️ Anotar avance</button>' +
          (e.k === 'ok' ? '<button class="ok" data-s7ok="' + e.n + '" data-v="0">✅ Cumplido · deshacer</button>' : '<button style="--b:#13a37f" data-s7ok="' + e.n + '" data-v="1">✔ Marcar cumplido</button>') + '</div>' : '') + '</div>';
    });
    const MIN = (D.his || []).filter(x => /mintrabajo|ministerio/i.test(x.plataforma || '')).sort((a, b) => b.vigencia - a.vigencia), perSig = rep ? Number(rep.f.slice(0, 4)) - 1 : an;
    h += '<div class="s7-sem" style="margin-top:16px"><h3>🏛️ Reportes al Ministerio del Trabajo</h3>' +
      (MIN.some(x => x.vigencia === perSig) ? '' : '<div style="--c:' + (dRep != null && dRep <= 30 ? COL.rojo : COL.amar) + '"><b>Pendiente</b><span style="flex:1">Periodo ' + perSig + ' · reportar la autoevaluación y el plan de mejora antes del ' + (rep ? fch(rep.f) : '31 de marzo') + '</span>' + (puede() ? '<button class="sg-mini" data-ir="hist">Registrar</button>' : '') + '</div>') +
      MIN.map(x => '<div style="--c:' + COL.verde + '"><b>' + x.vigencia + '</b><span style="flex:1">' + (x.puntaje != null ? '<b style="min-width:0;color:#13a37f">' + x.puntaje + ' %</b> · ' : '') + E(x.nivel || '') + (x.radicado ? ' · Radicado <b style="min-width:0;color:#18322c">' + E(x.radicado) + '</b>' : '') + '<br><small class="muted">Reportado el ' + fch(x.fecha_reporte) + (x.responsable_sst ? ' · Responsable: ' + E(x.responsable_sst) : '') + (x.trabajadores ? ' · ' + x.trabajadores + ' trabajadores' : '') + '</small></span>' + ((x.soporte_drive || x.soporte_ruta || x.soporte_url) ? '<button class="sg-mini" data-abrir="' + E(x.soporte_drive || x.soporte_ruta || x.soporte_url) + '">📎 Ver</button>' : '') + '</div>').join('') +
      (MIN.length ? '' : '<div><span class="muted">Todavía no hay reportes registrados.</span></div>') + '<div style="border:0"><button class="sg-mini" data-ir="hist">🗂 Ver todo el historial (también ARL)</button></div></div>';
    h += '<h3 style="margin:18px 0 4px">Además de los 7 estándares</h3><div class="s7-mas">' +
      '<button data-ir="auto"><span style="font-size:24px">📝</span><b>Autoevaluación anual</b><small>Se califica cada año y se reporta al Ministerio del Trabajo antes del 31 de marzo.</small></button>' +
      '<button data-ir="hist"><span style="font-size:24px">🗂</span><b>Reportes enviados</b><small>Historial de lo reportado cada año, con su soporte.</small></button>' +
      '<button data-ir="comites"><span style="font-size:24px">🤝</span><b>Vigía de SST</b><small>' + (vig ? E(vig.estado || '') + (vig.hasta ? ' · periodo hasta ' + fch(vig.hasta) : '') : 'Elegirlo en enero con votación de los trabajadores (periodo de 2 años).') + '</small></button>' +
      '<button data-ir="docs"><span style="font-size:24px">📁</span><b>Documentos</b><small>Política, reglamento, manual y demás documentos del SG-SST.</small></button></div>' +
      '<p class="muted" style="font-size:12px">El semáforo: ✅ cumple = marcado como cumplido · 🟡 en proceso = ya tiene evidencia o avances pero falta completar · 🔴 falta = no hay nada. Nada se da por cumplido hasta que alguien lo marque.</p></div>';
    const s = sec(); s.innerHTML = h; enlazar(s);
    const est = k => E7.find(x => x.n === Number(k));
    s.querySelectorAll('[data-s7ev]').forEach(b => b.onclick = () => evidencia7(est(b.dataset.s7ev), an));
    s.querySelectorAll('[data-s7av]').forEach(b => b.onclick = () => avance7(est(b.dataset.s7av), an));
    s.querySelectorAll('[data-s7ok]').forEach(b => b.onclick = () => cumplido7(est(b.dataset.s7ok), an, b.dataset.v === '1'));
    s.querySelectorAll('[data-s7del]').forEach(b => b.onclick = async () => { if (!confirm('¿Quitar este registro? (no borra el archivo del Drive)')) return; try { await borrar('sgsst_evidencias', Number(b.dataset.s7del)); T('✓ Quitado'); VISTAS.inicio(); } catch (z) { T('No se pudo: ' + z.message, 6000); } });
    const rap = s.querySelector('[data-s7rap]'); if (rap) rap.onclick = () => { const f = E7.find(x => x.k === 'falta') || E7.find(x => x.k === 'proc'); if (!f) return T('¡Los 7 estándares están cumplidos!'); const c = $('s7c' + f.n); c.scrollIntoView({ behavior: 'smooth', block: 'start' }); const d = c.querySelector('details'); if (d) d.open = true; T('Empiece por el estándar ' + f.n + ': ' + f.t); };
  };
  function evidencia7(e, an) {
    ficha('➕ Evidencia · ' + e.n + '. ' + e.t, [
      { k: 'tipo', l: '¿Cómo la va a cargar?', t: 'op', req: true, ay: 'Lo que pide aquí: ' + e.subir.join(' · '), o: [['ARCHIVO', '📷 Subir foto o PDF', 'Desde el celular o el computador'], ['ENLACE', '🔗 Pegar el enlace del Drive', 'Si el documento ya está en el Drive']] },
      { k: 'titulo', l: '¿Qué documento es?', t: 'texto', req: true, ay: 'Ej.: «Planilla PILA de noviembre 2026», «Lista de asistencia capacitación de extintores».' },
      { k: 'url', l: 'Pegue aquí el enlace del Drive', t: 'texto', req: true, si: v => v.tipo === 'ENLACE', ay: 'En el Drive: clic derecho al archivo → Compartir → Copiar enlace.' },
      { k: 'fecha', l: 'Fecha del documento', t: 'fecha', def: hoy() },
      { k: 'nota', l: 'Nota (opcional)', t: 'area', ay: 'Algo que deba saber quien lo revise.' }
    ], { anio: an, codigo: e.cod }, async v => {
      if (v.tipo === 'ARCHIVO' && !v.ruta) throw new Error('Falta subir el archivo (botón «Subir foto o PDF»).');
      await guardar('sgsst_evidencias', { anio: an, codigo: e.cod, tipo: v.tipo, titulo: v.titulo, url: v.tipo === 'ENLACE' ? v.url : null, ruta: v.tipo === 'ARCHIVO' ? v.ruta : null, fecha: v.fecha, nota: v.nota });
      VISTAS.inicio();
    }, { pie: v => v.tipo === 'ARCHIVO' ? archivoPie('EST7/' + e.cod, 'ruta', v.ruta) : '' });
  }
  function avance7(e, an) {
    ficha('✏️ Avance · ' + e.n + '. ' + e.t, [
      { k: 'nota', l: '¿Qué se hizo o qué falta?', t: 'area', req: true, ay: 'Escriba en palabras sencillas. Ej.: «Pedí a la ARL la capacitación de extintores para el 15 de enero».' },
      { k: 'avance', l: '¿Cuánto lleva este estándar?', t: 'op', o: [[25, '25 % · Apenas empezando'], [50, '50 % · La mitad'], [75, '75 % · Casi listo'], [90, '90 % · Solo falta revisar']] },
      { k: 'fecha', l: 'Fecha', t: 'fecha', def: hoy() }
    ], {}, async v => { await guardar('sgsst_evidencias', { anio: an, codigo: e.cod, tipo: 'AVANCE', titulo: 'Avance', nota: v.nota, avance: v.avance, fecha: v.fecha }); VISTAS.inicio(); }, { todo: true });
  }
  async function cumplido7(e, an, si) {
    if (si && !e.L.length && !confirm('Este estándar no tiene evidencia cargada.\n\nPara la auditoría hay que tener el soporte. ¿Marcarlo cumplido de todas formas?')) return;
    if (!confirm(si ? '¿Marcar «' + e.t + '» como CUMPLIDO para ' + an + '?' : '¿Quitarle el «cumplido» a «' + e.t + '»? (queda por verificar; no se borra la evidencia)')) return;
    try { await guardar('sgsst_autoeval', { anio: an, codigo: e.cod, estado: si ? 'CUMPLE' : 'POR VERIFICAR', fecha: hoy(), responsable: quien() }); T(si ? '✅ Marcado como cumplido' : 'Listo: quedó por verificar'); VISTAS.inicio(); }
    catch (z) { T('No se pudo guardar: ' + z.message, 7000); }
  }
})();
