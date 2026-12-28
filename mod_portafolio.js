/* AMI SALUD 360 Nube · PORTAFOLIO DE SERVICIOS (v346, 28 dic 2026) · solo gerencia
   Tarjeta en el Tablero de gerencia: catálogo depurado clasificado por modalidad (propio, tercerizado, convenio, remitido),
   con CUPS, servicio REPS habilitado, profesional y sede. SIN precios (los precios van en el anexo de cada contratación).
   Descarga en Excel (CSV) del portafolio y de las dudas pendientes.
   Datos: ami360.v_portafolio_servicios y ami360.servicios_portafolio (RLS: gerencia y calidad).
   Usa del index: sb, YO, $, esc, toast. */
(function () {
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const MOD = { PROPIO: 'Propio', TERCERIZADO: 'Tercerizado', CONVENIO: 'Convenio', REMITIDO: 'Remitido' };
  const P = { datos: null, mod: 'TODOS', q: '' };
  const CSS = `.pf-k{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0}.pf-k button{background:#fff;border:1px solid #d6e4e1;border-radius:12px;padding:10px 12px;text-align:left;cursor:pointer}
.pf-k button.on{border-color:var(--v);box-shadow:0 0 0 2px var(--v) inset}.pf-k span{display:block;font-size:12px;color:#4a5f5a}.pf-k b{font-size:20px;color:var(--v)}
.pf-t{overflow-x:auto;max-height:460px;overflow-y:auto}.pf-t table td,.pf-t table th{font-size:12.5px;vertical-align:top}.pf-t th{position:sticky;top:0;background:#f3f8f7}
.pf-d{display:inline-block;border-radius:999px;padding:1px 7px;font-size:11px;font-weight:800;background:#fef5e7;color:#b9770e}`;

  function csv(filas, cols) {
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return '\ufeff' + cols.map(c => q(c[1])).join(';') + '\n' + filas.map(f => cols.map(c => q(f[c[0]])).join(';')).join('\n');
  }
  function bajar(nombre, texto) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  }

  async function cargar() {
    const { data, error } = await sb.from('v_portafolio_servicios').select('*').order('modalidad_prestacion').order('grupo').order('servicio').limit(2000);
    if (error) throw error; P.datos = data || [];
  }

  function pintar() {
    const c = $('pfCuerpo'); if (!c) return;
    const D = P.datos || [], cnt = m => D.filter(x => x.modalidad_prestacion === m).length;
    const q = P.q.trim().toUpperCase();
    const L = D.filter(x => (P.mod === 'TODOS' || x.modalidad_prestacion === P.mod) && (!q || (x.servicio + ' ' + (x.cups || '') + ' ' + x.grupo).toUpperCase().includes(q)));
    c.innerHTML = '<div class="pf-k">' + [['TODOS', 'Todos', D.length]].concat(Object.keys(MOD).map(m => [m, MOD[m], cnt(m)]))
      .map(k => '<button data-pf="' + k[0] + '" class="' + (P.mod === k[0] ? 'on' : '') + '"><span>' + k[1] + '</span><b>' + k[2] + '</b></button>').join('') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><input id="pfQ" placeholder="Buscar servicio, CUPS o grupo…" value="' + esc(P.q) + '" style="flex:1;min-width:200px">' +
      '<button class="btn peq" id="pfCsv">⬇️ Descargar portafolio (Excel)</button><button class="btn sec peq" id="pfDud">⬇️ Dudas pendientes</button></div>' +
      '<div class="pf-t"><table><tr><th>Modalidad</th><th>Grupo</th><th>CUPS</th><th>Servicio</th><th>REPS</th><th>Profesional</th><th>Sede / entidad</th></tr>' +
      L.map(x => '<tr><td>' + esc(MOD[x.modalidad_prestacion] || x.modalidad_prestacion) + '</td><td>' + esc(x.grupo) + '</td><td>' + esc(x.cups || '—') + (x.cups_estado && x.cups_estado !== 'OK' ? ' <span class="pf-d">' + esc(x.cups_estado) + '</span>' : '') +
        '</td><td>' + esc(x.servicio) + (x.duda ? ' <span class="pf-d" title="' + esc(x.duda) + '">duda</span>' : '') + '</td><td>' + esc(x.reps_codigo ? x.reps_codigo + ' · ' + (x.reps_servicio || '') : '') +
        '</td><td>' + esc(x.profesional || '') + '</td><td>' + esc(x.modalidad_prestacion === 'PROPIO' ? (x.sede || '') : x.entidad) + '</td></tr>').join('') + '</table></div>' +
      '<p class="muted" style="font-size:12px;margin:6px 0 0">Sin precios: la propuesta económica se arma aparte para cada contratación. Documento oficial (Word con membrete) y hoja de cálculo en Drive › AMI SALUD · Trabajo Claude › Contratación › Portafolio 2027.</p>';
    c.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { P.mod = b.dataset.pf; pintar(); });
    $('pfQ').oninput = e => { P.q = e.target.value; clearTimeout(P.t); P.t = setTimeout(() => { pintar(); const i = $('pfQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 350); };
    $('pfCsv').onclick = () => bajar('Portafolio_servicios_AMI_SALUD_' + new Date().toISOString().slice(0, 10) + '.csv', csv(L, [['modalidad_prestacion', 'Modalidad'], ['grupo', 'Grupo'], ['cups', 'CUPS'], ['servicio', 'Servicio'], ['reps_codigo', 'Código REPS'], ['reps_servicio', 'Servicio REPS'], ['profesional', 'Profesional'], ['sede', 'Sede'], ['entidad', 'Entidad que presta'], ['nota', 'Nota']]));
    $('pfDud').onclick = async () => {
      const { data, error } = await sb.from('servicios_portafolio').select('nombre,cups,cups_estado,cups_sugerido,modalidad_prestacion,grupo,duda').eq('activo', true).not('duda', 'is', null).order('grupo');
      if (error) return toast('No se pudo: ' + error.message);
      bajar('Portafolio_dudas_' + new Date().toISOString().slice(0, 10) + '.csv', csv(data || [], [['nombre', 'Servicio (360)'], ['cups', 'CUPS'], ['cups_estado', 'Estado CUPS'], ['cups_sugerido', 'CUPS sugerido'], ['modalidad_prestacion', 'Modalidad'], ['grupo', 'Grupo'], ['duda', 'Pregunta para gerencia']]));
    };
  }

  function montar() {
    if (!ger()) return;
    const s = $('t-tablero'); if (!s || $('pfRaiz')) return;
    if (!$('pfCss')) { const st = document.createElement('style'); st.id = 'pfCss'; st.textContent = CSS; document.head.appendChild(st); }
    s.insertAdjacentHTML('beforeend', '<div class="tb-l" id="pfRaiz" style="margin-top:10px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0">📋 Portafolio de servicios</h3>' +
      '<button class="btn sec peq" id="pfAbrir">Ver portafolio</button></div><p class="muted" style="margin:4px 0 0;font-size:12.5px">Catálogo depurado para contrataciones (EPS, prepagadas, Policía, empresas): propio, tercerizado, convenio y remitido, con CUPS y servicio habilitado.</p><div id="pfCuerpo"></div></div>');
    $('pfAbrir').onclick = async () => {
      const c = $('pfCuerpo');
      if (c.innerHTML) { c.innerHTML = ''; $('pfAbrir').textContent = 'Ver portafolio'; return; }
      c.innerHTML = '<p class="muted">Cargando…</p>'; $('pfAbrir').textContent = 'Ocultar';
      try { if (!P.datos) await cargar(); pintar(); } catch (e) { c.innerHTML = '<p class="muted">No se pudo cargar: ' + esc(e.message) + '</p>'; }
    };
  }

  const espera = setInterval(() => {
    if (typeof window.tbCargar === 'function' && typeof YO !== 'undefined' && YO) {
      clearInterval(espera);
      const orig = window.tbCargar;
      window.tbCargar = async function () { await orig.apply(this, arguments); montar(); };
      const t = $('t-tablero'); if (t && !t.classList.contains('oculto')) montar();
    }
  }, 1000);
})();
