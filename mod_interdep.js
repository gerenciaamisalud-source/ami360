/* AMI SALUD 360 Nube · INTERDEPENDENCIA Y CONTRATOS DE APOYO (v318 · 24 dic 2026)
   Res. 3100/2019, estándar de interdependencia: cada servicio de apoyo que la IPS necesita (laboratorio de referencia, imágenes,
   esterilización, residuos, mantenimiento, metrología…) debe ser propio o contratado, con contrato vigente y soportes de calidad del proveedor.
   Tabla nueva: int_servicios (precargada con el catálogo de servicios, todo «por verificar»). Enlaza con los documentos que ya están
   en Calidad (q_documentos: 11 gestor de residuos, 14 mantenimiento biomédico, 13 cronograma de infraestructura). */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, COL } = OB;
    const MOD = [['CONTRATADO', 'Contratado con un tercero', 'Hay contrato o convenio con un proveedor'], ['PROPIO', 'Lo hace la IPS', 'Con personal y equipos propios'], ['NO APLICA', 'No aplica', 'La IPS no necesita este servicio'], ['POR VERIFICAR', 'Por verificar', 'Todavía no se ha revisado']];
    const D = {};
    async function cargar() { const [s, q] = await Promise.all([OB.tabla('int_servicios', 'orden,id'), OB.tablaSuave('q_documentos', 'orden')]); D.s = s; D.q = q; }
    function est(x) {
      if (x.modalidad === 'NO APLICA') return [COL.gris, 'No aplica'];
      if (x.modalidad === 'POR VERIFICAR') return [COL.amar, 'Por verificar'];
      if (x.modalidad === 'PROPIO') return [COL.verde, 'Propio'];
      const q = D.q.find(z => z.id === x.q_documento_id), fin = x.fin || (q && q.vence);
      if (!x.contrato_ruta && !(q && (q.url || q.ruta))) return [COL.rojo, 'Sin contrato'];
      if (!fin) return [COL.amar, 'Sin fecha de vencimiento'];
      const sm = OB.sem(fin, false, x.aviso_dias || 30); return [sm[0], dias(fin) < 0 ? 'Contrato vencido' : 'Vence ' + fch(fin)];
    }
    function resumen() {
      return cargar().then(() => {
        const al = [];
        D.s.forEach(x => { const e = est(x); if (e[0] === COL.rojo) al.push({ c: 'rojo', t: x.servicio + ': ' + e[1].toLowerCase() }); else if (x.modalidad === 'CONTRATADO' && e[0] === COL.amar) al.push({ c: 'amar', t: x.servicio + ': ' + e[1].toLowerCase() }); });
        const pv = D.s.filter(x => x.modalidad === 'POR VERIFICAR').length; if (pv) al.push({ c: 'amar', t: pv + ' servicios de apoyo por verificar (¿propio, contratado o no aplica?)' });
        const r = al.filter(x => x.c === 'rojo').length;
        return { txt: r ? r + ' sin contrato o vencidos' : pv ? pv + ' por verificar' : 'Al día', c: r ? COL.rojo : al.length ? COL.amar : COL.verde, alertas: al };
      });
    }
    function editar(x) {
      if (!OB.escribe()) return T('Solo gerencia y calidad.');
      OB.ficha(x ? x.servicio : 'Nuevo servicio de apoyo', [
        { k: 'servicio', l: 'Servicio de apoyo', t: 'texto', req: true },
        { k: 'modalidad', l: '¿Cómo se presta?', t: 'op', req: true, o: MOD },
        { k: 'proveedor', l: 'Proveedor', t: 'texto', si: v => v.modalidad === 'CONTRATADO' },
        { k: 'nit', l: 'NIT del proveedor', t: 'texto', si: v => v.modalidad === 'CONTRATADO' },
        { k: 'reps_proveedor', l: 'Código de habilitación REPS o licencia del proveedor', t: 'texto', ay: 'Si es un prestador de salud, su código REPS; si es gestor de residuos, su licencia ambiental.', si: v => v.modalidad === 'CONTRATADO' },
        { k: 'objeto', l: 'Objeto (qué presta)', t: 'area' },
        { k: 'inicio', l: 'Inicio del contrato', t: 'fecha', si: v => v.modalidad === 'CONTRATADO' },
        { k: 'fin', l: 'Vencimiento del contrato', t: 'fecha', si: v => v.modalidad === 'CONTRATADO' },
        { k: 'aviso_dias', l: '¿Con cuántos días de anticipación avisar?', t: 'op', def: 30, o: [[15, '15 días'], [30, '30 días'], [60, '60 días']], si: v => v.modalidad === 'CONTRATADO' },
        { k: 'valor', l: 'Valor del contrato (opcional)', t: 'num', si: v => v.modalidad === 'CONTRATADO' },
        { k: 'contacto', l: 'Contacto del proveedor', t: 'texto', si: v => v.modalidad === 'CONTRATADO' },
        { k: 'q_documento_id', l: '¿Ya está el contrato en Calidad › Documentos?', t: 'lista', o: D.q.map(q => [q.id, q.grupo + ' · ' + q.nombre]), si: v => v.modalidad === 'CONTRATADO' },
        { k: 'nota', l: 'Nota', t: 'area' }
      ], x || { modalidad: 'CONTRATADO' }, async v => { v.q_documento_id = v.q_documento_id ? Number(v.q_documento_id) : null; v.estado = v.modalidad; await OB.guardar('int_servicios', v); OB.refrescar(); },
      { pie: v => OB.archivoPie('INTERDEP/CONTRATOS', 'contrato_ruta', v.contrato_ruta, 'Contrato o convenio firmado') + OB.archivoPie('INTERDEP/SOPORTES', 'soportes_ruta', v.soportes_ruta, 'Soportes de calidad del proveedor (habilitación, licencia, certificados)'), borrar: x ? async v => { await OB.borrar('int_servicios', v.id); OB.refrescar(); } : null });
    }
    const V = {};
    V.inicio = async function (s) {
      await cargar();
      const cats = [...new Set(D.s.map(x => x.categoria || 'Otros'))];
      const cuenta = k => D.s.filter(x => x.modalidad === k).length;
      s.innerHTML = OB.marco('🔗 Interdependencia y contratos de apoyo',
        '<p class="muted" style="margin-top:0">Res. 3100/2019 (estándar de interdependencia). Toque cada servicio y diga si es propio, contratado o no aplica; si es contratado, suba el contrato y los soportes del proveedor. El 360 avisa antes de que se venza.</p>' +
        '<div class="ob-kpi"><div><b>' + cuenta('CONTRATADO') + '</b><small>Contratados</small></div><div><b>' + cuenta('PROPIO') + '</b><small>Propios</small></div><div><b style="color:' + (cuenta('POR VERIFICAR') ? COL.amar : COL.verde) + '">' + cuenta('POR VERIFICAR') + '</b><small>Por verificar</small></div><div><b>' + D.s.filter(x => est(x)[0] === COL.rojo).length + '</b><small>Sin contrato o vencidos</small></div></div>' +
        (OB.escribe() ? '<button class="btn" data-n>+ Servicio de apoyo</button>' : '') +
        cats.map(c => '<h3 class="ob-sec">' + E(c) + '</h3>' + D.s.filter(x => (x.categoria || 'Otros') === c).map(x => { const e = est(x), q = D.q.find(z => z.id === x.q_documento_id);
          return '<div class="ob-r" style="--c:' + e[0] + '" data-s="' + x.id + '"><span class="ob-pill">' + E(e[1]) + '</span><b>' + E(x.servicio) + '</b><small>' + E([x.proveedor, x.objeto].filter(Boolean).join(' · ')) + '</small>' + (x.nota ? '<small>' + E(x.nota) + '</small>' : '') +
            '<small>' + OB.btnArch(x.contrato_ruta, 'Contrato') + OB.btnArch(x.soportes_ruta, 'Soportes del proveedor') + (q ? '📁 En Calidad: ' + E(q.nombre) + (q.vence ? ' (vence ' + fch(q.vence) + ')' : '') + ' ' + OB.btnArch(q.ruta || q.url, 'Ver') : '') + '</small></div>'; }).join('')).join(''));
      const n = s.querySelector('[data-n]'); if (n) n.onclick = () => editar(null);
      s.querySelectorAll('[data-s]').forEach(b => b.onclick = e => { if (e.target.closest('[data-abrir]')) return; editar(D.s.find(x => x.id == b.dataset.s)); });
    };
    OB.mod({ id: 'interdep', orden: 5, ico: '🔗', nom: 'Interdependencia y contratos', corto: 'Interdependencia', desc: 'Laboratorio de referencia, residuos, mantenimiento, esterilización…', resumen, vistas: V });
  }
})();
