/* AMI SALUD 360 Nube · MESA DE REPORTES OBLIGATORIOS (v318 · 24 dic 2026)
   Calendario único de todo lo que la IPS reporta: a quién, qué, cada cuánto, fecha límite, responsable y soporte radicado.
   NO duplica: el catálogo es ami360.obligaciones (el mismo de «Cumplimiento normativo» y del Sistema de calidad) y cada
   reporte hecho se marca también en obligaciones_cumplidas, así las otras pantallas lo ven cumplido.
   Lo nuevo va en ami360.rep_soportes (radicado, archivo, responsable). Requerimientos de entes: q_cumplimientos (mod_cumpl).
   Tareas: q_tareas con ref REP-<obligación>-<periodo>. */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, ymd, MESES, COL, sem } = OB;
    const D = { ob: [], obc: [], sop: [], cum: [], anio: Number(hoy().slice(0, 4)) + (hoy().slice(5, 7) === '12' ? 1 : 0) };
    async function cargar() {
      const [a, b, c, d] = await Promise.all([OB.tabla('obligaciones', 'orden'), OB.tablaSuave('obligaciones_cumplidas', 'fecha desc'), OB.tablaSuave('rep_soportes', 'creado desc'), OB.tablaSuave('q_cumplimientos', 'plazo')]);
      D.ob = a; D.obc = b; D.sop = c; D.cum = d;
    }
    const tipoDe = o => { const r = o.regla || ''; if (/^POR CONFIRMAR/i.test(o.aplica || '') || r === 'POR CONFIRMAR') return 'CONFIRMAR'; if (/^ACTIVAR SI/i.test(o.aplica || '')) return 'ACTIVAR'; if (r === 'EVENTO' || r.indexOf('FEV') === 0) return 'EVENTO'; if (o.periodicidad === 'DIARIA') return 'DIARIA'; if (o.periodicidad === 'SEMANAL' || r.indexOf('SEM') === 0) return 'SEMANAL'; return 'PERIODO'; };
    const hecho = (id, p) => D.obc.some(c => c.obligacion === id && c.periodo === p) || D.sop.some(s => s.obligacion === id && s.periodo === p);
    const nPlazo = o => { const r = o.regla || '', m = r.match(/:(\d+)/); return m ? +m[1] : (o.plazo_dias || 0); };
    /* periodos con fecha límite dentro del año Y (mismo nombre de periodo que usa el index: YYYY-MM, YYYY-Tn, YYYY) */
    function periodos(o, Y) {
      const r = o.regla || '', n = nPlazo(o), out = [];
      if (r.indexOf('ANUAL:') === 0) { const md = r.slice(6); out.push({ p: String(Y - 1), txt: 'Informe del año ' + (Y - 1), vence: Y + '-' + md.slice(0, 2) + '-' + md.slice(2, 4) }); return out; }
      if (r === 'FIJA' || o.periodicidad === 'FECHA' || (o.periodicidad === 'ANUAL' && !r)) { if (o.fecha_fija && +o.fecha_fija.slice(0, 4) === Y) out.push({ p: o.fecha_fija.slice(0, 4), txt: 'Fecha fija', vence: o.fecha_fija }); else if (!o.fecha_fija) out.push({ p: String(Y), txt: 'Falta poner la fecha', vence: null }); return out; }
      if (o.periodicidad === 'MENSUAL' || r.indexOf('MES') === 0) {
        for (let k = -1; k < 11; k++) { const d = new Date(Y, k, 1); const p = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); out.push({ p, txt: 'Mes ' + MESES[d.getMonth()].toLowerCase() + ' ' + d.getFullYear(), vence: ymd(new Date(d.getFullYear(), d.getMonth() + 1, Math.max(1, n || 1))) }); }
        return out.filter(x => +x.vence.slice(0, 4) === Y);
      }
      if (o.periodicidad === 'TRIMESTRAL' || r.indexOf('TRIM') === 0) {
        for (let k = -1; k < 4; k++) { let q = k, yy = Y; if (q < 0) { q = 3; yy = Y - 1; } const v = r.indexOf('TRIM2M') === 0 ? new Date(yy, q * 3 + 4, n || 25) : new Date(yy, q * 3 + 3, n || 30); out.push({ p: yy + '-T' + (q + 1), txt: 'Trimestre ' + (q + 1) + ' de ' + yy, vence: ymd(v) }); }
        return out.filter(x => +x.vence.slice(0, 4) === Y);
      }
      return out;
    }
    function agenda(Y, soloActivas) {
      const L = [];
      D.ob.filter(o => (soloActivas === false || o.activa) && tipoDe(o) === 'PERIODO').forEach(o => periodos(o, Y).forEach(p => L.push(Object.assign({ o, ok: hecho(o.id, p.p) }, p))));
      return L.sort((a, b) => String(a.vence || '9999').localeCompare(String(b.vence || '9999')));
    }
    function estado(x) { const s = sem(x.vence, x.ok); return { c: s[0], t: s[1] }; }

    function resumen() {
      return cargar().then(() => {
        const Y = Number(hoy().slice(0, 4)), L = agenda(Y).concat(agenda(Y + 1)).filter(x => !x.ok && x.vence);
        const venc = L.filter(x => dias(x.vence) < 0 && dias(x.vence) >= -120), prox = L.filter(x => dias(x.vence) >= 0 && dias(x.vence) <= 15);
        const req = D.cum.filter(x => x.estado === 'PENDIENTE' || x.estado === 'EN CURSO');
        const al = venc.slice(0, 8).map(x => ({ c: 'rojo', t: 'Reporte vencido: ' + x.o.nombre + ' (' + x.txt + ', límite ' + fch(x.vence) + ')' }))
          .concat(prox.slice(0, 8).map(x => ({ c: 'amar', t: 'Reporte por vencer: ' + x.o.nombre + ' (límite ' + fch(x.vence) + ')' })))
          .concat(req.filter(x => x.plazo && dias(x.plazo) <= 7).map(x => ({ c: dias(x.plazo) < 0 ? 'rojo' : 'amar', t: 'Requerimiento de ' + x.entidad + ': ' + String(x.asunto || '').slice(0, 80) + ' (plazo ' + fch(x.plazo) + ')' })));
        const conf = D.ob.filter(o => tipoDe(o) === 'CONFIRMAR').length; if (conf) al.push({ c: 'info', t: conf + ' reportes «por confirmar» con la entidad (FT025 Supersalud, RNBD, participación social…)', vista: 'catalogo' });
        return { txt: venc.length ? venc.length + ' vencidos' : prox.length ? prox.length + ' vencen en 15 días' : 'Al día', c: venc.length ? COL.rojo : prox.length ? COL.amar : COL.verde, alertas: al };
      });
    }

    const TIPOS_TXT = { PERIODO: 'Con fecha', EVENTO: 'Cada vez que ocurra', DIARIA: 'Todos los días', SEMANAL: 'Cada semana', CONFIRMAR: 'Por confirmar', ACTIVAR: 'Activar si aplica' };
    function fila(x) {
      const e = estado(x), s = D.sop.find(z => z.obligacion === x.o.id && z.periodo === x.p);
      return '<div class="ob-r" style="--c:' + e.c + '" data-rad="' + E(x.o.id) + '|' + E(x.p) + '|' + (x.vence || '') + '"><span class="ob-pill">' + e.t + '</span><b>' + E(x.o.nombre) + '</b><small>🏛 ' + E(x.o.entidad || '') + ' · ' + E(x.txt) + (x.vence ? ' · límite <b>' + fch(x.vence) + '</b>' : '') + ' · 👤 ' + E(x.o.responsable || '—') + '</small>' +
        (s ? '<small>✔ Radicado ' + E(s.radicado || '—') + ' · ' + fch(s.fecha_envio) + ' ' + OB.btnArch(s.archivo_ruta, 'Soporte') + OB.btnArch(s.enlace, 'Enlace') + '</small>' : '') + '</div>';
    }
    function enlazarFilas(el) {
      el.querySelectorAll('[data-rad]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; const [id, p, v] = b.dataset.rad.split('|'); radicar(id, p, v || null); });
    }

    /* registrar el soporte de un reporte */
    function radicar(id, p, vence) {
      const o = D.ob.find(z => z.id === id); if (!o) return;
      const ya = D.sop.find(z => z.obligacion === id && z.periodo === p), okc = D.obc.find(c => c.obligacion === id && c.periodo === p);
      const info = '<div class="ob-al info" style="cursor:default;display:block"><b>' + E(o.nombre) + '</b><br><small>' + E(o.norma || '') + ' · ' + E(o.entidad || '') + ' · ' + E(o.plataforma || '') + '</small>' + (o.como ? '<br><small>¿Cómo se hace? ' + E(o.como) + '</small>' : '') + (o.verificar ? '<br><small>🔎 ' + E(o.verificar) + '</small>' : '') + (okc && !ya ? '<br><small>✔ Ya figura cumplido en «Cumplimiento normativo» (' + fch(okc.fecha) + (okc.registro ? ', ' + E(okc.registro) : '') + ').</small>' : '') + '</div>';
      if (!OB.escribe()) return OB.ventana(info + '<p class="muted">Solo gerencia y calidad registran los soportes.</p><button class="btn sec" data-cerrar>Cerrar</button>');
      const v0 = ya || { obligacion: id, periodo: p, vence, fecha_envio: hoy(), responsable: o.responsable };
      OB.ficha('Soporte del reporte · ' + p, [
        { k: 'fecha_envio', l: '¿Qué día se envió o se radicó?', t: 'fecha', req: true },
        { k: 'radicado', l: 'Número de radicado o confirmación', t: 'texto', ay: 'El número que da la plataforma o el correo de recibido. Si no dan número, escriba «correo del …».' },
        { k: 'responsable', l: '¿Quién lo hizo?', t: 'texto' },
        { k: 'enlace', l: 'Enlace del soporte (opcional)', t: 'texto', ay: 'Si el pantallazo o el archivo ya está en el Drive, pegue el enlace.' },
        { k: 'nota', l: 'Nota', t: 'area' }
      ], v0, async v => {
        const fila = await OB.guardar('rep_soportes', Object.assign(v, { obligacion: id, periodo: p, vence: vence || v.vence || null, q_tarea_ref: 'REP-' + id + '-' + p }));
        if (!okc) { const ev = /^https?:/.test(v.enlace || '') ? v.enlace : null; const r = await sb.from('obligaciones_cumplidas').insert({ obligacion: id, periodo: p, fecha: v.fecha_envio, evidencia: ev, registro: (v.radicado || 'Soporte en Mesa de reportes'), nota: 'Mesa de reportes #' + fila.id, por: OB.quien() }).select().single(); if (!r.error && r.data) await sb.from('rep_soportes').update({ cumplida_id: r.data.id }).eq('id', fila.id); }
        await OB.cerrarTarea('REP-' + id + '-' + p, 'Radicado ' + (v.radicado || '') + ' · ' + v.fecha_envio);
        OB.refrescar();
      }, { pie: v => info + OB.archivoPie('REP/' + id, 'archivo_ruta', v.archivo_ruta, 'Pantallazo, certificado o archivo enviado'), borrar: ya ? async v => { await OB.borrar('rep_soportes', v.id); OB.refrescar(); } : null });
    }

    async function aTareas(L) {
      let n = 0; for (const x of L) { try { const r = await OB.tarea('REP-' + x.o.id + '-' + x.p, { titulo: 'Reporte: ' + x.o.nombre + ' (' + x.txt + ')', detalle: (x.o.entidad || '') + ' · ' + (x.o.plataforma || '') + '. Registrar el soporte en Obligatorios › Mesa de reportes.', eje: 'Indicadores', origen: 'Mesa de reportes', responsable: x.o.responsable || null, fecha_limite: x.vence, prioridad: dias(x.vence) <= 15 ? 'ALTA' : 'MEDIA' }); if (!r.ya) n++; } catch (e) { T('No se pudo crear la tarea: ' + e.message, 6000); return; } }
      T(n ? '✓ ' + n + ' tareas creadas en Calidad' : 'Esas tareas ya existían.');
    }

    const V = {};
    V.inicio = async function (s) {
      await cargar();
      const Y = Number(hoy().slice(0, 4)), L = agenda(Y).concat(agenda(Y + 1));
      const pend = L.filter(x => !x.ok && x.vence), venc = pend.filter(x => dias(x.vence) < 0 && dias(x.vence) >= -120), prox = pend.filter(x => dias(x.vence) >= 0 && dias(x.vence) <= 45);
      const okA = L.filter(x => x.ok && x.vence && x.vence.slice(0, 4) === String(Y)).length, totA = L.filter(x => x.vence && x.vence.slice(0, 4) === String(Y)).length;
      const req = D.cum.filter(x => x.estado === 'PENDIENTE' || x.estado === 'EN CURSO');
      const pron = pend.filter(x => dias(x.vence) >= 0 && dias(x.vence) <= 30);
      s.innerHTML = OB.marco('📤 Mesa de reportes obligatorios',
        '<p class="muted" style="margin-top:0">Cada reporte con su entidad, fecha límite y soporte. Toque uno para registrar el radicado y el pantallazo; queda cumplido también en «Cumplimiento normativo».</p>' +
        '<div class="ob-kpi"><div><b style="color:' + (venc.length ? COL.rojo : COL.verde) + '">' + venc.length + '</b><small>Vencidos sin soporte</small></div><div><b>' + prox.length + '</b><small>Vencen en 45 días</small></div><div><b>' + okA + ' / ' + totA + '</b><small>Cumplidos de ' + Y + '</small></div><div><b>' + req.length + '</b><small>Requerimientos abiertos</small></div></div>' +
        '<div class="ob-f"><button data-ir="rep:calendario">📅 Calendario del año</button><button data-ir="rep:catalogo">📚 Todos los reportes y su norma</button><button data-ir="rep:historial">🗂 Soportes radicados</button>' + (window.cumVista ? '<button data-cum>📨 Requerimientos de entes (' + req.length + ')</button>' : '') + (OB.escribe() && pron.length ? '<button data-tar>📌 Pasar a Tareas lo de los próximos 30 días (' + pron.length + ')</button>' : '') + '</div>' +
        '<h3 class="ob-sec">⛔ Vencidos en los últimos 4 meses (' + venc.length + ')</h3>' + (venc.length ? venc.map(fila).join('') : '<div class="ob-al verde">✔ Nada vencido.</div>') +
        '<h3 class="ob-sec">⏳ Lo próximo</h3>' + (prox.length ? prox.map(fila).join('') : '<p class="muted">Nada en los próximos 45 días.</p>') +
        '<h3 class="ob-sec">🔁 Por evento, diarios y semanales</h3>' + D.ob.filter(o => ['EVENTO', 'DIARIA', 'SEMANAL'].indexOf(tipoDe(o)) >= 0).map(o => '<div class="ob-r" style="--c:' + COL.azul + '" data-cat="' + E(o.id) + '"><span class="ob-pill">' + TIPOS_TXT[tipoDe(o)] + '</span><b>' + E(o.nombre) + '</b><small>' + E(o.entidad || '') + ' · ' + E(o.norma || '') + '</small></div>').join(''));
      enlazarFilas(s);
      const c = s.querySelector('[data-cum]'); if (c) c.onclick = () => window.cumVista();
      const t = s.querySelector('[data-tar]'); if (t) t.onclick = () => aTareas(pron);
      s.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => verOb(b.dataset.cat));
    };
    V.calendario = async function (s) {
      await cargar();
      const Y = D.anio, L = agenda(Y);
      const porMes = MESES.map(() => []); L.forEach(x => { if (x.vence) porMes[+x.vence.slice(5, 7) - 1].push(x); });
      const sinF = L.filter(x => !x.vence);
      s.innerHTML = OB.marco('📅 Calendario de reportes ' + Y,
        '<div class="ob-f"><button data-y="' + (Y - 1) + '">⬅ ' + (Y - 1) + '</button><button class="on">' + Y + '</button><button data-y="' + (Y + 1) + '">' + (Y + 1) + ' ➡</button><button data-imp class="ob-noprint">🖨 Imprimir</button></div>' +
        '<p class="muted">Fecha límite de cada reporte en ' + Y + '. Verde: con soporte; amarillo: por vencer; rojo: vencido. Toque uno para registrar el soporte.</p>' +
        '<div class="ob-cal">' + porMes.map((m, i) => '<div class="ob-mes"><h4>' + MESES[i] + ' <small class="muted">(' + m.length + ')</small></h4>' + (m.length ? m.map(x => { const e = estado(x); return '<span class="ob-chip" style="--c:' + e.c + '" data-rad="' + E(x.o.id) + '|' + E(x.p) + '|' + x.vence + '"><b>' + x.vence.slice(8) + '</b> · ' + E(x.o.nombre.slice(0, 70)) + '<br><small class="muted">' + E(x.o.entidad || '') + ' · ' + E(x.txt) + '</small></span>'; }).join('') : '<small class="muted">Sin reportes</small>') + '</div>').join('') + '</div>' +
        (sinF.length ? '<h3 class="ob-sec">Sin fecha puesta</h3>' + sinF.map(fila).join('') : '') +
        '<p class="muted" style="font-size:12px">Semanales (SIVIGILA, alertas INVIMA) y diarios (temperatura) no salen en el calendario para no llenarlo: se ven en el inicio de la mesa.</p>');
      enlazarFilas(s);
      s.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { D.anio = +b.dataset.y; V.calendario(s).then(() => OB.enlazar(s)); });
      s.querySelector('[data-imp]').onclick = () => window.print();
    };
    function verOb(id) {
      const o = D.ob.find(z => z.id === id); if (!o) return;
      const ult = D.sop.filter(z => z.obligacion === id).slice(0, 6), tp = tipoDe(o);
      const d = OB.ventana('<h2 style="margin:0 0 6px">' + E(o.nombre) + '</h2><div class="ob-ficha"><p><b>Norma:</b> ' + E(o.norma || '—') + '<br><b>Entidad:</b> ' + E(o.entidad || '—') + '<br><b>Plataforma:</b> ' + E(o.plataforma || '—') + '<br><b>Periodicidad:</b> ' + E(TIPOS_TXT[tp] + (tp === 'PERIODO' ? ' · ' + (o.periodicidad || '').toLowerCase() : '')) + '<br><b>Responsable:</b> ' + E(o.responsable || '—') + '<br><b>¿Aplica?</b> ' + E(o.aplica || 'Sí') + '</p>' +
        (o.como ? '<p><b>¿Cómo se hace?</b> ' + E(o.como) + '</p>' : '') + (o.verificar ? '<p>🔎 ' + E(o.verificar) + '</p>' : '') + (o.fuente_url ? '<p><a href="' + E(o.fuente_url) + '" target="_blank" rel="noopener">📖 Ver la norma</a></p>' : '') + (o.enlace ? '<p><a href="' + E(o.enlace) + '" target="_blank" rel="noopener">🌐 Abrir la plataforma</a></p>' : '') + '</div>' +
        (ult.length ? '<h3>Últimos soportes</h3>' + ult.map(z => '<div class="ob-r" style="--c:' + COL.verde + '"><b>' + E(z.periodo) + ' · ' + fch(z.fecha_envio) + '</b><small>Radicado ' + E(z.radicado || '—') + ' · ' + E(z.responsable || '') + ' ' + OB.btnArch(z.archivo_ruta, 'Soporte') + '</small></div>').join('') : '') +
        '<div class="ob-nav">' + (OB.escribe() && (tp === 'CONFIRMAR' || tp === 'ACTIVAR') && !o.activa ? '<button class="btn" data-act>✔ Sí aplica: activarlo</button>' : '') + (OB.escribe() && (tp === 'EVENTO') ? '<button class="btn" data-ev>+ Registrar un reporte hecho</button>' : '') + '<button class="btn sec" data-cerrar>Cerrar</button></div>', true);
      const a = d.querySelector('[data-act]'); if (a) a.onclick = async () => { if (!confirm('¿Confirmado con la entidad que este reporte sí aplica a AMI SALUD? Quedará activo en el calendario.')) return; const r = await sb.from('obligaciones').update({ activa: true, aplica: 'Confirmado que aplica (' + hoy() + ', ' + OB.quien() + ')' }).eq('id', id); if (r.error) return T('No se pudo: ' + r.error.message); d.remove(); T('✓ Activado'); OB.refrescar(); };
      const ev = d.querySelector('[data-ev]'); if (ev) ev.onclick = () => { d.remove(); radicar(id, 'EV-' + hoy(), null); };
      d.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => OB.abrir(b.dataset.abrir));
    }
    V.catalogo = async function (s) {
      await cargar();
      const grupos = [['PERIODO', '📅 Con fecha límite'], ['SEMANAL', '🔁 Semanales'], ['DIARIA', '☀️ Diarios'], ['EVENTO', '⚡ Cada vez que ocurra'], ['ACTIVAR', '🔌 Activar solo si aplica'], ['CONFIRMAR', '❓ Por confirmar con la entidad']];
      s.innerHTML = OB.marco('📚 Todos los reportes (' + D.ob.length + ')', '<p class="muted">Este es el mismo catálogo de «Cumplimiento normativo». Toque uno para ver la norma, cómo se hace y sus soportes.</p>' +
        grupos.map(g => { const L = D.ob.filter(o => tipoDe(o) === g[0]); return L.length ? '<h3 class="ob-sec">' + g[1] + ' (' + L.length + ')</h3>' + L.map(o => '<div class="ob-r' + (o.activa || g[0] === 'EVENTO' ? '' : ' gris') + '" style="--c:' + (g[0] === 'CONFIRMAR' ? COL.morado : g[0] === 'ACTIVAR' ? COL.gris : COL.azul) + '" data-cat="' + E(o.id) + '"><span class="ob-pill">' + (o.empresa === 'TATAMA' ? 'Tatamá' : o.empresa === 'AMBAS' ? 'AMI y Tatamá' : 'AMI') + '</span><b>' + E(o.nombre) + '</b><small>' + E(o.entidad || '') + ' · ' + E(o.norma || '') + '</small>' + (o.aplica && g[0] !== 'PERIODO' ? '<small>' + E(o.aplica) + '</small>' : '') + '</div>').join('') : ''; }).join(''));
      s.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => verOb(b.dataset.cat));
    };
    V.historial = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('🗂 Soportes radicados (' + D.sop.length + ')', D.sop.length ? D.sop.map(z => { const o = D.ob.find(x => x.id === z.obligacion) || {}; return '<div class="ob-r" style="--c:' + COL.verde + '" data-rad="' + E(z.obligacion) + '|' + E(z.periodo) + '|' + (z.vence || '') + '"><span class="ob-pill">' + fch(z.fecha_envio) + '</span><b>' + E(o.nombre || z.obligacion) + '</b><small>' + E(z.periodo) + ' · radicado ' + E(z.radicado || '—') + ' · ' + E(z.responsable || '') + ' ' + OB.btnArch(z.archivo_ruta, 'Soporte') + OB.btnArch(z.enlace, 'Enlace') + '</small></div>'; }).join('') : '<div class="ob-al info">Todavía no hay soportes. Cuando radique un reporte, tóquelo en la mesa y suba el pantallazo.</div>');
      enlazarFilas(s);
    };

    OB.mod({ id: 'rep', orden: 1, ico: '📤', nom: 'Mesa de reportes', corto: 'Mesa de reportes', desc: 'RIPS, Res. 256, SIVIGILA, INVIMA, SG-SST, residuos, Supersalud…', resumen, vistas: V });
  }
})();
