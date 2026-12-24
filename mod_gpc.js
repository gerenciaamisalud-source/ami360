/* AMI SALUD 360 Nube · AUDITORÍA DE ADHERENCIA A GUÍAS DE PRÁCTICA CLÍNICA (v318 · 24 dic 2026)
   PAMEC (Decreto 780/2016, auditoría para el mejoramiento) y Res. 3100/2019 (procesos prioritarios: guías adoptadas y su adherencia).
   Mide si los profesionales siguen las guías adoptadas (no solo si la historia está bien llena: eso lo hace la Auditoría de historias, mod_audhc).
   Reutiliza: las historias del 360 (ami360.historias, muestra por CIE-10 del periodo) y, si no hay acceso, las historias ya muestreadas en la
   auditoría de historias (q_auditorias_hc_det). El plan de mejora queda como tarea de Calidad (q_tareas, ref GPC-<id>).
   Tablas nuevas: gpc_guias (3 guías en BORRADOR para que el comité las valide y adopte), gpc_auditorias, gpc_casos. */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, COL } = OB;
    const D = {};
    async function cargar() { const [g, a, c] = await Promise.all([OB.tabla('gpc_guias', 'orden,id'), OB.tablaSuave('gpc_auditorias', 'periodo desc,id desc'), OB.tablaSuave('gpc_casos', 'id')]); Object.assign(D, { g, a, c }); }
    const crit = g => Array.isArray(g.criterios) ? g.criterios : [];
    function pctCaso(g, r) { const C = crit(g); let si = 0, n = 0; C.forEach(c => { const v = (r || {})[c.n]; if (v === 'SI') { si++; n++; } else if (v === 'NO') n++; }); return n ? Math.round(100 * si / n) : null; }
    function pctAud(a) { const g = D.g.find(x => x.id === a.guia_id); if (!g) return null; const L = D.c.filter(c => c.auditoria_id === a.id).map(c => pctCaso(g, c.respuestas)).filter(x => x != null); return L.length ? Math.round(L.reduce((s, x) => s + x, 0) / L.length) : null; }
    const colP = (p, meta) => p == null ? COL.gris : p >= (meta || 90) ? COL.verde : p >= (meta || 90) - 15 ? COL.amar : COL.rojo;
    function resumen() {
      return cargar().then(() => {
        const al = [], mes = hoy().slice(0, 7), adop = D.g.filter(g => g.estado === 'ADOPTADA');
        if (!adop.length) al.push({ c: 'amar', t: 'Guías: ninguna adoptada todavía (hay ' + D.g.length + ' en borrador para validar en el comité)' });
        adop.forEach(g => { const u = D.a.find(a => a.guia_id === g.id && a.estado === 'CERRADA'); if (!u) al.push({ c: 'amar', t: 'Sin medición de adherencia: ' + g.nombre }); else if (u.pct != null && u.pct < (g.meta || 90)) al.push({ c: 'rojo', t: 'Adherencia baja en ' + g.nombre + ': ' + u.pct + '% (meta ' + (g.meta || 90) + '%)' }); });
        D.a.filter(a => a.estado !== 'CERRADA' && a.periodo < mes).forEach(a => al.push({ c: 'amar', t: 'Auditoría de guía sin cerrar: ' + ((D.g.find(g => g.id === a.guia_id) || {}).nombre || '') + ' (' + a.periodo + ')' }));
        const r = al.filter(x => x.c === 'rojo').length;
        return { txt: r ? r + ' con adherencia baja' : al.length ? al.length + ' pendientes' : 'Al día', c: r ? COL.rojo : al.length ? COL.amar : COL.verde, alertas: al };
      });
    }
    function edGuia(g) {
      if (!OB.escribe()) return T('Solo gerencia y calidad.');
      OB.ficha(g ? g.nombre : 'Nueva guía', [{ k: 'nombre', l: 'Nombre de la guía', t: 'texto', req: true }, { k: 'codigo', l: 'Código interno', t: 'texto' }, { k: 'servicio', l: 'Servicio donde aplica', t: 'texto' }, { k: 'fuente', l: 'Fuente (guía MinSalud u otra adoptada)', t: 'texto' }, { k: 'cie10', l: 'Diagnósticos CIE-10 que la activan (separados por coma)', t: 'texto', ay: 'Sirve para sacar la muestra de historias. Ej.: I10,I11' },
        { k: 'crit_txt', l: 'Lista de chequeo (un criterio por renglón)', t: 'area', req: true, def: v => crit(v).map(c => c.t).join('\n'), ay: 'Lo que debe quedar en la historia si se siguió la guía. Valídela con el comité.' },
        { k: 'meta', l: 'Meta de adherencia (%)', t: 'num', def: 90 }, { k: 'estado', l: 'Estado', t: 'op', def: 'BORRADOR', o: [['BORRADOR', 'Borrador (por validar)'], ['ADOPTADA', 'Adoptada y socializada'], ['INACTIVA', 'Inactiva']] }],
        g || {}, async v => { v.criterios = String(v.crit_txt || '').split('\n').map(z => z.trim()).filter(Boolean).map((t, i) => ({ n: i + 1, t })); delete v.crit_txt; await OB.guardar('gpc_guias', v); OB.refrescar(); },
        { pie: v => OB.archivoPie('GPC/GUIAS', 'documento_ruta', v.documento_ruta, 'Guía o acta de adopción'), borrar: g && !D.a.some(a => a.guia_id === g.id) ? async v => { await OB.borrar('gpc_guias', v.id); OB.refrescar(); } : null });
    }
    async function muestra(a, g) {
      const ini = a.periodo + '-01', fin = OB.sumaDias(OB.sumaMeses(ini, 1), -1), cods = String(g.cie10 || '').split(',').map(x => x.trim().toUpperCase()).filter(Boolean);
      let L = [];
      const h = await sb.from('historias').select('id,creado,paciente,profesional,especialidad,contenido').gte('creado', ini).lte('creado', fin + 'T23:59:59').limit(1000);
      if (!h.error && h.data) L = h.data.filter(x => { const txt = JSON.stringify(x.contenido || {}).toUpperCase(); return !cods.length || cods.some(c => new RegExp('\\b' + c.replace('.', '') + '[0-9X]?').test(txt.replace(/\./g, ''))); }).map(x => ({ historia_id: x.id, fecha: String(x.creado).slice(0, 10), profesional: x.profesional, paciente: x.paciente }));
      if (!L.length) { const d = await sb.from('q_auditorias_hc_det').select('ref_id,fecha,profesional,paciente,servicio').gte('fecha', ini).lte('fecha', fin).limit(500); if (!d.error && d.data) L = d.data.filter(x => !g.servicio || new RegExp(String(g.servicio).split(/[ /]/)[0], 'i').test(x.servicio || '')).map(x => ({ historia_id: /^\d+$/.test(x.ref_id || '') ? +x.ref_id : null, fecha: x.fecha, profesional: x.profesional, paciente: x.paciente })); }
      const ya = new Set(D.c.filter(c => c.auditoria_id === a.id).map(c => c.historia_id));
      L = L.filter(x => !ya.has(x.historia_id)).sort(() => Math.random() - .5).slice(0, Math.max(0, (a.muestra || 10) - ya.size));
      if (!L.length) return T('No se encontraron historias de ' + a.periodo + ' con esos diagnósticos. Agregue los casos a mano.', 6000);
      const r = await sb.from('gpc_casos').insert(L.map(x => Object.assign(x, { auditoria_id: a.id, respuestas: {}, por: OB.quien() }))); if (r.error) return T('No se pudo: ' + r.error.message, 6000);
      T('✓ ' + L.length + ' historias en la muestra'); OB.refrescar();
    }
    function evaluar(a, g, c) {
      if (!OB.escribe()) return;
      const R = Object.assign({}, c.respuestas || {});
      const pinta = () => '<h2 style="margin:0">Caso · ' + E(c.paciente || ('historia ' + (c.historia_id || ''))) + '</h2><p class="muted">' + fch(c.fecha) + ' · ' + E(c.profesional || '') + (c.historia_id ? ' · historia #' + c.historia_id : '') + '</p>' +
        crit(g).map(k => '<div style="margin:8px 0"><b style="font-size:14px">' + k.n + '. ' + E(k.t) + '</b><div class="ob-f" data-k="' + k.n + '">' + [['SI', 'Sí'], ['NO', 'No'], ['NA', 'No aplica']].map(o => '<button data-v="' + o[0] + '"' + (R[k.n] === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>').join('') + '</div></div>').join('') +
        '<textarea data-nota placeholder="Nota (opcional)" style="width:100%;box-sizing:border-box;border-radius:10px;border:1.5px solid #cfdcd8;padding:8px">' + E(c.nota || '') + '</textarea>' +
        '<div class="ob-nav"><button class="btn roj peq" data-del>Quitar de la muestra</button><button class="btn sec" data-cerrar>Cancelar</button><button class="btn" data-ok>✔ Guardar (' + (pctCaso(g, R) == null ? '—' : pctCaso(g, R) + '%') + ')</button></div>';
      const d = OB.ventana(pinta());
      const ligar = () => {
        d.querySelectorAll('[data-k] button').forEach(b => b.onclick = () => { R[b.parentNode.dataset.k] = b.dataset.v; const n = d.querySelector('[data-nota]').value; d.firstChild.innerHTML = pinta(); d.querySelector('[data-nota]').value = n; ligar(); });
        d.querySelector('[data-cerrar]').onclick = () => d.remove();
        d.querySelector('[data-del]').onclick = async () => { if (!confirm('¿Quitar este caso de la muestra?')) return; await OB.borrar('gpc_casos', c.id); d.remove(); OB.refrescar(); };
        d.querySelector('[data-ok]').onclick = async () => { try { await OB.guardar('gpc_casos', { id: c.id, respuestas: R, pct: pctCaso(g, R), nota: d.querySelector('[data-nota]').value || null }); d.remove(); OB.refrescar(); } catch (e) { T('No se guardó: ' + e.message, 6000); } };
      };
      ligar();
    }
    const V = {};
    V.inicio = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('📘 Adherencia a guías de práctica clínica',
        '<p class="muted" style="margin-top:0">Cada mes se toma una muestra de historias por guía, se revisa con la lista de chequeo y sale el % de adherencia por profesional. Si queda por debajo de la meta, el plan de mejora pasa a Tareas. La auditoría de historias (si está bien llena) sigue en Calidad.</p>' +
        (OB.escribe() ? '<div class="ob-f"><button data-ng>+ Guía</button><button data-na>+ Auditoría del mes</button></div>' : '') +
        '<h3 class="ob-sec">📚 Guías</h3>' + D.g.map(g => { const A = D.a.filter(a => a.guia_id === g.id), u = A.find(a => a.estado === 'CERRADA'), p = u ? (u.pct != null ? u.pct : pctAud(u)) : null;
          return '<div class="ob-r" style="--c:' + (g.estado === 'ADOPTADA' ? colP(p, g.meta) : COL.gris) + '" data-g="' + g.id + '"><span class="ob-pill">' + (g.estado !== 'ADOPTADA' ? E(g.estado) : p == null ? 'Sin medir' : p + '% (meta ' + (g.meta || 90) + '%)') + '</span><b>' + E(g.nombre) + '</b><small>' + E([g.servicio, g.fuente].filter(Boolean).join(' · ')) + ' · ' + crit(g).length + ' criterios · ' + A.length + ' auditorías</small>' + OB.btnArch(g.documento_ruta, 'Guía') + '</div>'; }).join('') +
        '<h3 class="ob-sec">🔎 Auditorías</h3>' + (D.a.length ? D.a.map(a => { const g = D.g.find(x => x.id === a.guia_id) || {}, n = D.c.filter(c => c.auditoria_id === a.id).length, p = a.estado === 'CERRADA' && a.pct != null ? a.pct : pctAud(a);
          return '<div class="ob-r" style="--c:' + colP(p, g.meta) + '" data-ir="gpc:aud:' + a.id + '"><span class="ob-pill">' + E(a.estado) + (p == null ? '' : ' · ' + p + '%') + '</span><b>' + E(g.nombre || '') + ' · ' + E(a.periodo) + '</b><small>' + n + ' de ' + (a.muestra || 10) + ' historias · auditor: ' + E(a.auditor || '—') + '</small></div>'; }).join('') : '<div class="ob-al info" style="cursor:default">Sin auditorías todavía. Primero adopte la guía en el comité y luego cree la auditoría del mes.</div>'));
      const ng = s.querySelector('[data-ng]'); if (ng) ng.onclick = () => edGuia(null);
      s.querySelectorAll('[data-g]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; edGuia(D.g.find(g => g.id == b.dataset.g)); });
      const na = s.querySelector('[data-na]'); if (na) na.onclick = () => { if (!D.g.length) return T('Primero cree la guía.'); const d = new Date(hoy() + 'T12:00:00'); d.setDate(0);
        OB.ficha('Nueva auditoría de adherencia', [{ k: 'guia_id', l: 'Guía', t: 'lista', req: true, o: D.g.filter(g => g.estado !== 'INACTIVA').map(g => [g.id, g.nombre + (g.estado === 'BORRADOR' ? ' (borrador)' : '')]) }, { k: 'periodo', l: 'Mes que se audita (AAAA-MM)', t: 'texto', req: true, def: d.toISOString().slice(0, 7) }, { k: 'muestra', l: '¿Cuántas historias?', t: 'op', def: 10, o: [[5, '5'], [10, '10'], [20, '20'], [30, '30']] }, { k: 'auditor', l: 'Auditor(a)', t: 'texto', def: OB.quien() }],
          {}, async v => { if (!/^\d{4}-\d{2}$/.test(v.periodo || '')) throw new Error('El mes va así: 2027-01'); v.guia_id = Number(v.guia_id); const r = await OB.guardar('gpc_auditorias', v); OB.ir('gpc', 'aud', r.id); }); };
    };
    V.aud = async function (s, id) {
      await cargar();
      const a = D.a.find(x => x.id == id); if (!a) return V.inicio(s);
      const g = D.g.find(x => x.id === a.guia_id) || { criterios: [] }, C = D.c.filter(c => c.auditoria_id === a.id), p = pctAud(a), cerrada = a.estado === 'CERRADA';
      const porCrit = crit(g).map(k => { let si = 0, n = 0; C.forEach(c => { const v = (c.respuestas || {})[k.n]; if (v === 'SI') { si++; n++; } else if (v === 'NO') n++; }); return { k, p: n ? Math.round(100 * si / n) : null, n }; });
      const prof = {}; C.forEach(c => { const x = pctCaso(g, c.respuestas); if (x == null) return; const k = c.profesional || 'Sin nombre'; (prof[k] = prof[k] || []).push(x); });
      s.innerHTML = OB.marco('🔎 ' + E(g.nombre || 'Guía') + ' · ' + E(a.periodo),
        '<div class="ob-kpi"><div><b style="color:' + colP(p, g.meta) + '">' + (p == null ? '—' : p + '%') + '</b><small>Adherencia (meta ' + (g.meta || 90) + '%)</small></div><div><b>' + C.length + ' / ' + (a.muestra || 10) + '</b><small>Historias en la muestra</small></div><div><b>' + C.filter(c => pctCaso(g, c.respuestas) != null).length + '</b><small>Evaluadas</small></div><div><b>' + E(a.estado) + '</b><small>Estado</small></div></div>' +
        (!cerrada && OB.escribe() ? '<div class="ob-f ob-noprint"><button data-mu>🎲 Sacar la muestra de historias</button><button data-ma>+ Caso a mano</button><button data-ce>✔ Cerrar auditoría y plan de mejora</button></div>' : '') + '<button class="btn sec peq ob-noprint" data-imp>🖨 Imprimir informe</button>' +
        '<h3 class="ob-sec">Historias</h3>' + (C.length ? C.map(c => { const x = pctCaso(g, c.respuestas); return '<div class="ob-r" style="--c:' + colP(x, g.meta) + '" data-c="' + c.id + '"><span class="ob-pill">' + (x == null ? 'Por evaluar' : x + '%') + '</span><b>' + E(c.paciente || 'Historia #' + (c.historia_id || '')) + '</b><small>' + fch(c.fecha) + ' · ' + E(c.profesional || '') + (c.nota ? ' · ' + E(c.nota) : '') + '</small></div>'; }).join('') : '<p class="muted">Sin historias todavía.</p>') +
        '<h3 class="ob-sec">Por criterio</h3><table class="ob-tabla"><tr><th>Criterio</th><th>% cumple</th><th>Evaluadas</th></tr>' + porCrit.map(x => '<tr><td>' + x.k.n + '. ' + E(x.k.t) + '</td><td style="color:' + colP(x.p, g.meta) + '"><b>' + (x.p == null ? '—' : x.p + '%') + '</b></td><td>' + x.n + '</td></tr>').join('') + '</table>' +
        '<h3 class="ob-sec">Por profesional</h3><table class="ob-tabla"><tr><th>Profesional</th><th>Historias</th><th>Adherencia</th></tr>' + Object.keys(prof).map(k => { const m = Math.round(prof[k].reduce((s2, x) => s2 + x, 0) / prof[k].length); return '<tr><td>' + E(k) + '</td><td>' + prof[k].length + '</td><td style="color:' + colP(m, g.meta) + '"><b>' + m + '%</b></td></tr>'; }).join('') + '</table>' +
        (a.hallazgos || a.plan ? '<h3 class="ob-sec">Hallazgos y plan de mejora</h3><p style="white-space:pre-line">' + E(a.hallazgos || '') + '</p><p style="white-space:pre-line"><b>Plan:</b> ' + E(a.plan || '') + '</p>' : ''));
      s.querySelector('[data-imp]').onclick = () => window.print();
      s.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (!cerrada) evaluar(a, g, C.find(c => c.id == b.dataset.c)); });
      const mu = s.querySelector('[data-mu]'); if (mu) mu.onclick = () => muestra(a, g);
      const ma = s.querySelector('[data-ma]'); if (ma) ma.onclick = () => OB.ficha('Caso a mano', [{ k: 'historia_id', l: 'Número de la historia en el 360 (si lo tiene)', t: 'num' }, { k: 'fecha', l: 'Fecha de la atención', t: 'fecha', req: true }, { k: 'profesional', l: 'Profesional', t: 'texto', req: true }, { k: 'paciente', l: 'Paciente (iniciales o nombre)', t: 'texto' }], {}, async v => { v.auditoria_id = a.id; v.respuestas = {}; await OB.guardar('gpc_casos', v); OB.refrescar(); });
      const ce = s.querySelector('[data-ce]'); if (ce) ce.onclick = () => OB.ficha('Cerrar auditoría', [{ k: 'hallazgos', l: 'Hallazgos', t: 'area', req: true, def: porCrit.filter(x => x.p != null && x.p < (g.meta || 90)).map(x => '• ' + x.k.t + ': ' + x.p + '%').join('\n') }, { k: 'plan', l: 'Plan de mejora (qué se va a hacer, quién y cuándo)', t: 'area', req: p != null && p < (g.meta || 90) }, { k: 'resp_tmp', l: 'Responsable del plan', t: 'texto', si: () => p != null && p < (g.meta || 90) }, { k: 'fecha_tmp', l: 'Fecha límite del plan', t: 'fecha', si: () => p != null && p < (g.meta || 90) }],
        {}, async v => { const resp = v.resp_tmp, f = v.fecha_tmp; const fila = { id: a.id, hallazgos: v.hallazgos, plan: v.plan, pct: p, estado: 'CERRADA' };
          if (p != null && p < (g.meta || 90) && v.plan) { await OB.tarea('GPC-' + a.id, { titulo: 'Plan de mejora: adherencia a ' + g.nombre + ' (' + p + '%, ' + a.periodo + ')', detalle: v.plan, eje: 'PAMEC', origen: 'Adherencia a guías', responsable: resp || null, fecha_limite: f || null, prioridad: 'ALTA' }); fila.q_tarea_ref = 'GPC-' + a.id; }
          await OB.guardar('gpc_auditorias', fila); OB.refrescar(); });
    };
    OB.mod({ id: 'gpc', orden: 9, ico: '📘', nom: 'Adherencia a guías', corto: 'Guías', desc: 'Listas de chequeo por guía, muestra de historias, % por profesional', resumen, vistas: V });
  }
})();
