/* AMI SALUD 360 Nube · MEDICAMENTOS DE CONTROL ESPECIAL (v318 · 24 dic 2026)
   Res. 1478/2006: libro (base de datos) de movimientos con apertura firmada por el representante legal y el director técnico (art. 48;
   los errores no se borran, se corrigen con un asiento nuevo), recetas archivadas y informe mensual al Fondo Rotatorio de Estupefacientes
   dentro de los primeros 10 días calendario de cada mes, en ceros si no hubo movimiento (arts. 91 y 94, Anexo 13).
   SE ACTIVA SOLO SI la droguería dispensa control especial (ce_config.activo). Tablas: ce_config, ce_medicamentos, ce_movimientos,
   ce_informes. El informe enviado también marca la obligación CONTROL_ESPECIAL_FRE de la Mesa de reportes. */
(function () {
  const go = () => { if (!window.AMIOB) return setTimeout(go, 300); iniciar(window.AMIOB); };
  go();
  function iniciar(OB) {
    const { E, T, hoy, fch, dias, MESES, COL } = OB;
    const ESC = ['FARMACIA'];
    const D = { cfg: {} };
    async function cargar() {
      const [c, m, mv, i] = await Promise.all([OB.tablaSuave('ce_config'), OB.tablaSuave('ce_medicamentos', 'nombre'), OB.tablaSuave('ce_movimientos', 'fecha,id'), OB.tablaSuave('ce_informes', 'periodo desc')]);
      D.cfg = {}; c.forEach(x => D.cfg[x.clave] = x.valor || {}); D.m = m; D.mv = mv; D.i = i;
    }
    const activo = () => !!(D.cfg.activo && D.cfg.activo.activo);
    const signo = t => t === 'SALIDA' || t === 'BAJA' ? -1 : 1;
    const saldo = (id, hasta) => D.mv.filter(x => x.medicamento_id === id && (!hasta || x.fecha <= hasta)).reduce((a, x) => a + signo(x.tipo) * Number(x.cantidad || 0), 0);
    const mesAnt = () => { const d = new Date(hoy() + 'T12:00:00'); d.setDate(0); return d.toISOString().slice(0, 7); };
    function resumen() {
      return cargar().then(() => {
        if (!activo()) return { txt: 'Inactivo · activar si se dispensa', c: COL.gris, alertas: [] };
        const al = [], p = mesAnt(), inf = D.i.find(x => x.periodo === p), lim = sumaLim(p);
        if (!inf || !inf.enviado) al.push({ c: dias(lim) < 0 ? 'rojo' : 'amar', t: 'Control especial: informe de ' + p + ' al Fondo Rotatorio (límite ' + fch(lim) + ')', vista: 'informe' });
        if (!D.cfg.apertura || !D.cfg.apertura.ruta) al.push({ c: 'amar', t: 'Control especial: falta el acta de apertura del libro (art. 48)' });
        D.m.filter(m => m.activo !== false && saldo(m.id) < 0).forEach(m => al.push({ c: 'rojo', t: 'Saldo negativo en ' + m.nombre + ': revise el libro' }));
        const r = al.filter(x => x.c === 'rojo').length;
        return { txt: r ? r + ' urgentes' : al.length ? al.length + ' pendientes' : 'Al día', c: r ? COL.rojo : al.length ? COL.amar : COL.verde, alertas: al };
      });
    }
    function sumaLim(p) { const [y, m] = p.split('-').map(Number); const d = new Date(y, m, 10); return OB.ymd(d); }
    async function setCfg(clave, valor) { await OB.guardar('ce_config', { clave, valor }, { upsert: 'clave' }); }

    function movimiento(med) {
      if (!OB.escribe(ESC)) return T('Solo regencia de farmacia, gerencia y calidad.');
      if (!D.m.length) return T('Primero agregue el medicamento en «Medicamentos».');
      OB.ficha('Movimiento del libro', [
        { k: 'medicamento_id', l: 'Medicamento', t: 'lista', req: true, o: D.m.filter(m => m.activo !== false).map(m => [m.id, m.nombre + ' ' + (m.concentracion || '') + ' ' + (m.forma || '')]) },
        { k: 'tipo', l: '¿Qué movimiento es?', t: 'op', req: true, o: [['ENTRADA', 'Entrada', 'Compra al Fondo Rotatorio o a un proveedor autorizado'], ['SALIDA', 'Salida', 'Dispensación con receta oficial'], ['BAJA', 'Baja', 'Vencido o averiado (con acta)'], ['AJUSTE', 'Ajuste o corrección', 'Corrige un asiento anterior: no se borra, se corrige aquí']] },
        { k: 'fecha', l: 'Fecha', t: 'fecha', req: true, def: hoy() },
        { k: 'cantidad', l: 'Cantidad (unidades)', t: 'num', req: true, ay: 'En un ajuste, use número negativo si hay que restar.' },
        { k: 'documento', l: 'Documento soporte', t: 'texto', ay: 'Número de factura (entrada), de receta oficial (salida) o de acta (baja).' },
        { k: 'tercero', l: 'Proveedor o paciente', t: 'texto' },
        { k: 'prescriptor', l: 'Médico que prescribe y su registro', t: 'texto', si: v => v.tipo === 'SALIDA' },
        { k: 'lote', l: 'Lote', t: 'texto' },
        { k: 'nota', l: 'Nota', t: 'area' }
      ], { medicamento_id: med || null }, async v => {
        v.medicamento_id = Number(v.medicamento_id);
        if (v.tipo !== 'AJUSTE' && Number(v.cantidad) <= 0) throw new Error('La cantidad debe ser mayor que cero.');
        if ((v.tipo === 'SALIDA' || v.tipo === 'BAJA') && saldo(v.medicamento_id) - Number(v.cantidad) < 0) throw new Error('No hay saldo suficiente en el libro.');
        await OB.guardar('ce_movimientos', v, { sinAct: true }); OB.refrescar();
      }, { pie: v => OB.archivoPie('CTRLESP/RECETAS', 'receta_ruta', v.receta_ruta, 'Receta oficial, factura o acta') });
    }

    const V = {};
    V.inicio = async function (s) {
      await cargar();
      if (!activo()) {
        s.innerHTML = OB.marco('💊 Medicamentos de control especial', '<div class="ob-al info" style="cursor:default;display:block"><b>Este módulo está apagado.</b><br>Actívelo solo si la droguería compra y dispensa medicamentos de control especial o monopolio del Estado. Al activarlo: libro oficial de movimientos, recetas archivadas e informe mensual al Fondo Rotatorio de Estupefacientes de Caldas (Res. 1478/2006, primeros 10 días de cada mes, en ceros si no hubo movimiento).</div>' +
          (OB.escribe() ? '<button class="btn" data-act>✔ Sí, la droguería dispensa control especial: activar</button>' : '<p class="muted">Lo activa gerencia o calidad.</p>'));
        const a = s.querySelector('[data-act]'); if (a) a.onclick = async () => { if (!confirm('¿Confirmado que la droguería maneja control especial? Se activará el libro y el informe mensual en la Mesa de reportes.')) return; await setCfg('activo', { activo: true, desde: hoy(), por: OB.quien() }); await sb.from('obligaciones').update({ activa: true }).eq('id', 'CONTROL_ESPECIAL_FRE'); T('✓ Activado'); OB.refrescar(); };
        return;
      }
      const p = mesAnt(), inf = D.i.find(x => x.periodo === p), ap = D.cfg.apertura || {};
      s.innerHTML = OB.marco('💊 Medicamentos de control especial',
        '<div class="ob-kpi"><div><b>' + D.m.filter(m => m.activo !== false).length + '</b><small>Medicamentos en el libro</small></div><div><b>' + D.mv.filter(x => x.fecha.slice(0, 7) === hoy().slice(0, 7)).length + '</b><small>Movimientos este mes</small></div><div><b style="color:' + (inf && inf.enviado ? COL.verde : COL.rojo) + '">' + (inf && inf.enviado ? '✔ ' + fch(inf.enviado) : 'Pendiente') + '</b><small>Informe ' + p + ' (límite ' + fch(sumaLim(p)) + ')</small></div><div><b style="color:' + (ap.ruta ? COL.verde : COL.amar) + '">' + (ap.ruta ? '✔' : 'Falta') + '</b><small>Acta de apertura del libro</small></div></div>' +
        '<div class="ob-f">' + (OB.escribe(ESC) ? '<button data-mov>+ Movimiento</button>' : '') + '<button data-ir="ctrlesp:libro">📖 Libro oficial</button><button data-ir="ctrlesp:meds">💊 Medicamentos</button><button data-ir="ctrlesp:informe">📤 Informe mensual</button>' + (OB.escribe() ? '<button data-ap>📜 Acta de apertura</button>' : '') + '</div>' +
        '<h3 class="ob-sec">Saldos del libro hoy</h3>' + (D.m.length ? '<table class="ob-tabla"><tr><th>Medicamento</th><th>Categoría</th><th>Saldo</th><th></th></tr>' + D.m.filter(m => m.activo !== false).map(m => { const sa = saldo(m.id); return '<tr><td>' + E(m.nombre + ' ' + (m.concentracion || '') + ' ' + (m.forma || '')) + '</td><td>' + E(m.categoria || '') + '</td><td style="color:' + (sa < 0 ? COL.rojo : 'inherit') + '"><b>' + sa + '</b> ' + E(m.unidad || '') + '</td><td>' + (OB.escribe(ESC) ? '<button class="ob-mini" data-mm="' + m.id + '">+ Movimiento</button>' : '') + '</td></tr>'; }).join('') + '</table>' : '<div class="ob-al info" style="cursor:default">Agregue los medicamentos de control especial que maneja la droguería en «Medicamentos».</div>'));
      const mv = s.querySelector('[data-mov]'); if (mv) mv.onclick = () => movimiento(null);
      s.querySelectorAll('[data-mm]').forEach(b => b.onclick = () => movimiento(+b.dataset.mm));
      const apb = s.querySelector('[data-ap]'); if (apb) apb.onclick = () => OB.ficha('Acta de apertura del libro', [{ k: 'fecha', l: 'Fecha del acta', t: 'fecha', req: true, def: ap.fecha || hoy() }, { k: 'director', l: 'Director técnico (regente)', t: 'texto', def: ap.director }], { ruta: ap.ruta }, async v => { await setCfg('apertura', { fecha: v.fecha, director: v.director, ruta: v.ruta }); OB.refrescar(); }, { pie: v => OB.archivoPie('CTRLESP/APERTURA', 'ruta', v.ruta, 'Acta firmada por el representante legal y el director técnico') });
    };
    V.meds = async function (s) {
      await cargar();
      s.innerHTML = OB.marco('💊 Medicamentos de control especial', (OB.escribe(ESC) ? '<button class="btn" data-n>+ Medicamento</button>' : '') + (D.m.length ? D.m.map(m => '<div class="ob-r' + (m.activo === false ? ' gris' : '') + '" style="--c:' + COL.morado + '" data-m="' + m.id + '"><span class="ob-pill">Saldo ' + saldo(m.id) + '</span><b>' + E(m.nombre) + ' ' + E(m.concentracion || '') + '</b><small>' + E([m.forma, m.presentacion, m.categoria].filter(Boolean).join(' · ')) + '</small></div>').join('') : '<p class="muted">Sin medicamentos.</p>'));
      const ed = m => OB.ficha(m ? m.nombre : 'Nuevo medicamento', [{ k: 'nombre', l: 'Nombre (principio activo)', t: 'texto', req: true }, { k: 'concentracion', l: 'Concentración', t: 'texto' }, { k: 'forma', l: 'Forma farmacéutica', t: 'texto' }, { k: 'presentacion', l: 'Presentación comercial', t: 'texto' }, { k: 'categoria', l: 'Categoría', t: 'op', o: [['Control especial', 'Control especial'], ['Monopolio del Estado', 'Monopolio del Estado (Fondo Rotatorio)']] }, { k: 'unidad', l: 'Unidad del libro', t: 'texto', def: 'tableta' }, { k: 'activo', l: '¿Se sigue manejando?', t: 'si', def: true }],
        m || {}, async v => { await OB.guardar('ce_medicamentos', v); OB.refrescar(); });
      const n = s.querySelector('[data-n]'); if (n) n.onclick = () => ed(null);
      s.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { if (OB.escribe(ESC)) ed(D.m.find(m => m.id == b.dataset.m)); });
    };
    V.libro = async function (s) {
      await cargar();
      const mes = OB.S.arg || hoy().slice(0, 7);
      const L = D.mv.filter(x => x.fecha.slice(0, 7) === mes);
      s.innerHTML = OB.marco('📖 Libro oficial · ' + mes, '<div class="ob-f ob-noprint"><input type="month" value="' + mes + '" data-mes style="padding:6px;border-radius:10px;border:1px solid #cfe0db"><button data-imp>🖨 Imprimir</button></div>' +
        '<p class="muted">Los asientos no se borran ni se tachan: si hay un error, se hace un «Ajuste o corrección» (Res. 1478/2006, art. 48).</p>' +
        D.m.map(m => { const M = L.filter(x => x.medicamento_id === m.id); if (!M.length) return ''; let sa = saldo(m.id, OB.sumaDias(mes + '-01', -1));
          return '<h3 class="ob-sec">' + E(m.nombre + ' ' + (m.concentracion || '')) + ' <small class="muted">saldo anterior ' + sa + '</small></h3><table class="ob-tabla"><tr><th>Fecha</th><th>Movimiento</th><th>Documento</th><th>Proveedor / paciente</th><th>Prescriptor</th><th>Entra</th><th>Sale</th><th>Saldo</th><th>Soporte</th></tr>' +
            M.map(x => { const q = signo(x.tipo) * Number(x.cantidad); sa += q; return '<tr><td>' + fch(x.fecha) + '</td><td>' + E(x.tipo) + '</td><td>' + E(x.documento || '') + '</td><td>' + E(x.tercero || '') + '</td><td>' + E(x.prescriptor || '') + '</td><td>' + (q > 0 ? q : '') + '</td><td>' + (q < 0 ? -q : '') + '</td><td><b>' + sa + '</b></td><td>' + OB.btnArch(x.receta_ruta, 'Ver') + '</td></tr>'; }).join('') + '</table>'; }).join('') || '<p class="muted">Sin movimientos en ' + mes + '.</p>');
      s.querySelector('[data-mes]').onchange = e => OB.ir('ctrlesp', 'libro', e.target.value);
      s.querySelector('[data-imp]').onclick = () => window.print();
    };
    V.informe = async function (s) {
      await cargar();
      const p = OB.S.arg || mesAnt(), ini = p + '-01', fin = OB.sumaDias(OB.sumaMeses(ini, 1), -1), inf = D.i.find(x => x.periodo === p);
      const filas = D.m.map(m => { const M = D.mv.filter(x => x.medicamento_id === m.id && x.fecha >= ini && x.fecha <= fin); const ant = saldo(m.id, OB.sumaDias(ini, -1)); const ent = M.filter(x => signo(x.tipo) > 0).reduce((a, x) => a + Number(x.cantidad), 0); const sal = M.filter(x => signo(x.tipo) < 0).reduce((a, x) => a + Number(x.cantidad), 0); return { m, ant, ent, sal, fin: ant + ent - sal }; });
      const ceros = filas.every(f => !f.ent && !f.sal);
      s.innerHTML = OB.marco('📤 Informe mensual al Fondo Rotatorio · ' + p, '<div class="ob-f ob-noprint"><input type="month" value="' + p + '" data-mes style="padding:6px;border-radius:10px;border:1px solid #cfe0db"><button data-imp>🖨 Imprimir</button><button data-csv>⬇ CSV</button>' + (OB.escribe(ESC) ? '<button data-reg>✔ Registrar envío</button>' : '') + '</div>' +
        '<div class="ob-al ' + (inf && inf.enviado ? 'verde' : 'amar') + '" style="cursor:default">' + (inf && inf.enviado ? '✔ Enviado el ' + fch(inf.enviado) + ' por ' + E(inf.medio || '') + (inf.radicado ? ' · ' + E(inf.radicado) : '') + ' ' + OB.btnArch(inf.archivo_ruta, 'Soporte') : '⚠️ Límite: ' + fch(sumaLim(p)) + '. Se envía por correo en el formato del Anexo 13 sin cambiar columnas; si no hubo movimiento, en ceros.') + '</div>' +
        '<table class="ob-tabla"><tr><th>Medicamento</th><th>Saldo anterior</th><th>Entradas</th><th>Salidas</th><th>Saldo final</th></tr>' + filas.map(f => '<tr><td>' + E(f.m.nombre + ' ' + (f.m.concentracion || '') + ' ' + (f.m.forma || '')) + '</td><td>' + f.ant + '</td><td>' + f.ent + '</td><td>' + f.sal + '</td><td><b>' + f.fin + '</b></td></tr>').join('') + '</table>' + (ceros ? '<p class="muted">Sin movimiento en el mes: el informe va en ceros.</p>' : ''));
      s.querySelector('[data-mes]').onchange = e => OB.ir('ctrlesp', 'informe', e.target.value);
      s.querySelector('[data-imp]').onclick = () => window.print();
      s.querySelector('[data-csv]').onclick = () => { const csv = '\ufeff' + [['Medicamento', 'Concentración', 'Forma', 'Saldo anterior', 'Entradas', 'Salidas', 'Saldo final']].concat(filas.map(f => [f.m.nombre, f.m.concentracion || '', f.m.forma || '', f.ant, f.ent, f.sal, f.fin])).map(r => r.join(';')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'Control_especial_' + p + '.csv'; a.click(); };
      const reg = s.querySelector('[data-reg]'); if (reg) reg.onclick = () => OB.ficha('Envío del informe ' + p, [{ k: 'enviado', l: 'Fecha de envío', t: 'fecha', req: true, def: hoy() }, { k: 'medio', l: 'Medio', t: 'texto', def: 'Correo electrónico al Fondo Rotatorio de Caldas' }, { k: 'radicado', l: 'Radicado o confirmación', t: 'texto' }, { k: 'nota', l: 'Nota', t: 'area' }],
        inf || { periodo: p }, async v => { v.periodo = p; v.en_ceros = ceros; await OB.guardar('ce_informes', v, { upsert: 'periodo' });
          const ya = await sb.from('obligaciones_cumplidas').select('id').eq('obligacion', 'CONTROL_ESPECIAL_FRE').eq('periodo', p).limit(1); if (!(ya.data && ya.data.length)) await sb.from('obligaciones_cumplidas').insert({ obligacion: 'CONTROL_ESPECIAL_FRE', periodo: p, fecha: v.enviado, registro: v.radicado || 'Informe enviado', nota: 'Desde Control especial', por: OB.quien() });
          OB.refrescar(); }, { pie: v => OB.archivoPie('CTRLESP/INFORMES', 'archivo_ruta', v.archivo_ruta, 'Informe enviado y correo de envío') });
    };
    OB.mod({ id: 'ctrlesp', orden: 6, ico: '💊', nom: 'Control especial', corto: 'Control especial', desc: 'Activar si la droguería dispensa control especial (Res. 1478/2006)', roles: ['FARMACIA'], resumen, vistas: V });
  }
})();
