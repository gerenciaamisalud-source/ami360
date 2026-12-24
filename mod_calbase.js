/* AMI SALUD 360 Nube · BASE COMÚN DE LOS MÓDULOS NUEVOS DE CALIDAD (v318 · 24 dic 2026)
   Herramientas compartidas por mod_segpac.js (seguridad del paciente), mod_docmaestro.js (listado maestro),
   mod_capind.js (inducción y capacitación) y mod_pamec.js (PAMEC de punta a punta):
   formulario paso a paso (una pregunta por pantalla, fácil desde el celular), página a pantalla completa,
   carga y guardado en Supabase, archivos en el bucket privado «calidad» y PDF con membrete.
   También pone, arriba de «Sistema de calidad», la fila de cuadros de estos módulos.
   Aquí NO hay datos personales: todo sale de la base. */
(function () {
  if (window.CB) return;
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : alert(t));
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const yo = () => { try { return YO; } catch (e) { return window.YO; } };
  const rol = () => ((yo() || {}).rol || '');
  const puede = roles => { const r = rol(); return !!r && (roles || ['GERENCIA', 'CALIDAD']).indexOf(r) >= 0; };
  const quien = () => { const u = yo() || {}; return (u.nombre || u.email || 'usuario') + ''; };
  const fch = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const dias = f => f ? Math.round((new Date(String(f).slice(0, 10) + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 864e5) : null;
  const sumaDias = (f, n) => { const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const sumaMeses = (f, n) => { const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 10); };
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const COL = { verde: '#13a37f', amar: '#e3a21a', rojo: '#d64545', gris: '#9aaba7', azul: '#2e6fbd', nar: '#e8742a' };
  const drive = id => 'https://drive.google.com/file/d/' + id + '/view';

  /* ---------- datos ---------- */
  async function tabla(t, orden, filtro) {
    let qy = sb.from(t).select('*'); if (filtro) qy = filtro(qy);
    if (orden) orden.split(',').forEach(o => { const [c, d] = o.trim().split(' '); qy = qy.order(c, { ascending: d !== 'desc', nullsFirst: false }); });
    const all = []; let desde = 0;
    while (true) { const { data, error } = await qy.range(desde, desde + 999); if (error) throw new Error(t + ': ' + error.message); all.push(...(data || [])); if (!data || data.length < 1000) break; desde += 1000; }
    return all;
  }
  /* guarda: si trae id actualiza, si no inserta. opc: {sinAct:true} para tablas sin columna «actualizado», {onConflict:'col'} para upsert */
  async function guardar(t, obj, opc) {
    opc = opc || {}; const o = Object.assign({}, obj); delete o.creado; if (!opc.sinPor) o.por = quien(); if (!opc.sinAct) o.actualizado = new Date().toISOString();
    Object.keys(o).forEach(k => { if (k.indexOf('_') === 0) delete o[k]; });
    let r;
    if (opc.onConflict) r = await sb.from(t).upsert(o, { onConflict: opc.onConflict }).select().single();
    else if (o.id != null) { const id = o.id; delete o.id; r = await sb.from(t).update(o).eq('id', id).select().single(); }
    else { delete o.id; r = await sb.from(t).insert(o).select().single(); }
    if (r.error) throw new Error(r.error.message); return r.data;
  }
  async function borrar(t, id) { const r = await sb.from(t).delete().eq('id', id); if (r.error) throw new Error(r.error.message); }

  /* ---------- archivos (bucket privado «calidad») ---------- */
  function subir(carpeta) {
    return new Promise(ok => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,application/pdf,.doc,.docx,.xls,.xlsx';
      i.onchange = async () => { const f = i.files[0]; if (!f) return ok(null); if (f.size > 15e6) { T('El archivo pesa más de 15 MB.'); return ok(null); }
        const ruta = carpeta + '/' + Date.now() + '_' + f.name.replace(/[^\w.\-]+/g, '_').slice(-80);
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
  const btnArch = (x, txt) => x ? '<button type="button" class="cb-mini" data-abrir="' + E(x) + '">📎 ' + (txt || 'Ver') + '</button>' : '';

  /* ---------- estilos ---------- */
  function estilos() {
    if ($('cbCss')) return; const st = document.createElement('style'); st.id = 'cbCss';
    st.textContent = `.cb-page{position:fixed;inset:0;background:#f3f7f6;z-index:1002;overflow:auto;-webkit-overflow-scrolling:touch}.cb-wrap{max-width:1100px;margin:0 auto;padding:12px 12px 60px}
.cb-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;position:sticky;top:0;background:#f3f7f6;padding:8px 0;z-index:2}.cb-top h2{margin:0;font-size:20px;flex:1;min-width:180px;color:#123f37}
.cb-hero{background:linear-gradient(135deg,#0b4f43,#0f6f5c 55%,#13a37f);color:#fff;border-radius:20px;padding:16px 18px;display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:center;margin-bottom:12px}
.cb-hero.az{background:linear-gradient(135deg,#123a63,#2e6fbd 60%,#4aa3df)}.cb-hero.mo{background:linear-gradient(135deg,#3d2a6b,#6a4bb3 60%,#9a7be0)}.cb-hero.na{background:linear-gradient(135deg,#7a3b05,#c56a12 60%,#e3a21a)}
.cb-ring{width:104px;height:104px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#fff var(--p),#ffffff33 0)}.cb-ring div{width:80px;height:80px;border-radius:50%;background:#0000002e;display:grid;place-items:center;text-align:center;line-height:1.05}.cb-ring b{font-size:26px;display:block}.cb-ring small{font-size:10.5px;opacity:.9}
.cb-hero h2{margin:0;font-size:21px}.cb-hero p{margin:4px 0 0;opacity:.94;font-size:13.5px}
.cb-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin:10px 0}.cb-tile{background:#fff;border:1.5px solid #dfe9e6;border-radius:16px;padding:13px 12px;cursor:pointer;text-align:left;font:inherit;min-height:92px;color:#123f37}.cb-tile:hover{box-shadow:0 4px 14px #0001;border-color:#13a37f}
.cb-tile .i{font-size:26px}.cb-tile b{display:block;font-size:15px;margin-top:3px}.cb-tile small{color:#5d6f6b;font-size:12px}.cb-tile .n{color:#0f6f5c;font-weight:700;font-size:12px;display:block;margin-top:3px}
.cb-r{background:#fff;border:1.5px solid #e3ecea;border-left:6px solid var(--c,#9aaba7);border-radius:12px;padding:10px 12px;margin:7px 0;cursor:pointer}.cb-r:hover{background:#f8fbfa}.cb-r b{font-size:14.5px}.cb-r small{display:block;color:#5d6f6b;font-size:12.5px;margin-top:2px}
.cb-pill{float:right;font-size:12px;font-weight:700;color:#fff;background:var(--c,#9aaba7);border-radius:20px;padding:2px 9px;margin-left:8px;white-space:nowrap}
.cb-f{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px;align-items:center}.cb-f button,.cb-f select,.cb-f input{border:1.5px solid #cfe0db;background:#fff;border-radius:20px;padding:6px 12px;cursor:pointer;font-size:13px}.cb-f button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}
.cb-mini{border:1px solid #cfe0db;background:#f7faf9;border-radius:8px;padding:3px 8px;font-size:12px;cursor:pointer;margin:4px 4px 0 0}
.cb-al{border-radius:12px;padding:9px 12px;margin:6px 0;font-size:14px;display:flex;gap:8px;align-items:flex-start;cursor:pointer}.cb-al.rojo{background:#fde3e0;color:#8f2418}.cb-al.amar{background:#fff3dd;color:#7a4b00}.cb-al.verde{background:#e0f5ec;color:#0f6f5c}.cb-al.azul{background:#e3eefb;color:#173f6b}
.cb-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:8px 0}.cb-kpi div{background:#fff;border:1.5px solid #e3ecea;border-radius:12px;padding:10px}.cb-kpi b{font-size:22px;display:block;color:#123f37}.cb-kpi small{color:#5d6f6b;font-size:12px}
.cb-card{background:#fff;border:1.5px solid #e3ecea;border-radius:14px;padding:12px 14px;margin:8px 0}.cb-card h3{margin:0 0 6px;font-size:16px;color:#123f37}
.cb-dlg{position:fixed;inset:0;background:#05221ccc;z-index:1006;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:10px}.cb-box{background:#fff;border-radius:18px;max-width:640px;width:100%;padding:16px 18px;margin:8px 0 40px;box-shadow:0 10px 40px #0004}
.cb-paso small.k{color:#5d6f6b}.cb-paso h3{margin:6px 0 4px;font-size:19px;color:#123f37}.cb-paso p.ay{margin:0 0 10px;color:#4a5e59;font-size:13.5px;white-space:pre-line}
.cb-op{display:grid;gap:8px;margin:8px 0}.cb-op button{border:2px solid #cfe0db;background:#fff;border-radius:14px;padding:13px 14px;font-size:15.5px;text-align:left;cursor:pointer}.cb-op button.on{border-color:#0f6f5c;background:#e8f7f1;font-weight:700}.cb-op button small{display:block;font-weight:400;color:#5d6f6b;font-size:12.5px;margin-top:2px}
.cb-op.multi button.on::before{content:'✔ '}
.cb-paso input,.cb-paso select,.cb-paso textarea{width:100%;box-sizing:border-box;padding:12px;border:1.5px solid #cfdcd8;border-radius:12px;font-size:16px}.cb-paso textarea{min-height:110px}
.cb-nav{display:flex;gap:8px;justify-content:space-between;margin-top:14px;flex-wrap:wrap}.cb-nav .btn{min-width:120px;padding:13px 18px;font-size:16px}
.cb-prog{height:6px;background:#eef3f1;border-radius:6px;overflow:hidden;margin:6px 0 10px}.cb-prog i{display:block;height:100%;background:#13a37f}
.cb-tabla{width:100%;border-collapse:collapse;font-size:13px;background:#fff}.cb-tabla th,.cb-tabla td{border:1px solid #e3ecea;padding:6px;text-align:left;vertical-align:top}.cb-tabla th{background:#f1f7f5;position:sticky;top:0}
.cb-ficha{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px 14px;font-size:13.5px}.cb-ficha div small{display:block;color:#6b7f7a;font-size:11.5px}
.cb-chk{display:flex;gap:10px;align-items:flex-start;padding:9px 6px;border-bottom:1px dashed #dfe9e6}.cb-chk:last-child{border:0}.cb-chk .t{flex:1;font-size:14px}.cb-chk .b{display:flex;gap:4px;flex-wrap:wrap}.cb-chk .b button{border:1.5px solid #cfe0db;background:#fff;border-radius:10px;padding:7px 11px;font-size:13px;cursor:pointer}.cb-chk .b button.si{background:#13a37f;color:#fff;border-color:#13a37f}.cb-chk .b button.no{background:#d64545;color:#fff;border-color:#d64545}.cb-chk .b button.na{background:#8a9a96;color:#fff;border-color:#8a9a96}
.cb-bar{height:9px;background:#e6efed;border-radius:9px;overflow:hidden}.cb-bar i{display:block;height:100%;background:var(--c,#13a37f);border-radius:9px}
.cb-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.cb-step{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1.5px solid #e3ecea;border-left:6px solid var(--c,#9aaba7);border-radius:14px;padding:12px;margin:8px 0;cursor:pointer}.cb-step .nn{font-size:22px;font-weight:800;color:var(--c,#9aaba7);min-width:30px;text-align:center}.cb-step .tx{flex:1}.cb-step .tx b{font-size:15.5px;color:#123f37}.cb-step .tx small{display:block;color:#5d6f6b;font-size:12.5px;margin-top:2px}
.cbq-fila{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:0 0 12px}.cbq-c{display:flex;gap:10px;align-items:center;background:#fff;border:1.5px solid #dfe9e6;border-left:6px solid var(--c,#0f6f5c);border-radius:14px;padding:12px;cursor:pointer;text-align:left;font:inherit;color:#123f37}.cbq-c:hover{box-shadow:0 3px 12px #0001}.cbq-c .i{font-size:26px}.cbq-c b{font-size:15px;display:block}.cbq-c small{color:#5d6f6b;font-size:12px;display:block}
@media(max-width:600px){.cb-hero{grid-template-columns:1fr;text-align:center}.cb-ring{margin:auto}.cb-top h2{font-size:17px}}`;
    document.head.appendChild(st);
  }

  /* ---------- formulario paso a paso (una cosa por pantalla) ----------
     campos: {k, l, t:'texto|area|fecha|num|op|si|lista|multi|hora', o:[[valor,etiqueta,ayuda]], ay, req, si:(v)=>bool, def}
     extra: {todo, pie:(v)=>html, borrar:async(v), enlazar:(box,v,repintar)} */
  function ficha(titulo, campos, obj, alGuardar, extra) {
    estilos(); extra = extra || {}; const v = Object.assign({}, obj || {});
    campos.forEach(c => { if (v[c.k] == null && c.def != null) v[c.k] = typeof c.def === 'function' ? c.def(v) : c.def; });
    let i = 0, todo = !!extra.todo;
    const visibles = () => campos.filter(c => !c.si || c.si(v));
    const d = document.createElement('div'); d.className = 'cb-dlg'; d.innerHTML = '<div class="cb-box"></div>'; document.body.appendChild(d);
    const box = d.firstChild; const cerrar = () => d.remove();
    d.onclick = e => { if (e.target === d) cerrar(); };
    function leer() { box.querySelectorAll('[data-k]').forEach(el => { const k = el.dataset.k, c = campos.find(x => x.k === k); if (!c || ['op', 'si', 'multi'].indexOf(c.t) >= 0) return; let x = el.value; if (c.t === 'num') x = x === '' ? null : Number(x); else if (x === '') x = null; v[k] = x; }); }
    function input(c) {
      if (c.t === 'op' || c.t === 'si' || c.t === 'multi') {
        const o = c.t === 'si' ? [[true, 'Sí'], [false, 'No']] : c.o, sel = c.t === 'multi' ? (v[c.k] || []) : null;
        return '<div class="cb-op' + (c.t === 'multi' ? ' multi' : '') + '" data-op="' + c.k + '">' + o.map(x => { const on = c.t === 'multi' ? sel.indexOf(x[0]) >= 0 : JSON.stringify(v[c.k]) === JSON.stringify(x[0]); return '<button type="button" data-v="' + E(JSON.stringify(x[0])) + '"' + (on ? ' class="on"' : '') + '>' + E(x[1]) + (x[2] ? '<small>' + E(x[2]) + '</small>' : '') + '</button>'; }).join('') + '</div>';
      }
      const val = v[c.k] == null ? '' : v[c.k];
      if (c.t === 'area') return '<textarea data-k="' + c.k + '"' + (c.ph ? ' placeholder="' + E(c.ph) + '"' : '') + '>' + E(val) + '</textarea>';
      if (c.t === 'lista') return '<select data-k="' + c.k + '"><option value="">— Escoja —</option>' + c.o.map(x => '<option value="' + E(x[0]) + '"' + (String(val) === String(x[0]) ? ' selected' : '') + '>' + E(x[1]) + '</option>').join('') + '</select>';
      const tp = c.t === 'fecha' ? 'date' : c.t === 'num' ? 'number' : c.t === 'hora' ? 'time' : 'text';
      return '<input data-k="' + c.k + '" type="' + tp + '" value="' + E(String(val).slice(0, c.t === 'fecha' ? 10 : 9999)) + '"' + (c.t === 'num' ? ' inputmode="decimal"' : '') + (c.ph ? ' placeholder="' + E(c.ph) + '"' : '') + (c.max ? ' max="' + E(c.max) + '"' : '') + '>';
    }
    const vacio = (c) => v[c.k] == null || v[c.k] === '' || (c.t === 'multi' && !(v[c.k] || []).length);
    function pintar() {
      const V = visibles(); if (i >= V.length) i = V.length - 1; if (i < 0) i = 0;
      const pie = extra.pie ? extra.pie(v) : '';
      if (todo) {
        box.innerHTML = '<div class="cb-paso"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3 style="margin:0">' + E(titulo) + '</h3><button type="button" class="btn sec peq" data-modo>Paso a paso</button></div>' +
          V.map(c => '<div style="margin-top:12px"><b style="font-size:14px">' + E(c.l) + (c.req ? ' *' : '') + '</b>' + (c.ay ? '<p class="ay">' + E(c.ay) + '</p>' : '') + input(c) + '</div>').join('') + pie +
          '<div class="cb-nav"><button type="button" class="btn sec" data-x>Cancelar</button>' + (extra.borrar ? '<button type="button" class="btn roj" data-del>Borrar</button>' : '') + '<button type="button" class="btn" data-ok>✔ Guardar</button></div></div>';
      } else {
        const c = V[i];
        box.innerHTML = '<div class="cb-paso"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><small class="k">' + E(titulo) + ' · ' + (i + 1) + ' de ' + V.length + '</small><button type="button" class="btn sec peq" data-modo>Ver todo junto</button></div>' +
          '<div class="cb-prog"><i style="width:' + Math.round(100 * (i + 1) / V.length) + '%"></i></div><h3>' + E(c.l) + (c.req ? ' *' : '') + '</h3>' + (c.ay ? '<p class="ay">' + E(c.ay) + '</p>' : '') + input(c) + (i === V.length - 1 ? pie : '') +
          '<div class="cb-nav"><button type="button" class="btn sec" data-at>' + (i ? '⬅ Atrás' : 'Cancelar') + '</button>' + (i < V.length - 1 ? '<button type="button" class="btn" data-sig>Siguiente ➡</button>' : '<button type="button" class="btn" data-ok>✔ Guardar</button>') + '</div>' +
          (extra.borrar && i === V.length - 1 ? '<p style="text-align:center;margin:10px 0 0"><button type="button" class="btn roj peq" data-del>Borrar este registro</button></p>' : '') + '</div>';
        const f = box.querySelector('input,textarea,select'); if (f) setTimeout(() => { try { f.focus(); } catch (e) {} }, 50);
      }
      box.querySelectorAll('[data-op]').forEach(g => { const c = campos.find(x => x.k === g.dataset.op); g.querySelectorAll('button').forEach(b => b.onclick = () => { leer(); const val = JSON.parse(b.dataset.v);
        if (c.t === 'multi') { const a = (v[c.k] || []).slice(), p = a.indexOf(val); if (p >= 0) a.splice(p, 1); else a.push(val); v[c.k] = a; pintar(); return; }
        v[c.k] = val; if (!todo && i < visibles().length - 1) i++; pintar(); }); });
      box.querySelectorAll('input').forEach(el => el.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const s = box.querySelector('[data-sig]') || box.querySelector('[data-ok]'); s && s.click(); } });
      const q = s => box.querySelector(s);
      q('[data-modo]').onclick = () => { leer(); todo = !todo; pintar(); };
      if (q('[data-at]')) q('[data-at]').onclick = () => { leer(); if (i) { i--; pintar(); } else cerrar(); };
      if (q('[data-x]')) q('[data-x]').onclick = cerrar;
      if (q('[data-sig]')) q('[data-sig]').onclick = () => { leer(); const c = visibles()[i]; if (c.req && vacio(c)) return T('Este dato es obligatorio.'); i++; pintar(); };
      if (q('[data-del]')) q('[data-del]').onclick = async () => { if (!confirm('¿Borrar este registro? No se puede deshacer.')) return; try { await extra.borrar(v); cerrar(); } catch (e) { T('No se pudo borrar: ' + e.message, 6000); } };
      if (q('[data-ok]')) q('[data-ok]').onclick = async () => { leer(); const falta = visibles().find(c => c.req && vacio(c)); if (falta) return T('Falta: ' + falta.l); const b = q('[data-ok]'); b.disabled = true; b.textContent = 'Guardando…';
        try { const r = await alGuardar(v); cerrar(); if (r !== false) T('✓ Guardado'); } catch (e) { b.disabled = false; b.textContent = '✔ Guardar'; T('No se pudo guardar: ' + e.message, 7000); } };
      box.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => abrir(b.dataset.abrir));
      box.querySelectorAll('[data-subir]').forEach(b => b.onclick = async () => { leer(); const r = await subir(b.dataset.subir); if (r) { v[b.dataset.campo || 'evidencia_ruta'] = r; pintar(); } });
      if (extra.enlazar) extra.enlazar(box, v, () => { leer(); pintar(); });
    }
    pintar();
  }
  const archivoPie = (carpeta, campo, ruta, sug) => '<div style="margin-top:12px;padding:10px;border:1.5px dashed #cfe0db;border-radius:12px"><b style="font-size:14px">📎 Soporte</b><br>' +
    (ruta ? btnArch(ruta, 'Ver el archivo guardado') + '<br>' : '<small class="muted">Sin archivo todavía.</small><br>') +
    '<button type="button" class="btn sec peq" style="margin-top:6px" data-subir="' + carpeta + '" data-campo="' + campo + '">' + (ruta ? 'Cambiar archivo' : 'Subir foto o PDF') + '</button>' + (sug || '') + '</div>';

  /* ---------- lista de chequeo (sí / no / no aplica) en un diálogo ---------- */
  function chequeo(titulo, ayuda, items, previo, alGuardar, opc) {
    estilos(); opc = opc || {}; const R = Object.assign({}, previo || {});
    const d = document.createElement('div'); d.className = 'cb-dlg'; document.body.appendChild(d);
    const cerrar = () => d.remove(); d.onclick = e => { if (e.target === d) cerrar(); };
    function pintar() {
      const resp = items.filter(t => R[t]).length;
      d.innerHTML = '<div class="cb-box"><div class="cb-paso"><h3 style="margin:0">' + E(titulo) + '</h3>' + (ayuda ? '<p class="ay">' + E(ayuda) + '</p>' : '') +
        (opc.antes || '') + '<div class="cb-prog"><i style="width:' + Math.round(100 * resp / (items.length || 1)) + '%"></i></div>' +
        items.map((t, k) => '<div class="cb-chk"><span class="t">' + (k + 1) + '. ' + E(t) + '</span><span class="b" data-i="' + k + '"><button type="button" data-e="CUMPLE" class="' + (R[t] === 'CUMPLE' ? 'si' : '') + '">✓ Sí</button><button type="button" data-e="NO CUMPLE" class="' + (R[t] === 'NO CUMPLE' ? 'no' : '') + '">✗ No</button>' + (opc.sinNA ? '' : '<button type="button" data-e="NO APLICA" class="' + (R[t] === 'NO APLICA' ? 'na' : '') + '">N/A</button>') + '</span></div>').join('') +
        '<label style="display:block;margin-top:10px;font-size:14px"><b>Observaciones u hallazgos</b></label><textarea id="cbChkObs">' + E(R._obs || '') + '</textarea>' +
        '<div class="cb-nav"><button type="button" class="btn sec" data-x>Cancelar</button><button type="button" class="btn" data-ok>✔ Guardar (' + resp + ' de ' + items.length + ')</button></div></div></div>';
      d.querySelectorAll('[data-i]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { R._obs = d.querySelector('#cbChkObs').value; R[items[+g.dataset.i]] = b.dataset.e; pintar(); }));
      d.querySelector('[data-x]').onclick = cerrar;
      d.querySelector('[data-ok]').onclick = async () => { R._obs = d.querySelector('#cbChkObs').value;
        const falta = items.filter(t => !R[t]).length; if (falta && !confirm('Faltan ' + falta + ' puntos por marcar. ¿Guardar así?')) return;
        const resp = {}; items.forEach(t => { if (R[t]) resp[t] = R[t]; }); const ap = items.filter(t => R[t] && R[t] !== 'NO APLICA');
        try { await alGuardar({ respuestas: resp, cumple: ap.filter(t => R[t] === 'CUMPLE').length, total: ap.length, obs: (R._obs || '').trim() || null }); cerrar(); T('✓ Guardado'); } catch (e) { T('No se pudo guardar: ' + e.message, 7000); } };
    }
    pintar();
  }

  /* ---------- página a pantalla completa ---------- */
  function pagina(id, titulo, cuerpo, botones, alVolver) {
    estilos(); let p = $(id); if (!p) { p = document.createElement('div'); p.id = id; p.className = 'cb-page'; document.body.appendChild(p); document.body.style.overflow = 'hidden'; }
    p.innerHTML = '<div class="cb-wrap"><div class="cb-top"><button type="button" class="btn sec peq" data-volver>⬅ ' + (alVolver ? 'Atrás' : 'Volver a Calidad') + '</button><h2>' + titulo + '</h2>' + (botones || '') + '</div>' + cuerpo + '</div>';
    p.querySelector('[data-volver]').onclick = () => { if (alVolver) alVolver(); else cerrarPagina(id); };
    p.querySelectorAll('[data-abrir]').forEach(b => b.onclick = e => { e.stopPropagation(); abrir(b.dataset.abrir); });
    return p;
  }
  function cerrarPagina(id) { const p = $(id); if (p) p.remove(); if (!document.querySelector('.cb-page')) document.body.style.overflow = ''; refrescarFila(); }

  /* ---------- PDF con membrete ---------- */
  function cargaScript(src) { return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); }); }
  async function pdf(titulo, subt) {
    if (!window.jspdf) await cargaScript('lib_jspdf.js?v=133');
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'letter', compress: true }), X = 14, W = 188; let y = 0;
    const encab = () => { d.setFont('helvetica', 'bold').setFontSize(7).setTextColor(120); d.text('USO INSTITUCIONAL', X + W / 2, 6, { align: 'center' }); if (window.AMI_LOGO) try { d.addImage(window.AMI_LOGO, 'PNG', X, 8, 22, 18, 'logo', 'FAST'); } catch (z) {}
      d.setFontSize(12).setTextColor(15, 111, 92); d.text('AMI SALUD I.P.S. S.A.S.', X + 26, 14); d.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(70); d.text('NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas', X + 26, 19);
      d.setFont('helvetica', 'bold').setFontSize(11).setTextColor(20); d.text(titulo, X + 26, 25); if (subt) { d.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(90); d.text(subt, X + 26, 29.5); } d.setDrawColor(19, 163, 127).setLineWidth(.6).line(X, 32, X + W, 32); y = 38; };
    const pie = () => { const n = d.getNumberOfPages(); for (let k = 1; k <= n; k++) { d.setPage(k); d.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(120); d.text('AMI SALUD I.P.S. S.A.S. · Generado en AMI SALUD 360 el ' + fch(hoy()) + ' · Página ' + k + ' de ' + n, X + W / 2, 272, { align: 'center' }); } };
    encab();
    const txt = (s, tam, neg, col) => { d.setFont('helvetica', neg ? 'bold' : 'normal').setFontSize(tam || 9.5).setTextColor(...(col || [30, 30, 30])); d.splitTextToSize(String(s == null ? '' : s), W).forEach(l => { if (y > 262) { d.addPage(); encab(); } d.text(l, X, y); y += (tam || 9.5) * .45; }); y += 1; };
    const tabla = (head, body) => { if (!d.autoTable) return body.forEach(r => txt(r.join(' · '))); d.autoTable({ head: [head], body, startY: y, margin: { left: X, right: X, top: 38 }, styles: { fontSize: 8, cellPadding: 1.6 }, headStyles: { fillColor: [15, 111, 92] }, didDrawPage: () => {} }); y = d.lastAutoTable.finalY + 4; };
    if (!window.jspdf.jsPDF.API.autoTable) { try { await cargaScript('lib_autotable.js?v=133'); } catch (e) {} }
    return { d, X, W, txt, tabla, get y() { return y; }, set y(v) { y = v; }, salto: () => { d.addPage(); encab(); }, guardar: nombre => { pie(); d.save(nombre); } };
  }

  /* ---------- fila de cuadros arriba de «Sistema de calidad» ---------- */
  const TILES = [];
  function tile(t) { if (!TILES.some(x => x.k === t.k)) TILES.push(t); TILES.sort((a, b) => (a.orden || 9) - (b.orden || 9)); refrescarFila(); }
  let pintando = false;
  async function inyectar() {
    const s = $('t-scal'); if (!s || s.classList.contains('oculto') || !TILES.length || pintando) return;
    const visibles = TILES.filter(t => !t.roles || puede(t.roles)); if (!visibles.length) return;
    if (s.querySelector('[data-cbfila]')) return;
    estilos(); pintando = true;
    const w = document.createElement('div'); w.className = 'cbq-fila'; w.setAttribute('data-cbfila', '1');
    w.innerHTML = visibles.map(t => '<button type="button" class="cbq-c" style="--c:' + (t.color || '#0f6f5c') + '" data-cbk="' + t.k + '"><span class="i">' + t.ico + '</span><span><b>' + E(t.t) + '</b><small>' + E(t.sub || '') + '</small><small data-cbn="' + t.k + '" style="color:#0f6f5c;font-weight:700"></small></span></button>').join('');
    const ancla = s.querySelector('[data-cumcard]') || s.querySelector('.sq-hero') || s.querySelector('.sim-tit') || s.firstElementChild;
    if (ancla && ancla.parentNode === s && ancla.nextSibling) s.insertBefore(w, ancla.nextSibling); else s.prepend(w);
    w.querySelectorAll('[data-cbk]').forEach(b => b.onclick = () => { const t = TILES.find(x => x.k === b.dataset.cbk); if (t) t.fn(); });
    pintando = false;
    visibles.forEach(async t => { if (!t.cuenta) return; try { const n = await t.cuenta(); const el = w.querySelector('[data-cbn="' + t.k + '"]'); if (el) el.textContent = n || ''; } catch (e) {} });
  }
  function refrescarFila() { document.querySelectorAll('[data-cbfila]').forEach(el => el.remove()); inyectar(); }
  const obs = new MutationObserver(() => inyectar());
  const espera = setInterval(() => { const s = $('t-scal'); if (s && typeof sb !== 'undefined') { clearInterval(espera); obs.observe(s, { childList: true, attributes: true, attributeFilter: ['class'] }); inyectar(); } }, 1200);

  window.CB = { $, E, T, hoy, yo, rol, puede, quien, fch, dias, sumaDias, sumaMeses, MESES, COL, drive, tabla, guardar, borrar, subir, abrir, btnArch, estilos, ficha, archivoPie, chequeo, pagina, cerrarPagina, pdf, tile, refrescarFila };
})();
