/* AMI SALUD 360 Nube · COMITÉS OBLIGATORIOS (v318 · 24 dic 2026; v326: botón «Actas para firma»)
   Res. 1995/1999 (historias clínicas), Decreto 780/2016 y Res. 1403/2007 (farmacia y terapéutica), programa de seguridad del paciente,
   Res. 13437/1991 (ética hospitalaria), prevención de infecciones (IAAS), calidad/PAMEC; COPASST y convivencia van en el SG-SST.
   NO duplica: usa los comités que ya están en ami360.q_comites y las actas de q_actas (las mismas del Sistema de calidad).
   Los compromisos de cada acta son tareas de Calidad (q_tareas, ref ACTA<id>, eje Comités), igual que en el Sistema de calidad.
   COPASST y Convivencia se leen de sgsst_comites/sgsst_reuniones y se manejan en el módulo SG-SST.
   Nuevo: com_conformacion (resolución o acta de conformación) y com_actas_arch (PDF del acta firmada). */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, sumaMeses, COL } = OB;
    const OBLIG = [[/seguridad del paciente/i, 'Comité de Seguridad del Paciente', 'Programa de Seguridad del Paciente (MinSalud); Res. 3100/2019', 1], [/historias? cl/i, 'Comité de Historias Clínicas', 'Res. 1995/1999, art. 16', 1], [/farmacia/i, 'Comité de Farmacia y Terapéutica', 'Decreto 780/2016; Res. 1403/2007', 1], [/[ée]tica/i, 'Comité de Ética Hospitalaria', 'Res. 13437/1991', 1], [/infecci|bioseg|iaas/i, 'Comité de Infecciones y Bioseguridad', 'Prevención y control de IAAS (MinSalud)', 1], [/calidad|pamec/i, 'Comité de Calidad (PAMEC)', 'Decreto 780/2016 (SOGC)', 1]];
    const SST = /copasst|convivencia|vig[ií]a/i;
    const D = {};
    async function cargar() {
      const [c, a, t, cf, ar, sc, sr] = await Promise.all([OB.tabla('q_comites', 'id'), OB.tablaSuave('q_actas', 'fecha desc'), OB.tablaSuave('q_tareas', 'fecha_limite', q => q.eq('eje', 'Comités')), OB.tablaSuave('com_conformacion'), OB.tablaSuave('com_actas_arch', 'creado desc'), OB.tablaSuave('sgsst_comites', 'id'), OB.tablaSuave('sgsst_reuniones', 'fecha desc')]);
      Object.assign(D, { c: c.filter(x => x.activo !== false), a, t, cf, ar, sc, sr });
    }
    const actasDe = c => D.a.filter(a => a.comite === c.nombre);
    function prox(c) { const u = actasDe(c)[0]; const ult = (u && u.fecha) || c.ultima; const p = c.proxima && (!ult || c.proxima > ult) ? c.proxima : (ult ? sumaMeses(ult, c.periodicidad_meses || 1) : null); return { ult, p }; }
    const compAbiertos = () => D.t.filter(t => t.estado !== 'CUMPLIDA' && t.estado !== 'CANCELADA');
    function sstInfo(c) { const s = D.sc.find(x => (SST.test(x.tipo || '') || SST.test(x.nombre || '')) && ((/copasst|vig/i.test(c.nombre) && /COPASST|VIGIA/i.test(x.tipo || x.nombre)) || (/convivencia/i.test(c.nombre) && /CONVIVENCIA/i.test(x.tipo || x.nombre)))); if (!s) return null; const r = D.sr.find(z => z.comite_id === s.id); return { s, r }; }

    function resumen() {
      return cargar().then(() => {
        const al = [];
        D.c.filter(c => !SST.test(c.nombre)).forEach(c => { const x = prox(c); if (!x.ult) al.push({ c: 'amar', t: c.nombre + ': sin actas registradas' }); else if (x.p && dias(x.p) < 0) al.push({ c: dias(x.p) < -30 ? 'rojo' : 'amar', t: c.nombre + ': reunión atrasada (tocaba ' + fch(x.p) + ')' }); });
        OBLIG.forEach(o => { if (!D.c.some(c => o[0].test(c.nombre))) al.push({ c: 'rojo', t: 'Falta el ' + o[1] + ' (' + o[2] + ')' }); });
        const cv = compAbiertos().filter(t => t.fecha_limite && dias(t.fecha_limite) < 0); if (cv.length) al.push({ c: 'rojo', t: cv.length + ' compromisos de comités vencidos', vista: 'comp' });
        const r = al.filter(x => x.c === 'rojo').length;
        return { txt: r ? r + ' urgentes' : al.length ? al.length + ' pendientes' : 'Al día', c: r ? COL.rojo : al.length ? COL.amar : COL.verde, alertas: al };
      });
    }

    function edComite(c) {
      const cf = D.cf.find(x => x.comite_id === c.id) || { comite_id: c.id };
      OB.ficha(c.nombre, [{ k: 'integrantes', l: 'Integrantes (uno por renglón: nombre · cargo · rol en el comité)', t: 'area', def: c.integrantes || '' }, { k: 'periodicidad_meses', l: '¿Cada cuánto se reúne?', t: 'op', def: c.periodicidad_meses || 1, o: [[1, 'Cada mes'], [2, 'Cada 2 meses'], [3, 'Cada 3 meses'], [6, 'Cada 6 meses']] }, { k: 'resolucion', l: 'Resolución o acta de conformación (número)', t: 'texto', def: cf.resolucion }, { k: 'fecha', l: 'Fecha de conformación', t: 'fecha', def: cf.fecha }, { k: 'nota', l: 'Funciones u observaciones', t: 'area', def: cf.nota }],
        { archivo_ruta: cf.archivo_ruta }, async v => {
          const r = await sb.from('q_comites').update({ integrantes: v.integrantes, periodicidad_meses: v.periodicidad_meses }).eq('id', c.id); if (r.error) throw new Error(r.error.message);
          await OB.guardar('com_conformacion', { comite_id: c.id, resolucion: v.resolucion, fecha: v.fecha, nota: v.nota, archivo_ruta: v.archivo_ruta }, { upsert: 'comite_id' }); OB.refrescar();
        }, { pie: v => OB.archivoPie('COMITES/CONFORMACION', 'archivo_ruta', v.archivo_ruta, 'Resolución o acta de conformación firmada') });
    }
    function nuevaActa(c) {
      const temas = String(c.orden_dia || 'Verificación de quórum|Lectura del acta anterior|Seguimiento a compromisos|Proposiciones y varios').split('|').filter(Boolean).join('\n');
      OB.ficha('Acta · ' + c.nombre, [{ k: 'fecha', l: 'Fecha de la reunión', t: 'fecha', req: true, def: hoy() }, { k: 'numero', l: 'Número del acta', t: 'texto', def: String(actasDe(c).length + 1) }, { k: 'asistentes', l: 'Asistentes (separados por coma)', t: 'area', req: true, def: String(c.integrantes || '').split('\n').map(z => z.split('·')[0].trim()).filter(Boolean).join(', ') }, { k: 'temas', l: 'Temas tratados', t: 'area', def: temas }, { k: 'desarrollo', l: 'Desarrollo y conclusiones', t: 'area' },
        { k: 'comp_txt', l: 'Compromisos (uno por renglón: qué · responsable · fecha AAAA-MM-DD)', t: 'area', ay: 'Cada compromiso se vuelve una tarea de Calidad con su fecha. Ej.: Socializar el protocolo de caídas · Erika · 2027-02-15' }],
        {}, async v => {
          const comp = String(v.comp_txt || '').split('\n').map(z => z.trim()).filter(Boolean).map(z => { const p = z.split('·').map(w => w.trim()); const f = (p[2] || '').match(/\d{4}-\d{2}-\d{2}/); return { que: p[0], responsable: p[1] || '', fecha: f ? f[0] : null }; });
          const row = { comite: c.nombre, numero: v.numero, fecha: v.fecha, asistentes: v.asistentes, temas: v.temas, desarrollo: v.desarrollo, compromisos: comp, por: OB.quien(), lugar: 'AMI SALUD I.P.S. S.A.S.' };
          const r = await sb.from('q_actas').insert(row).select().single(); if (r.error) throw new Error(r.error.message);
          await sb.from('q_comites').update({ ultima: v.fecha, proxima: sumaMeses(v.fecha, c.periodicidad_meses || 1) }).eq('id', c.id);
          if (comp.length) await sb.from('q_tareas').insert(comp.map(x => ({ titulo: x.que, responsable: x.responsable || null, fecha_limite: x.fecha, eje: 'Comités', origen: 'Acta ' + c.nombre + ' ' + v.fecha, ref: 'ACTA' + r.data.id, estado: 'PENDIENTE', por: OB.quien() })));
          if (v.archivo_ruta) await sb.from('com_actas_arch').insert({ acta_id: r.data.id, archivo_ruta: v.archivo_ruta, por: OB.quien() });
          T('✓ Acta guardada' + (comp.length ? ' y ' + comp.length + ' compromisos pasaron a Tareas' : '')); OB.refrescar();
        }, { pie: v => OB.archivoPie('COMITES/ACTAS', 'archivo_ruta', v.archivo_ruta, 'Acta firmada en PDF (puede subirla después)') });
    }
    async function subirActa(id) { const r = await OB.subir('COMITES/ACTAS'); if (!r) return; const x = await sb.from('com_actas_arch').insert({ acta_id: id, archivo_ruta: r, por: OB.quien() }); if (x.error) return T('No se guardó: ' + x.error.message); OB.refrescar(); }

    const V = {};
    V.inicio = async function (s) {
      await cargar();
      const faltan = OBLIG.filter(o => !D.c.some(c => o[0].test(c.nombre))), ca = compAbiertos(), cv = ca.filter(t => t.fecha_limite && dias(t.fecha_limite) < 0);
      const tarjeta = c => {
        if (SST.test(c.nombre)) { const x = sstInfo(c); return '<div class="card" style="border-left:6px solid ' + COL.azul + '"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:16px;flex:1">🦺 ' + E(c.nombre) + '</b><button class="btn sec peq" data-irmenu="sgsst">Abrir en SG-SST</button></div><small class="muted">Se maneja en el módulo SG-SST (integrantes, periodo y actas).' + (x ? ' Estado: ' + E(x.s.estado || '') + (x.r ? ' · última reunión ' + fch(x.r.fecha) : ' · sin actas') : '') + '</small></div>'; }
        const x = prox(c), A = actasDe(c), cf = D.cf.find(z => z.comite_id === c.id), sm = !x.ult ? [COL.amar, 'Sin actas'] : OB.sem(x.p, false, 7), comp = ca.filter(t => A.some(a => t.ref === 'ACTA' + a.id));
        return '<div class="card" style="border-left:6px solid ' + sm[0] + '"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:16px;flex:1">' + E(c.nombre) + '</b><span class="ob-pill" style="--c:' + sm[0] + ';float:none">' + (x.ult ? 'Próxima: ' + sm[1] : sm[1]) + '</span></div>' +
          '<small class="muted">' + E(c.norma || '') + ' · cada ' + (c.periodicidad_meses || 1) + ' mes(es) · ' + (x.ult ? 'última ' + fch(x.ult) + ' · próxima ' + fch(x.p) : 'sin reuniones') + ' · ' + A.length + ' actas · ' + comp.length + ' compromisos abiertos</small>' +
          '<p style="font-size:13px;margin:6px 0;white-space:pre-line">' + (c.integrantes ? E(c.integrantes) : '<span class="muted">Sin integrantes registrados.</span>') + '</p>' + (cf ? '<small>📜 Conformación: ' + E(cf.resolucion || '') + ' ' + fch(cf.fecha) + ' ' + OB.btnArch(cf.archivo_ruta, 'Ver') + '</small>' : '<small style="color:' + COL.rojo + '">Falta la resolución o acta de conformación.</small>') +
          (OB.escribe() ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn peq" data-acta="' + c.id + '">+ Acta de reunión</button><button class="btn sec peq" data-ec="' + c.id + '">✏️ Integrantes y conformación</button><button class="btn sec peq" data-ir="comites:actas:' + c.id + '">🗂 Actas (' + A.length + ')</button></div>' : '<button class="btn sec peq" data-ir="comites:actas:' + c.id + '">🗂 Actas (' + A.length + ')</button>') + '</div>';
      };
      s.innerHTML = OB.marco('🏛 Comités obligatorios',
        '<p class="muted" style="margin-top:0">Los mismos comités del Sistema de calidad, con integrantes, conformación, actas en PDF y compromisos que pasan a Tareas. COPASST y Convivencia se manejan en el SG-SST.</p>' +
        '<div class="ob-kpi"><div><b>' + D.c.length + '</b><small>Comités activos</small></div><div><b style="color:' + (faltan.length ? COL.rojo : COL.verde) + '">' + faltan.length + '</b><small>Obligatorios que faltan</small></div><div><b>' + ca.length + '</b><small>Compromisos abiertos</small></div><div><b style="color:' + (cv.length ? COL.rojo : COL.verde) + '">' + cv.length + '</b><small>Compromisos vencidos</small></div></div>' +
        '<div class="ob-f"><button data-ir="comites:comp">✅ Seguimiento de compromisos</button>' + (window.AF ? '<button data-ir="comites:firmas">✍️ Actas para firma de los integrantes</button>' : '') + '</div>' +
        (faltan.length ? faltan.map(o => '<div class="ob-al rojo" style="cursor:default">⛔ Falta: ' + E(o[1]) + ' — ' + E(o[2]) + (OB.escribe() ? ' <button class="btn peq" data-crear="' + E(o[1]) + '|' + E(o[2]) + '|' + o[3] + '">Crear</button>' : '') + '</div>').join('') : '') +
        D.c.map(tarjeta).join(''));
      s.querySelectorAll('[data-acta]').forEach(b => b.onclick = () => nuevaActa(D.c.find(c => c.id == b.dataset.acta)));
      s.querySelectorAll('[data-ec]').forEach(b => b.onclick = () => edComite(D.c.find(c => c.id == b.dataset.ec)));
      s.querySelectorAll('[data-crear]').forEach(b => b.onclick = async () => { const [n, norma, p] = b.dataset.crear.split('|'); const r = await sb.from('q_comites').insert({ nombre: n, norma, periodicidad_meses: +p || 1, activo: true }); if (r.error) return T('No se pudo: ' + r.error.message); T('✓ Comité creado'); OB.refrescar(); });
    };
    V.actas = async function (s, id) {
      await cargar();
      const c = D.c.find(x => x.id == id); if (!c) return V.inicio(s);
      const A = actasDe(c);
      s.innerHTML = OB.marco('🗂 Actas · ' + E(c.nombre), (OB.escribe() ? '<button class="btn" data-acta>+ Acta de reunión</button>' : '') +
        (A.length ? A.map(a => { const arch = D.ar.filter(z => z.acta_id === a.id), comp = D.t.filter(t => t.ref === 'ACTA' + a.id);
          return '<div class="ob-r" style="--c:' + (arch.length ? COL.verde : COL.amar) + ';cursor:default"><span class="ob-pill">' + (arch.length ? '✔ PDF firmado' : 'Falta PDF firmado') + '</span><b>' + fch(a.fecha) + (a.numero ? ' · Acta N.º ' + E(a.numero) : '') + '</b><small>👥 ' + E(String(a.asistentes || '').slice(0, 160)) + '</small><small>' + E(String(a.temas || '').replace(/\n/g, ' · ').slice(0, 200)) + '</small>' +
            (comp.length ? '<small>Compromisos: ' + comp.map(t => (t.estado === 'CUMPLIDA' ? '✔ ' : t.fecha_limite && dias(t.fecha_limite) < 0 ? '⛔ ' : '⏳ ') + E(t.titulo)).join(' · ') + '</small>' : '') +
            arch.map(z => OB.btnArch(z.archivo_ruta, 'Acta PDF')).join('') + (OB.escribe() ? '<button class="ob-mini" data-subacta="' + a.id + '">⬆ Subir acta firmada</button>' : '') + '</div>'; }).join('') : '<div class="ob-al info" style="cursor:default">Sin actas todavía.</div>'));
      const b = s.querySelector('[data-acta]'); if (b) b.onclick = () => nuevaActa(c);
      s.querySelectorAll('[data-subacta]').forEach(x => x.onclick = () => subirActa(+x.dataset.subacta));
    };
    V.comp = async function (s) {
      await cargar();
      const L = D.t.slice().sort((a, b) => (a.estado === 'CUMPLIDA') - (b.estado === 'CUMPLIDA') || String(a.fecha_limite || '9').localeCompare(String(b.fecha_limite || '9')));
      s.innerHTML = OB.marco('✅ Compromisos de los comités (' + L.length + ')', '<p class="muted">Son las tareas de Calidad que salieron de las actas. Al cumplir uno, márquelo y deje la evidencia.</p>' +
        (L.length ? L.map(t => { const sm = OB.sem(t.fecha_limite, t.estado === 'CUMPLIDA', 7); return '<div class="ob-r" style="--c:' + sm[0] + '" data-t="' + t.id + '"><span class="ob-pill">' + (t.estado === 'CUMPLIDA' ? '✔ Cumplido' : sm[1]) + '</span><b>' + E(t.titulo) + '</b><small>' + E(t.origen || '') + ' · 👤 ' + E(t.responsable || '—') + (t.fecha_limite ? ' · ' + fch(t.fecha_limite) : '') + (t.evidencia ? ' · evidencia: ' + E(String(t.evidencia).slice(0, 60)) : '') + '</small></div>'; }).join('') : '<div class="ob-al info" style="cursor:default">Sin compromisos.</div>'));
      s.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { if (!OB.escribe()) return; const t = D.t.find(x => x.id == b.dataset.t); if (t.estado === 'CUMPLIDA') return T('Ya está cumplido.');
        OB.ficha('Cumplir compromiso', [{ k: 'evidencia', l: '¿Qué se hizo? (evidencia)', t: 'area', req: true }], {}, async v => { const r = await sb.from('q_tareas').update({ estado: 'CUMPLIDA', hecha_en: new Date().toISOString(), evidencia: v.archivo_ruta ? v.evidencia + ' · calidad/' + v.archivo_ruta : v.evidencia }).eq('id', t.id); if (r.error) throw new Error(r.error.message); OB.refrescar(); }, { pie: v => OB.archivoPie('COMITES/COMPROMISOS', 'archivo_ruta', v.archivo_ruta, 'Evidencia (opcional)') }); });
    };

    V.firmas = async function (s) { s.innerHTML = OB.marco('✍️ Actas para firma', '<div id="afPanel"></div>'); if (window.AF) await window.AF.panel(s.querySelector('#afPanel')); }; /* v326: actas que firma cada integrante (mod_actafirma.js) */
    OB.mod({ id: 'comites', orden: 4, ico: '🏛', nom: 'Comités obligatorios', corto: 'Comités', desc: 'Integrantes, conformación, actas en PDF y compromisos', resumen, vistas: V });
  }
})();
