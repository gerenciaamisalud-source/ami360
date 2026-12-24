/* AMI SALUD 360 Nube · OBLIGATORIOS DE LA IPS (v318 · 24 dic 2026)
   Centro único de lo obligatorio que no estaba en el 360: reportes a entes de control, participación social, PGIRASA,
   comités, interdependencia, control especial, datos personales, mantenimiento y adherencia a guías.
   Este archivo es el motor común (menú, tablero, formulario paso a paso, archivos). Cada módulo vive en su propio archivo
   (mod_rep, mod_partsoc, mod_pgirasa, mod_comites, mod_interdep, mod_ctrlesp, mod_datos, mod_mto, mod_gpc) y se registra con OB.mod().
   Usa de index.html: sb, YO, irA, TITULOS, PERMISOS, toast. Archivos: bucket privado «calidad», carpeta OBLIG/.
   Aquí NO hay datos personales: todo sale de la base (RLS: lee el personal; escriben gerencia y calidad). */
(function () {
  if (window.AMIOB) return;
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const yo = () => { try { return YO; } catch (e) { return window.YO; } };
  const rol = () => (yo() || {}).rol || '';
  const quien = () => { const u = yo() || {}; return (u.nombre || u.email || 'usuario') + ''; };
  const fch = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 864e5) : null;
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const sumaDias = (f, n) => { const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
  const sumaMeses = (f, n) => { const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); d.setMonth(d.getMonth() + n); return ymd(d); };
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const COL = { verde: '#13a37f', amar: '#e3a21a', rojo: '#d64545', gris: '#9aaba7', azul: '#2e6fbd', morado: '#6f58b0' };
  const ESCRIBEN = ['GERENCIA', 'CALIDAD'];
  const escribe = (extra) => ESCRIBEN.concat(extra || []).indexOf(rol()) >= 0;

  /* semáforo por fecha límite: [color, texto] */
  function sem(f, hecho, aviso) {
    if (hecho) return [COL.verde, '✔ Al día'];
    if (!f) return [COL.amar, 'Sin fecha'];
    const d = dias(f), a = aviso == null ? 15 : aviso;
    if (d < 0) return [COL.rojo, 'Vencido hace ' + (-d) + ' d'];
    if (d === 0) return [COL.rojo, 'Vence hoy'];
    if (d <= a) return [COL.amar, 'Vence en ' + d + ' d'];
    return [COL.verde, 'Faltan ' + d + ' d'];
  }

  /* ---------- datos ---------- */
  async function tabla(t, orden, filtro) {
    let qy = sb.from(t).select('*'); if (filtro) qy = filtro(qy);
    if (orden) orden.split(',').forEach(o => { const [c, d] = o.trim().split(' '); qy = qy.order(c, { ascending: d !== 'desc', nullsFirst: false }); });
    const all = []; let desde = 0;
    while (true) { const { data, error } = await qy.range(desde, desde + 999); if (error) throw new Error(t + ': ' + error.message); all.push(...(data || [])); if (!data || data.length < 1000) break; desde += 1000; }
    return all;
  }
  const tablaSuave = (t, orden, filtro) => tabla(t, orden, filtro).catch(() => []);
  async function guardar(t, obj, opc) {
    opc = opc || {}; const pk = opc.pk || 'id';
    const o = Object.assign({}, obj); delete o.creado; Object.keys(o).forEach(k => { if (k.indexOf('_tmp') >= 0) delete o[k]; });
    if (!opc.sinPor) o.por = quien(); if (!opc.sinAct) o.actualizado = new Date().toISOString();
    let r;
    if (opc.upsert) r = await sb.from(t).upsert(o, { onConflict: opc.upsert }).select().single();
    else if (obj[pk] != null && !opc.insertar) r = await sb.from(t).update(o).eq(pk, obj[pk]).select().single();
    else { if (pk === 'id') delete o.id; r = await sb.from(t).insert(o).select().single(); }
    if (r.error) throw new Error(r.error.message); return r.data;
  }
  async function borrar(t, id, pk) { const r = await sb.from(t).delete().eq(pk || 'id', id); if (r.error) throw new Error(r.error.message); }

  /* tarea en Calidad (q_tareas) con referencia única: no la duplica */
  async function tarea(ref, fila) {
    const ya = await sb.from('q_tareas').select('id,estado').eq('ref', ref).limit(1);
    if (ya.data && ya.data.length) return { ya: true };
    const r = await sb.from('q_tareas').insert(Object.assign({ ref, estado: 'PENDIENTE', prioridad: 'MEDIA', por: quien() }, fila));
    if (r.error) throw new Error(r.error.message); return { ya: false };
  }
  async function cerrarTarea(ref, evidencia) {
    if (!ref) return; await sb.from('q_tareas').update({ estado: 'CUMPLIDA', hecha_en: new Date().toISOString(), evidencia: evidencia || 'Registrado en Obligatorios de la IPS' }).eq('ref', ref);
  }

  /* ---------- archivos ---------- */
  function subir(carpeta) {
    return new Promise(ok => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,application/pdf,.doc,.docx,.xls,.xlsx';
      i.onchange = async () => { const f = i.files[0]; if (!f) return ok(null); if (f.size > 15e6) { T('El archivo pesa más de 15 MB.'); return ok(null); }
        const ruta = 'OBLIG/' + carpeta + '/' + Date.now() + '_' + f.name.replace(/[^\w.\-]+/g, '_').slice(-80);
        T('Subiendo…'); const up = await sb.storage.from('calidad').upload(ruta, f, { contentType: f.type || 'application/octet-stream' });
        if (up.error) { T('No se pudo subir: ' + up.error.message, 6000); return ok(null); } T('✓ Archivo guardado'); ok(ruta); };
      i.click();
    });
  }
  async function abrir(x) {
    if (!x) return; if (/^https?:/.test(x)) return window.open(x, '_blank', 'noopener');
    const ruta = String(x).replace(/^calidad\//, '');
    const { data, error } = await sb.storage.from('calidad').createSignedUrl(ruta, 600); if (error) return T('No se pudo abrir: ' + error.message);
    window.open(data.signedUrl, '_blank', 'noopener');
  }
  const btnArch = (x, txt) => x ? '<button class="ob-mini" data-abrir="' + E(x) + '">📎 ' + E(txt || 'Ver') + '</button>' : '';
  const archivoPie = (carpeta, campo, ruta, titulo) => '<div style="margin-top:12px;padding:10px;border:1.5px dashed #cfe0db;border-radius:12px"><b style="font-size:14px">📎 ' + E(titulo || 'Soporte') + '</b><br>' +
    (ruta ? btnArch(ruta, 'Ver el archivo guardado') + '<br>' : '<small class="muted">Sin archivo todavía.</small><br>') +
    '<button type="button" class="btn sec peq" style="margin-top:6px" data-subir="' + E(carpeta) + '" data-campo="' + E(campo) + '">' + (ruta ? 'Cambiar archivo' : 'Subir foto o PDF') + '</button></div>';

  /* ---------- estilos ---------- */
  function estilos() {
    if ($('obCss')) return; const st = document.createElement('style'); st.id = 'obCss';
    st.textContent = `.ob{max-width:1100px;margin:0 auto}.ob-hero{background:linear-gradient(135deg,#0b4f43,#0f6f5c 55%,#13a37f);color:#fff;border-radius:20px;padding:16px 18px;margin-bottom:12px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.ob-hero h2{margin:0;font-size:21px}.ob-hero p{margin:4px 0 0;opacity:.93;font-size:13.5px}.ob-hero .big{font-size:40px;line-height:1}
.ob-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:10px 0}.ob-tile{background:#fff;border:1.5px solid #dfe9e6;border-left:6px solid var(--c,#13a37f);border-radius:16px;padding:13px 12px;cursor:pointer;text-align:left;font:inherit;min-height:104px;position:relative}.ob-tile:hover{box-shadow:0 4px 14px #0001;border-color:#13a37f}
.ob-tile .i{font-size:26px}.ob-tile b{display:block;font-size:15px;color:#123f37;margin-top:3px}.ob-tile small{color:#5d6f6b;font-size:12px;display:block}.ob-tile .st{font-weight:700;color:var(--c,#0f6f5c);margin-top:4px}
.ob-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.ob-top h2{margin:0;font-size:20px;flex:1;min-width:200px}
.ob-r{background:#fff;border:1.5px solid #e3ecea;border-left:6px solid var(--c,#9aaba7);border-radius:12px;padding:10px 12px;margin:7px 0;cursor:pointer}.ob-r:hover{background:#f8fbfa}.ob-r b{font-size:14.5px}.ob-r small{display:block;color:#5d6f6b;font-size:12.5px;margin-top:2px}
.ob-r.gris{opacity:.6}.ob-pill{float:right;font-size:12px;font-weight:700;color:#fff;background:var(--c,#9aaba7);border-radius:20px;padding:2px 9px;margin-left:8px;white-space:nowrap}
.ob-f{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}.ob-f button{border:1.5px solid #cfe0db;background:#fff;border-radius:20px;padding:6px 12px;cursor:pointer;font-size:13px}.ob-f button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}
.ob-mini{border:1px solid #cfe0db;background:#f7faf9;border-radius:8px;padding:3px 8px;font-size:12px;cursor:pointer;margin:2px 4px 0 0}
.ob-al{border-radius:12px;padding:9px 12px;margin:6px 0;font-size:14px;display:flex;gap:8px;align-items:flex-start;cursor:pointer}.ob-al.rojo{background:#fde3e0;color:#8f2418}.ob-al.amar{background:#fff3dd;color:#7a4b00}.ob-al.verde{background:#e0f5ec;color:#0f6f5c}.ob-al.info{background:#e6eefb;color:#1d4f91}
.ob-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:8px 0}.ob-kpi div{background:#fff;border:1.5px solid #e3ecea;border-radius:12px;padding:10px}.ob-kpi b{font-size:22px;display:block;color:#123f37}.ob-kpi small{color:#5d6f6b;font-size:12px}
.ob-dlg{position:fixed;inset:0;background:#05221ccc;z-index:1004;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:10px}.ob-box{background:#fff;border-radius:18px;max-width:640px;width:100%;padding:16px 18px;margin:8px 0 40px;box-shadow:0 10px 40px #0004}.ob-box.ancho{max-width:1000px}
.ob-paso small.k{color:#5d6f6b}.ob-paso h3{margin:6px 0 4px;font-size:19px;color:#123f37}.ob-paso p.ay{margin:0 0 10px;color:#4a5e59;font-size:13.5px}
.ob-op{display:grid;gap:8px;margin:8px 0}.ob-op button{border:2px solid #cfe0db;background:#fff;border-radius:14px;padding:13px 14px;font-size:15.5px;text-align:left;cursor:pointer}.ob-op button.on{border-color:#0f6f5c;background:#e8f7f1;font-weight:700}.ob-op button small{display:block;font-weight:400;color:#5d6f6b;font-size:12.5px;margin-top:2px}
.ob-paso input,.ob-paso select,.ob-paso textarea{width:100%;box-sizing:border-box;padding:12px;border:1.5px solid #cfdcd8;border-radius:12px;font-size:16px}.ob-paso textarea{min-height:110px}
.ob-nav{display:flex;gap:8px;justify-content:space-between;margin-top:14px;flex-wrap:wrap}.ob-nav .btn{min-width:120px;padding:13px 18px;font-size:16px}
.ob-prog{height:6px;background:#eef3f1;border-radius:6px;overflow:hidden;margin:6px 0 10px}.ob-prog i{display:block;height:100%;background:#13a37f}
.ob-tabla{width:100%;border-collapse:collapse;font-size:13px;background:#fff}.ob-tabla th,.ob-tabla td{border:1px solid #e3ecea;padding:6px;text-align:center}.ob-tabla th{background:#f1f7f5}.ob-tabla td:first-child,.ob-tabla th:first-child{text-align:left}
.ob-cal{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.ob-mes{background:#fff;border:1.5px solid #e3ecea;border-radius:14px;padding:10px}.ob-mes h4{margin:0 0 6px;color:#0f6f5c}
.ob-chip{display:block;border-left:5px solid var(--c);background:#f8fbfa;border-radius:8px;padding:5px 8px;margin:4px 0;font-size:12.5px;cursor:pointer}.ob-chip:hover{background:#eef6f3}
.ob-bar{height:9px;background:#eef3f1;border-radius:9px;overflow:hidden;margin-top:6px}.ob-bar i{display:block;height:100%;background:var(--c,#13a37f)}
.ob-sec{margin:16px 0 6px;font-size:16px;color:#123f37}
@media(max-width:600px){.ob-tiles{grid-template-columns:repeat(2,1fr)}.ob-tile{min-height:96px}.ob-tile small.d{display:none}}
@media print{.side,header,.ob-top button,.ob-noprint{display:none!important}}`;
    document.head.appendChild(st);
  }

  /* ---------- ventana simple ---------- */
  function ventana(html, ancho) {
    estilos(); const d = document.createElement('div'); d.className = 'ob-dlg'; d.innerHTML = '<div class="ob-box' + (ancho ? ' ancho' : '') + '">' + html + '</div>'; document.body.appendChild(d);
    d.onclick = e => { if (e.target === d) d.remove(); }; d.cerrar = () => d.remove();
    d.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = () => d.remove());
    d.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => abrir(b.dataset.abrir));
    return d;
  }

  /* ---------- formulario paso a paso (una cosa por pantalla) ----------
     campos: {k, l, t:'texto|area|fecha|num|op|si|lista', o:[[valor,etiqueta,ayuda]], ay, req, si:(v)=>bool, def}
     extra: {pie:(v)=>html, borrar:async(v), todo:bool} */
  function ficha(titulo, campos, obj, alGuardar, extra) {
    estilos(); const v = Object.assign({}, obj || {}); campos.forEach(c => { if (v[c.k] == null && c.def != null) v[c.k] = typeof c.def === 'function' ? c.def(v) : c.def; });
    let i = 0, todo = !!(extra && extra.todo);
    const visibles = () => campos.filter(c => !c.si || c.si(v));
    const d = document.createElement('div'); d.className = 'ob-dlg'; d.innerHTML = '<div class="ob-box"></div>'; document.body.appendChild(d);
    const box = d.firstChild; const cerrar = () => d.remove();
    d.onclick = e => { if (e.target === d) cerrar(); };
    function leer() { box.querySelectorAll('[data-k]').forEach(el => { const k = el.dataset.k, c = campos.find(x => x.k === k); if (!c || c.t === 'op' || c.t === 'si') return; let x = el.value; if (c.t === 'num') x = x === '' ? null : Number(String(x).replace(',', '.')); else if (x === '') x = null; v[k] = x; }); }
    function input(c) {
      if (c.t === 'op' || c.t === 'si') { const o = c.t === 'si' ? [[true, 'Sí'], [false, 'No']] : c.o; return '<div class="ob-op" data-op="' + c.k + '">' + o.map(x => '<button type="button" data-v="' + E(JSON.stringify(x[0])) + '"' + (JSON.stringify(v[c.k]) === JSON.stringify(x[0]) ? ' class="on"' : '') + '>' + E(x[1]) + (x[2] ? '<small>' + E(x[2]) + '</small>' : '') + '</button>').join('') + '</div>'; }
      const val = v[c.k] == null ? '' : v[c.k];
      if (c.t === 'area') return '<textarea data-k="' + c.k + '">' + E(val) + '</textarea>';
      if (c.t === 'lista') return '<select data-k="' + c.k + '"><option value="">— Escoja —</option>' + c.o.map(x => '<option value="' + E(x[0]) + '"' + (String(val) === String(x[0]) ? ' selected' : '') + '>' + E(x[1]) + '</option>').join('') + '</select>';
      return '<input data-k="' + c.k + '" type="' + (c.t === 'fecha' ? 'date' : c.t === 'num' ? 'number' : 'text') + '" value="' + E(String(val).slice(0, c.t === 'fecha' ? 10 : 9999)) + '"' + (c.t === 'num' ? ' inputmode="decimal" step="any"' : '') + (c.ph ? ' placeholder="' + E(c.ph) + '"' : '') + '>';
    }
    function pintar() {
      const V = visibles(); if (i >= V.length) i = V.length - 1; if (i < 0) i = 0;
      const pie = (extra && extra.pie) ? extra.pie(v) : '';
      if (todo) {
        box.innerHTML = '<div class="ob-paso"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3 style="margin:0">' + E(titulo) + '</h3><button class="btn sec peq" data-modo>Paso a paso</button></div>' +
          V.map(c => '<div style="margin-top:10px"><b style="font-size:14px">' + E(c.l) + (c.req ? ' *' : '') + '</b>' + (c.ay ? '<p class="ay">' + E(c.ay) + '</p>' : '') + input(c) + '</div>').join('') + pie +
          '<div class="ob-nav"><button class="btn sec" data-x>Cancelar</button>' + (extra && extra.borrar ? '<button class="btn roj" data-del>Borrar</button>' : '') + '<button class="btn" data-ok>✔ Guardar</button></div></div>';
      } else {
        const c = V[i];
        box.innerHTML = '<div class="ob-paso"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><small class="k">' + E(titulo) + ' · ' + (i + 1) + ' de ' + V.length + '</small><button class="btn sec peq" data-modo>Ver todo junto</button></div>' +
          '<div class="ob-prog"><i style="width:' + Math.round(100 * (i + 1) / V.length) + '%"></i></div><h3>' + E(c.l) + (c.req ? ' *' : '') + '</h3>' + (c.ay ? '<p class="ay">' + E(c.ay) + '</p>' : '') + input(c) + (i === V.length - 1 ? pie : '') +
          '<div class="ob-nav"><button class="btn sec" data-at>' + (i ? '⬅ Atrás' : 'Cancelar') + '</button>' + (i < V.length - 1 ? '<button class="btn" data-sig>Siguiente ➡</button>' : '<button class="btn" data-ok>✔ Guardar</button>') + '</div>' +
          (extra && extra.borrar && i === V.length - 1 ? '<p style="text-align:center;margin:10px 0 0"><button class="btn roj peq" data-del>Borrar este registro</button></p>' : '') + '</div>';
        const f = box.querySelector('input:not([type=date]),textarea,select'); if (f) setTimeout(() => f.focus(), 50);
      }
      box.querySelectorAll('[data-op]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { leer(); v[g.dataset.op] = JSON.parse(b.dataset.v); if (!todo && i < visibles().length - 1) { i++; } pintar(); }));
      box.querySelectorAll('input').forEach(el => el.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const s = box.querySelector('[data-sig]') || box.querySelector('[data-ok]'); s && s.click(); } });
      const q = s => box.querySelector(s);
      q('[data-modo]').onclick = () => { leer(); todo = !todo; pintar(); };
      if (q('[data-at]')) q('[data-at]').onclick = () => { leer(); if (i) { i--; pintar(); } else cerrar(); };
      if (q('[data-x]')) q('[data-x]').onclick = cerrar;
      if (q('[data-sig]')) q('[data-sig]').onclick = () => { leer(); const c = visibles()[i]; if (c.req && (v[c.k] == null || v[c.k] === '')) return T('Este dato es obligatorio.'); i++; pintar(); };
      if (q('[data-del]')) q('[data-del]').onclick = async () => { if (!confirm('¿Borrar este registro? No se puede deshacer.')) return; try { await extra.borrar(v); cerrar(); T('Borrado'); } catch (e) { T('No se pudo borrar: ' + e.message, 6000); } };
      if (q('[data-ok]')) q('[data-ok]').onclick = async () => { leer(); const falta = visibles().find(c => c.req && (v[c.k] == null || v[c.k] === '')); if (falta) return T('Falta: ' + falta.l); const b = q('[data-ok]'); b.disabled = true; b.textContent = 'Guardando…';
        try { await alGuardar(v); cerrar(); T('✓ Guardado'); } catch (e) { b.disabled = false; b.textContent = '✔ Guardar'; T('No se pudo guardar: ' + e.message, 7000); } };
      box.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => abrir(b.dataset.abrir));
      box.querySelectorAll('[data-subir]').forEach(b => b.onclick = async () => { leer(); const r = await subir(b.dataset.subir); if (r) { v[b.dataset.campo || 'archivo_ruta'] = r; pintar(); } });
      if (extra && extra.enlazar) extra.enlazar(box, v, () => { leer(); pintar(); });
    }
    pintar();
  }

  /* ---------- registro de módulos y navegación ---------- */
  const MODS = [];
  const S = { mod: null, vista: 'inicio', arg: null };
  const sec = () => $('t-oblig');
  function visiblesPara() {
    const r = rol(); if (r === 'GERENCIA' || r === 'CALIDAD') return MODS;
    return MODS.filter(m => (m.roles || []).indexOf(r) >= 0);
  }
  function marco(titulo, cuerpo, botones, sinVolver) {
    const m = MODS.find(x => x.id === S.mod);
    const volver = sinVolver ? '' : (S.vista !== 'inicio' && m ? '<button class="btn sec peq" data-ir="' + m.id + ':inicio">⬅ ' + E(m.corto || m.nom) + '</button>' : '<button class="btn sec peq" data-hub>⬅ Obligatorios</button>');
    return '<div class="ob"><div class="ob-top">' + volver + '<h2>' + titulo + '</h2>' + (botones || '') + '</div>' + cuerpo + '</div>';
  }
  function enlazar(el) {
    el = el || sec();
    el.querySelectorAll('[data-ir]').forEach(b => b.onclick = e => { e.stopPropagation(); const [m, v, a] = b.dataset.ir.split(':'); ir(m, v || 'inicio', a); });
    el.querySelectorAll('[data-hub]').forEach(b => b.onclick = () => hub());
    el.querySelectorAll('[data-abrir]').forEach(b => b.onclick = e => { e.stopPropagation(); abrir(b.dataset.abrir); });
    el.querySelectorAll('[data-irmenu]').forEach(b => b.onclick = e => { e.stopPropagation(); try { irA(b.dataset.irmenu); } catch (x) {} });
  }
  async function ir(modId, vista, arg) {
    const m = MODS.find(x => x.id === modId); if (!m) return hub();
    S.mod = modId; S.vista = vista || 'inicio'; S.arg = arg; window.scrollTo(0, 0); estilos();
    const s = sec(); if (!s) return;
    const fn = (m.vistas || {})[S.vista] || (m.vistas || {}).inicio;
    try { s.innerHTML = '<p class="muted">Cargando…</p>'; await fn(s, arg); enlazar(s); }
    catch (e) { s.innerHTML = marco(E(m.nom), '<div class="aviso mal">No se pudo cargar: ' + E(e.message) + '</div>'); enlazar(s); }
  }
  function refrescar() { if (S.mod) ir(S.mod, S.vista, S.arg); else hub(); }

  async function hub() {
    S.mod = null; S.vista = 'inicio'; estilos(); const s = sec(); if (!s) return;
    const L = visiblesPara();
    if (!L.length) { s.innerHTML = '<div class="aviso info">Este módulo lo manejan gerencia y calidad.</div>'; return; }
    s.innerHTML = '<p class="muted">Cargando lo obligatorio…</p>';
    const res = await Promise.all(L.map(async m => { try { return await (m.resumen ? m.resumen() : null); } catch (e) { return { txt: 'No se pudo leer', c: COL.gris, alertas: [] }; } }));
    const AL = []; res.forEach((r, i) => ((r && r.alertas) || []).forEach(a => AL.push(Object.assign({ mod: L[i].id }, a))));
    AL.sort((a, b) => (a.c === 'rojo' ? 0 : 1) - (b.c === 'rojo' ? 0 : 1));
    const rojos = AL.filter(a => a.c === 'rojo').length;
    s.innerHTML = '<div class="ob"><div class="ob-hero"><span class="big">📋</span><div style="flex:1;min-width:220px"><h2>Obligatorios de la IPS</h2><p>Todo lo que la ley le pide a AMI SALUD y que el verificador revisa con evidencia: reportes, comités, residuos, contratos de apoyo, datos personales, mantenimiento y guías. Toque un cuadro para entrar.</p></div>' +
      '<div style="text-align:center"><b style="font-size:30px;display:block">' + rojos + '</b><small>vencidos o urgentes</small></div></div>' +
      '<div class="ob-tiles">' + L.map((m, i) => { const r = res[i] || {}; return '<button class="ob-tile" style="--c:' + (r.c || COL.verde) + '" data-ir="' + m.id + ':inicio"><span class="i">' + m.ico + '</span><b>' + E(m.nom) + '</b><small class="d">' + E(m.desc || '') + '</small><small class="st">' + E(r.txt || '') + '</small></button>'; }).join('') + '</div>' +
      '<h3 class="ob-sec">🔔 Lo que hay que atender (' + AL.length + ')</h3>' + (AL.length ? AL.slice(0, 40).map(a => '<div class="ob-al ' + (a.c || 'amar') + '" data-ir="' + a.mod + ':' + (a.vista || 'inicio') + '">' + (a.c === 'rojo' ? '⛔' : a.c === 'info' ? 'ℹ️' : '⚠️') + ' <span>' + E(a.t) + '</span></div>').join('') : '<div class="ob-al verde">✔ Nada urgente por ahora.</div>') +
      '<p class="muted" style="font-size:12px;margin-top:14px">Todo arranca vacío o «pendiente»: nada se da por cumplido hasta que se suba la evidencia. Lo que dice «por confirmar» hay que verificarlo con la entidad antes de activarlo.</p></div>';
    enlazar(s);
  }
  window.obEntrar = function (mod, vista) { estilos(); if (mod) return ir(mod, vista); if (S.mod) return ir(S.mod, S.vista, S.arg); hub(); };

  /* ---------- se monta en el menú (sin tocar las funciones del index) ---------- */
  function montar() {
    try { if (typeof TITULOS !== 'undefined' && !TITULOS.oblig) TITULOS.oblig = 'Obligatorios de la IPS'; } catch (e) {}
    try {
      if (typeof PERMISOS !== 'undefined') {
        ['CALIDAD', 'FARMACIA', 'SERVICIOS GENERALES'].forEach(r => { if (PERMISOS[r] && PERMISOS[r].indexOf('oblig') < 0) PERMISOS[r].push('oblig'); });
      }
    } catch (e) {}
    const nav = $('tabs');
    if (nav && !nav.querySelector('[data-t="oblig"]')) {
      const b = document.createElement('button'); b.dataset.t = 'oblig'; b.innerHTML = '<span class="ico">📋</span>Obligatorios de la IPS';
      const ref = nav.querySelector('[data-t="sgsst"]') || nav.querySelector('[data-t="scal"]');
      if (ref && ref.nextSibling) nav.insertBefore(b, ref.nextSibling); else nav.appendChild(b);
      b.onclick = () => { try { irA('oblig'); } catch (e) {} };
    }
    if (!$('t-oblig')) { const ref = $('t-sgsst') || $('t-scal'); const se = document.createElement('section'); se.id = 't-oblig'; se.className = 'oculto'; if (ref && ref.parentNode) ref.parentNode.insertBefore(se, ref.nextSibling); }
    const s = $('t-oblig');
    if (s && !s.dataset.obs) { s.dataset.obs = '1'; let antes = true; new MutationObserver(() => { const oc = s.classList.contains('oculto'); if (antes && !oc) window.obEntrar(); antes = oc; }).observe(s, { attributes: true, attributeFilter: ['class'] }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();

  window.AMIOB = {
    mod: def => { if (!MODS.find(m => m.id === def.id)) { MODS.push(def); MODS.sort((a, b) => (a.orden || 99) - (b.orden || 99)); } },
    $, E, T, hoy, yo, rol, quien, fch, dias, ymd, sumaDias, sumaMeses, MESES, COL, sem, escribe,
    tabla, tablaSuave, guardar, borrar, tarea, cerrarTarea, subir, abrir, btnArch, archivoPie, ventana, ficha, marco, enlazar, ir, hub, refrescar, estilos,
    get S() { return S; }
  };
})();
