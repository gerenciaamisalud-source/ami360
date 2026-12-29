/* AMI SALUD 360 Nube · COBRO DENTRO DE CADA CUADRO (v145 · 16 dic 2026)
   El mismo recorrido en laboratorios, consultas, medicamentos, especialistas, procedimientos y estética:
   1 cédula → si falta algo se actualiza la ficha → 2 lo que se le hace → 3 pago → se guarda, se factura (prueba) y se imprime.
   v197: si la cédula es de un funcionario, sale precio TTP y la opción de descontar de nómina (rpc func_de y func_fiar → nom_deudas).
   Usa de mod_paciente: pacExigir. De mod_factura: facPac, facImprimir. Los formularios viven en mod_cuadros. */
(function () {
  const solo = v => Number(String(v == null ? '' : v).replace(/\D/g, '')) || 0;
  const mas = n => { const d = new Date(hoyISO() + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

  /* ── v197 · Funcionarios de la clínica: precio TTP siempre (el Dr. Juan Pablo no en medicamentos) y pueden fiar con descuento de nómina ── */
  const MEDPX = ['mf', 'ff', 'ms'];
  window.cobFunc = async doc => { const d = String(doc || '').replace(/\D/g, ''); if (d.length < 5) return null; const { data, error } = await sb.rpc('func_de', { p_doc: d }).then(x => x, e => ({ error: e })); return error ? null : data; };
  window.cobFuncAviso = (fn, med) => '<div class="aviso ok">👩‍⚕️ <b>Es funcionario(a) de la clínica</b>: ' + (med && fn.reservado ? 'sus medicamentos tienen precio reservado: <b>que los facturen Danelly o Jessica</b>' : med && Number(fn.desc_conv) ? 'en medicamentos se le aplica su precio acordado' : med && !fn.ttp_med ? 'en medicamentos paga precio particular' : 'se cobra precio TTP') + '. Puede pagar ahora o escoger <b>«Descontar de nómina»</b> en el pago.</div>';


  /* ── v28dic · Buscar al paciente por NOMBRE cuando no se sabe la cédula (pedido de recepción). Busca en pacientes y en TTP ── */
  window.pacPorNombre = function (inp, alElegir) {
    if (!inp || inp.dataset.pnb) return; inp.dataset.pnb = '1';
    const box = document.createElement('div'); box.className = 'pnb'; box.style.cssText = 'position:relative;z-index:30'; inp.insertAdjacentElement('afterend', box);
    let n = 0, tk = null;
    const cerrar = () => { box.innerHTML = ''; };
    const buscar = async () => {
      const q = inp.value.trim(), t = ++n; if (inp.readOnly || q.length < 3 || /^\d+$/.test(q)) return cerrar();
      const pat = '%' + q.replace(/[%,()*_]/g, ' ').trim().split(/\s+/).join('%') + '%';
      const [a, b] = await Promise.all([sb.from('pacientes').select('documento,nombre').ilike('nombre', pat).limit(10).then(r => r.data || [], () => []), sb.from('ttp').select('documento,nombre').ilike('nombre', pat).limit(10).then(r => r.data || [], () => [])]);
      if (t !== n || inp.readOnly) return; const vis = new Set(), L = [];
      a.concat(b).forEach(x => { const d = String(x.documento || '').replace(/\D/g, ''); if (d.length >= 5 && !vis.has(d)) { vis.add(d); L.push({ d, nom: x.nombre || '' }); } });
      box.innerHTML = '<div style="position:absolute;left:0;right:0;top:2px;background:#fff;border:1px solid #c9d8d4;border-radius:10px;box-shadow:0 8px 24px #0002;max-height:260px;overflow:auto">' + (L.length ? L.slice(0, 12).map((x, i) => '<button type="button" data-pn="' + i + '" style="display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #eef3f1;background:#fff;padding:9px 12px;cursor:pointer;font-size:14.5px"><b>' + esc(x.nom) + '</b> <span class="muted">· C.C. ' + esc(x.d) + '</span></button>').join('') : '<p class="muted" style="margin:0;padding:9px 12px">No encontré pacientes con ese nombre. Escriba la cédula.</p>') + '</div>';
      box.querySelectorAll('[data-pn]').forEach(bt => bt.onclick = () => { const x = L[+bt.dataset.pn]; cerrar(); alElegir(x.d, x.nom); });
    };
    inp.addEventListener('input', e => { if (!e.isTrusted) return; clearTimeout(tk); tk = setTimeout(buscar, 400); });
    inp.addEventListener('blur', () => setTimeout(cerrar, 250));
  };
  /* ── Paso 1: el paciente. Mientras la ficha no esté completa, lo demás no aparece ── */
  window.cobPaciente = function (px, F, ponUsu, listo) {
    const el = s => $(px + s); let n = 0, tk = null, auto = '';
    const ver = ok => { F.listo = ok; el('Resto').hidden = !ok; el('Guardar').hidden = !ok; if (ok && F.verPago) F.verPago(); };
    ver(false); el('Nom').readOnly = false; if (!el('Nom').placeholder || /Nombre del paciente/i.test(el('Nom').placeholder)) el('Nom').placeholder = 'O escriba el nombre para buscarlo'; F.recarga = () => ponUsu(F.usu);
    window.pacPorNombre(el('Nom'), (d, nom) => { el('Doc').value = d; el('Nom').value = nom; clearTimeout(tk); revisar(); });
    async function revisar(ya) {
      const doc = el('Doc').value.replace(/\D/g, ''), nomCita = el('Nom').value, t = ++n; ver(false); F.ttp = null; F.pac = null; F.US = null; F.func = null; F.ponPagos && F.ponPagos(); if (doc.length < 5) { el('Info').innerHTML = ''; el('Nom').readOnly = false; if (doc.length) el('Nom').value = ''; return; } el('Nom').readOnly = true;
      el('Info').innerHTML = '<p class="muted" style="margin:8px 0 0">Buscando al paciente…</p>';
      let r; try { r = await window.facPac(doc); } catch (e) { if (t !== n || !el('Info')) return; /* sin internet no se frena la atención */
        el('Nom').readOnly = false; el('Info').innerHTML = '<div class="aviso nar">📴 No pude consultar la ficha. Escriba el nombre y registre; la factura se hace cuando vuelva el internet.</div>'; ver(true); return; }
      if (t !== n || !el('Info')) return;
      if (!r.p || r.faltan.length) {
        const nom = r.p && r.p.nombre || r.tt && r.tt.nombre || nomCita || '';
        const abrir = () => window.pacExigir({ documento: doc, paciente: nom }, () => revisar(true));
        el('Info').innerHTML = '<div class="aviso nar" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:220px">' + (r.p ? '📋 <b>' + esc(nom || 'Ya es paciente') + '</b> · <b>Faltan datos para la historia clínica electrónica:</b> ' + esc(r.faltan.join(', ')) + '. Sin ellos no se puede facturar.' : r.conocido ? '📋 <b>' + esc(nom || 'Ya es paciente') + '</b>: primero hay que actualizar su ficha.' : '🆕 <b>Paciente nuevo.</b> Primero hay que crear su ficha.') + '</span><button type="button" class="btn" id="' + px + 'Ficha">' + (r.p ? '📝 Completar datos' : r.conocido ? '📝 Actualizar datos' : '➕ Crear paciente') + '</button></div>';
        el('Ficha').onclick = abrir; if (r.conocido && auto !== doc && !document.getElementById('pacVel')) { auto = doc; abrir(); } return;
      }
      const fn = await window.cobFunc(doc), med = MEDPX.includes(px); if (t !== n || !el('Info')) return;
      if (fn) { const par = med && !fn.ttp_med; F.pac = r.p; F.func = fn; F.ttp = { estado: 'activos', meses_mora: 0, funcionario: true }; F.bloq = F.alerta = ''; F.US = par ? USUARIOS.filter(u => u[0] !== 'TTP') : null; el('Nom').readOnly = true; el('Nom').value = r.p.nombre; el('Info').innerHTML = window.cobFuncAviso(fn, med); ponUsu(par ? 'PARTICULAR' : 'TTP'); F.ponPagos && F.ponPagos(); ver(true); if (listo) listo(); return; }
      F.pac = r.p; F.ttp = r.tt; F.bloq = r.bloq; F.alerta = r.alerta; if (r.tipoV !== 'TTP') F.US = USUARIOS.filter(u => u[0] !== 'TTP');
      el('Nom').readOnly = true; el('Nom').value = r.p.nombre;
      el('Info').innerHTML = r.u ? window.usuAviso(r.u) : r.bloq ? '<div class="aviso mal">🔒 ' + esc(r.bloq) + '</div>' : r.alerta ? '<div class="aviso nar">⚠ ' + esc(r.alerta) + '</div>' : '<div class="aviso ok">✔ Ficha completa · ' + (r.tt ? '<b>TTP activo y al día</b>' : 'no es TTP') + '</div>';
      ponUsu(r.usu); ver(true); if (listo) listo();
    }
    el('Doc').oninput = e => { clearTimeout(tk); n++; if (e.isTrusted) { el('Nom').value = ''; el('Nom').readOnly = false; } ver(false); tk = setTimeout(revisar, 700); };
    el('Doc').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tk); revisar(); } };
  };

  /* ── v154 · Lo que no está en la lista: se escribe con su precio. Queda marcado «manual» para que gerencia lo vea y lo cree después ── */
  window.cobLibre = function (box, o, agregar) {
    if (!box) return; const cerrado = () => { box.innerHTML = '<button type="button" class="btn sec peq" data-lb style="margin-top:8px">✍️ ¿No aparece? Escribirlo con su precio</button>' + (o.med ? ' <button type="button" class="btn peq" data-ls style="margin-top:8px">🔎 Buscarlo en el depósito</button>' : ''); box.querySelector('[data-lb]').onclick = abrir; if (o.med) box.querySelector('[data-ls]').onclick = deposito; };
    /* v222 · buscar el medicamento o insumo en la bodega: entra con su código, su tarifa y descuenta inventario */
    function deposito() {
      box.innerHTML = '<div style="background:#eef8f5;border:1.5px solid #8fcbbb;border-radius:12px;padding:10px 12px;margin-top:8px"><b>🔎 Buscar en el depósito</b><div class="grid g2" style="margin-top:6px"><div><label>Nombre, código o código de barras</label><input data-dq autocomplete="off" placeholder="Ej.: dipirona hioscina"></div><div><label>Cantidad</label><input data-dc type="number" min="1" value="1"></div></div><div data-dr></div><button type="button" class="btn sec peq" data-lc style="margin-top:8px">Cerrar</button></div>';
      const q = s => box.querySelector(s); let tk, n = 0; q('[data-lc]').onclick = cerrado; q('[data-dq]').value = (o.texto ? o.texto() : '').trim();
      const busca = async () => { const t = q('[data-dq]').value.trim(), k = ++n; if (t.length < 3) { q('[data-dr]').innerHTML = ''; return; } const r = await sb.rpc('med_buscar', { p_texto: t }).then(x => x, e => ({ error: e })); if (k !== n || !q('[data-dr]')) return; if (r.error) { q('[data-dr]').innerHTML = '<div class="aviso mal">No se pudo buscar: ' + esc(r.error.message) + '</div>'; return; } const R = (r.data || []).slice(0, 20);
        q('[data-dr]').innerHTML = R.length ? '<div style="background:#fff;border:1px solid var(--b);border-radius:12px;max-height:280px;overflow:auto;margin-top:8px">' + R.map((m, i) => { const p = o.med.precio(m), h = Math.floor(Number(m.existen) || 0); return '<button type="button" data-di="' + i + '"' + (p == null ? ' disabled' : '') + ' style="display:flex;justify-content:space-between;gap:10px;width:100%;background:none;border:0;border-bottom:1px solid #eef3f1;padding:10px 12px;text-align:left;font:inherit;color:inherit;cursor:pointer;text-transform:none"><span>💊 ' + esc(m.nombre) + ' <small class="muted">· ' + (h > 0 ? 'hay ' + h : 'agotado') + '</small></span><b>' + (p == null ? 'sin tarifa' : pesos(p)) + '</b></button>'; }).join('') + '</div>' : '<p class="muted" style="margin:8px 0 0">No está en el depósito con ese nombre. Pruebe con una sola palabra.</p>';
        box.querySelectorAll('[data-di]').forEach(b => b.onclick = () => { const m = R[+b.dataset.di], c = Math.max(1, Math.round(+q('[data-dc]').value) || 1), h = Math.floor(Number(m.existen) || 0); if (c > h) return toast(h < 1 ? '⛔ «' + m.nombre + '» está agotado en el sistema: no se puede facturar. Escoja otro que sí haya o avísele a Danelly para cargarlo.' : 'El sistema ve ' + h + ' y está facturando ' + c + '. Sin existencia no se factura: baje la cantidad.', 7000); /* v382: sin existencia no se factura */ o.med.poner(m, c, o.med.precio(m)); cerrado(); }); };
      q('[data-dq]').oninput = () => { clearTimeout(tk); tk = setTimeout(busca, 300); }; q('[data-dq]').focus(); busca();
    }
    function abrir() {
      box.innerHTML = '<div style="background:#fff8ef;border:1.5px dashed #f0b56b;border-radius:12px;padding:10px 12px;margin-top:8px"><b>✍️ ' + o.titulo + '</b><div class="grid g2" style="margin-top:6px"><div><label>Nombre</label><input data-ln autocomplete="off" maxlength="160" placeholder="' + o.ej + '"></div><div><label>Precio</label><input data-lp inputmode="numeric" autocomplete="off" placeholder="$ 0"></div></div><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn peq" data-la>＋ Agregar</button><button type="button" class="btn sec peq" data-lc>Cancelar</button></div><div data-lm></div><p class="muted" style="margin:6px 0 0;font-size:12.5px">Busque primero en la lista. Si lo escribe, no descuenta inventario, y el precio no cambia con la tarifa.</p></div>';
      const q = s => box.querySelector(s), N = q('[data-ln]'), V = q('[data-lp]'), mal = t => { q('[data-lm]').innerHTML = '<div class="aviso mal">' + t + '</div>'; };
      N.value = (o.texto ? o.texto() : '').trim(); V.oninput = () => { const v = solo(V.value); V.value = v ? v.toLocaleString('es-CO') : ''; };
      const ok = () => { const nombre = N.value.trim().replace(/\s+/g, ' ').toUpperCase(), precio = solo(V.value); if (nombre.length < 4) { N.focus(); return mal('Escriba el nombre completo.'); } if (!precio) { V.focus(); return mal('Escriba el precio.'); } if (precio > 20000000) return mal('Revise el precio: es demasiado alto.');
        if (agregar({ nombre, precio, manual: true }) === false) return mal('Ya está en la nota.'); cerrado(); };
      q('[data-la]').onclick = ok; q('[data-lc]').onclick = cerrado; [N, V].forEach(x => x.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }); (N.value ? V : N).focus();
    }
    cerrado();
  };

  /* ── Paso 3: el pago ── */
  const MED = [['EFECTIVO', '💵 Efectivo'], ['TRANSFERENCIA', '🏦 Transferencia'], ['DATAFONO', '💳 Datáfono'], ['MIXTO', '➗ Mixto'], ['CREDITO', '📅 Crédito']];
  window.cobPagoHtml = px => '<div class="cob-pago"><div class="cob-t"><span>Total a cobrar</span><b id="' + px + 'PT">$0</b></div><label>Forma de pago</label><div class="chips" id="' + px + 'Pago"></div><div id="' + px + 'PD" style="margin-top:8px"></div><div id="' + px + 'PV"></div></div>';
  window.cobPago = function (px, F, total, cuales) {
    const MEDS = cuales ? MED.filter(m => cuales.includes(m[0])) : MED;
    const el = s => $(px + s), val = s => el(s) ? solo(el(s).value) : 0; F.pago = 'EFECTIVO';
    const caja = (id, t) => '<div><label for="' + px + id + '">' + t + '</label><input id="' + px + id + '" data-pl inputmode="numeric" autocomplete="off" placeholder="$ 0"></div>', ref = '<div><label for="' + px + 'Re">N.º de comprobante (opcional)</label><input id="' + px + 'Re" autocomplete="off"></div>';
    const rep = () => { const T = total(), k = F.pago; if (k === 'ENTIDAD') return { ef: 0, tr: 0, cr: T }; const ef = val('Ef'), tr = val('Tr'); return k === 'EFECTIVO' ? { ef: T, tr: 0, cr: 0 } : k === 'MIXTO' ? { ef, tr: T - ef, cr: 0 } : k === 'CREDITO' ? { ef, tr, cr: T - ef - tr } : k === 'NOMINA' ? { ef: 0, tr: 0, cr: T } : { ef: 0, tr: T, cr: 0 }; };
    const ver = F.verPago = () => { if (!el('PT')) return; if (window.entCobro) window.entCobro(px, F); if (F.pago === 'ENTIDAD' && !(F.usu === 'CONVENIO' && F.ent)) { pon(MEDS[0][0]); return; } const T = total(), k = F.pago, r = rep(); el('PT').textContent = pesos(T); let h = '';
      if (k === 'EFECTIVO' && val('Con')) { const d = val('Con') - T; h = d < 0 ? '<div class="aviso mal">Faltan ' + pesos(-d) + '</div>' : '<div class="aviso ok">Devuelva <b style="font-size:19px">' + pesos(d) + '</b></div>'; }
      if (k === 'MIXTO') h = '<div class="aviso ' + (r.ef > 0 && r.tr > 0 ? 'ok' : 'nar') + '">Por transferencia: <b>' + pesos(Math.max(0, r.tr)) + '</b></div>';
      if (k === 'ENTIDAD') h = '<div class="aviso info">🏢 ' + (F.ent.modalidad === 'CAPITA' ? 'Va por la cápita de <b>' : 'Queda en la cuenta de <b>') + esc(F.ent.razon_social || F.ent.nombre) + '</b>: ' + pesos(T) + '. Al paciente no se le cobra y no entra plata a la caja.</div>'; if (k === 'NOMINA') h = '<div class="aviso nar">🧾 Se le descuentan <b style="font-size:19px">' + pesos(T) + '</b> a ' + esc(F.func ? F.func.nombre : '') + ' de la nómina. No entra plata a la caja.</div>';
      if (k === 'CREDITO') h = '<div class="aviso nar">Queda debiendo <b style="font-size:19px">' + pesos(Math.max(0, r.cr)) + '</b></div>'; el('PV').innerHTML = h; };
    const pon = k => { F.pago = k; chips(px + 'Pago', F.usu === 'CONVENIO' && F.ent && !F.func ? [['ENTIDAD', '🏢 Lo paga la entidad']].concat(MEDS) : F.func ? MEDS.filter(m => m[0] !== 'CREDITO').concat([['NOMINA', '🧾 Descontar de nómina']]) : MEDS, k, pon);
      el('PD').innerHTML = k === 'EFECTIVO' ? caja('Con', '¿Con cuánto paga? (opcional)') : k === 'MIXTO' ? '<div class="grid g2">' + caja('Ef', 'En efectivo') + ref + '</div>' : k === 'CREDITO' ? '<div class="grid g3">' + caja('Ef', 'Abona en efectivo') + caja('Tr', 'Abona por transferencia') + '<div><label for="' + px + 'Ve">Se compromete a pagar el</label><input type="date" id="' + px + 'Ve" min="' + hoyISO() + '" value="' + mas(30) + '"></div></div>' : k === 'NOMINA' || k === 'ENTIDAD' ? '' : ref;
      el('PD').querySelectorAll('[data-pl]').forEach(i => i.oninput = () => { const v = solo(i.value); i.value = v ? v.toLocaleString('es-CO') : ''; ver(); }); ver(); }; pon(MEDS[0][0]); F.ponPagos = () => { if (el('Pago')) pon(F.func ? (F.pago === 'CREDITO' ? 'NOMINA' : F.pago) : F.pago === 'NOMINA' ? MEDS[0][0] : F.pago); };
    /* Devuelve lo que se paga, o { mal } con lo que hay que corregir */
    F.leerPago = () => { const T = total(), k = F.pago, r = rep(), me = window.entMal ? window.entMal(px, F) : ''; if (me) return { mal: me }; if (k === 'ENTIDAD') return Object.assign(r, { k: 'CREDITO', ent: F.ent.id, entN: F.ent.razon_social || F.ent.nombre, vence: null, ref: null });
      if (k === 'NOMINA') { if (!F.func) return { mal: 'Solo se le descuenta de nómina a un funcionario. Escriba su cédula.' }; if (T <= 0) return { mal: 'No hay nada que fiar: el valor es $0. Escoja efectivo.' }; const h = new Date(hoyISO() + 'T12:00:00'), fin = new Date(h.getFullYear(), h.getMonth() + 1, 0, 12); return Object.assign(r, { k: 'CREDITO', nomina: true, vence: fin.getFullYear() + '-' + String(fin.getMonth() + 1).padStart(2, '0') + '-' + String(fin.getDate()).padStart(2, '0'), ref: null }); }
      if (k === 'EFECTIVO' && val('Con') && val('Con') < T) return { mal: 'Lo que entrega no alcanza para el total.' };
      if (k === 'MIXTO' && (r.ef <= 0 || r.tr <= 0)) return { mal: 'En pago mixto escriba cuánto es en efectivo (menos que el total).' };
      if (k === 'CREDITO' && r.cr <= 0) return { mal: 'El abono cubre todo: no es crédito. Elija otra forma de pago.' };
      if (k === 'CREDITO' && (!el('Ve').value || el('Ve').value < hoyISO())) return { mal: 'Escriba la fecha en que se compromete a pagar.' };
      const c = el('Re') ? el('Re').value.trim() : ''; return Object.assign(r, { k, vence: k === 'CREDITO' ? el('Ve').value : null, ref: k === 'DATAFONO' ? ('Datáfono ' + c).trim() : c || null }); };
  };

  /* ── Guarda la atención, hace la factura de prueba y la imprime. Si la factura falla, la atención ya quedó guardada ── */
  window.cobGuardar = async function (fila, F, r) {
    Object.assign(fila, { forma_pago: r.k, efectivo: r.ef, transferencia: r.tr });
    const p = F.pac, hay = !r.ent && p && !fila.items.some(i => i.precio == null) && (fila.valor > 0 || fila.tipo_usuario === 'TTP'), w = hay ? window.open('', '_blank') : null, cerrar = () => { try { w && w.close(); } catch (e) {} };
    const a = await sb.from('atenciones').insert(fila).select('id').single().then(x => x, e => ({ error: e })); if (a.error) { cerrar(); return a; }
    if (r.ent && a.data) { const k = await sb.rpc('ent_cargar', { p_atencion: a.data.id, p_entidad: r.ent }).then(x => x, e => ({ error: e })); return { id: a.data.id, ent: r.entN, sin: k.error ? 'no se cargó a ' + r.entN + ' (' + (k.error.message || 'revise el internet') + '). Avísele a gerencia' : undefined }; }
    if (!hay || !a.data) { cerrar(); return { id: a.data && a.data.id, sin: !a.data ? 'se factura cuando vuelva el internet' : !p ? 'falta la ficha' : fila.items.some(i => i.precio == null) ? 'hay un servicio sin precio: avísele a gerencia' : '' }; }
    const f = await sb.rpc('fac_guardar', { p: { clave: crypto.randomUUID(), documento: fila.documento, paciente: fila.paciente, datos: { tipo_doc: p.tipo_doc || 'CC', celular: p.celular || '', correo: p.correo || '', direccion: p.direccion || '', municipio: p.municipio || '' }, tipo_usuario: fila.tipo_usuario, tarifa_nota: F.bloq || F.alerta || null,
      items: fila.items.reduce((L, i) => { const y = !i.codigo && L.find(z => !z.codigo && z.nombre === i.nombre && z.precio === Number(i.precio)); if (y) y.cantidad += Number(i.cantidad) || 1; else L.push({ manual: i.manual || undefined, nombre: i.nombre, codigo: i.codigo || null, cantidad: Number(i.cantidad) || 1, precio: Number(i.precio) }); return L; }, []), efectivo: r.ef, transferencia: r.tr, es_credito: r.k === 'CREDITO', transf_ref: r.ref, vence: r.vence, nota: F.ent ? (F.ent.razon_social || F.ent.nombre) : null, atenciones: [a.data.id], por: window.CZ_VISTA ? (window.CZ_VISTA_NOMBRE || YO.nombre) : null } }).then(x => x, e => ({ error: e }));
    if (f.error) { cerrar(); return { id: a.data.id, sin: 'no se pudo facturar (' + (f.error.message || 'revise el internet') + '). Hágala en «Facturas y cartera»' }; }
    const fi = r.nomina ? await window.cobFiar(f.data.id) : ''; window.facImprimir(f.data, w); return { id: a.data.id, nro: f.data.nro, sin: fi || undefined, nomina: r.nomina && !fi };
  };
  window.cobFiar = async fac => { const x = await sb.rpc('func_fiar', { p_fac: fac }).then(y => y, e => ({ error: e })); return x.error ? 'no se cargó a la nómina (' + (x.error.message || 'revise el internet') + '). Avísele a gerencia' : ''; };
  window.cobAviso = (r, t) => toast((r.sin ? '⚠ ' : '✅ ') + t + (r.ent && !r.sin ? ' · a la cuenta de ' + r.ent : '') + (r.nro && !r.sin ? ' · factura de prueba ' + r.nro + (r.nomina ? ' · cargado a su nómina' : '') : r.sin ? ' · Quedó registrado, pero ' + r.sin : ''), r.sin ? 8000 : 4000);

  const css = document.createElement('style'); css.textContent = '.cob-p{display:flex;align-items:center;gap:8px;margin:16px 0 8px;color:var(--v);font-size:16px;font-weight:800}.cob-p i{font-style:normal;display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--v);color:#fff;font-size:14px}.cob-pago{background:#f3f9f7;border:1px solid var(--b);border-radius:14px;padding:12px 14px}.cob-t{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid var(--v2);margin-bottom:10px;padding-bottom:4px}.cob-t b{font-size:28px;color:var(--v)}input[readonly]{background:#f3f6f5}[hidden]{display:none!important}'; document.head.appendChild(css);
})();
