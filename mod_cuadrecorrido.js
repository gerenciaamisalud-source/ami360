/* mod_cuadrecorrido.js · v450 · 31 dic 2026 · CUADRE CORRIDO (orden de Edwin)
   Regla: la caja de cada cajera NO se reinicia cada día. Corre desde el último cuadre que hizo gerencia:
     debe tener = base que quedó en el último cuadre + efectivo facturado + abonos TTP en efectivo + entradas − gastos
   (todo lo registrado a su nombre DESPUÉS de la hora del último cuadre). Se cuadra una sola vez, cuando gerencia quiera.
   Al cuadrar, gerencia escribe lo que contó y la base que le deja; queda la hora nueva y el historial.
   Las transferencias sin comprobante salen en rojo. Datos: meta 'cuadre_corrido'. */
(function(){
  const C = () => sb.schema('ami360');
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $p = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
  const hora = iso => new Date(iso).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const esGer = () => { try { return YO && YO.rol === 'GERENCIA'; } catch (e) { return false; } };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  let META = null;

  async function leerMeta(){ const { data } = await C().from('meta').select('valor').eq('clave', 'cuadre_corrido').maybeSingle(); META = (data && data.valor) || { cajeras: {}, hist: [] }; return META; }

  async function calcular(nombre, k){
    const desde = k.corte;
    const [a, t, g] = await Promise.all([
      C().from('atenciones').select('id,paciente,valor,efectivo,transferencia,forma_pago,estado,creado,nota').eq('registrado_por', nombre).gt('creado', desde).limit(2000),
      C().from('ttp_pagos').select('id,recibo,valor,efectivo,transferencia,anulado,comprobante,creado').eq('registrado_por', nombre).gt('creado', desde).limit(2000),
      C().from('caja').select('id,tipo,valor,descripcion,creado').eq('registrado_por', nombre).gt('creado', desde).limit(2000)]);
    const A = (a.data || []).filter(x => !/ANUL/i.test(x.estado || '')), T = (t.data || []).filter(x => !x.anulado), G = (g.data || []).filter(x => x.tipo !== 'BASE');
    const ef = A.reduce((s, x) => s + (+x.efectivo || 0), 0), tr = A.reduce((s, x) => s + (+x.transferencia || 0), 0);
    const tef = T.reduce((s, x) => s + (+x.efectivo || 0), 0), ttr = T.reduce((s, x) => s + (+x.transferencia || 0), 0);
    const ent = G.filter(x => x.tipo === 'ENTRADA').reduce((s, x) => s + (+x.valor || 0), 0), gas = G.filter(x => x.tipo === 'GASTO').reduce((s, x) => s + (+x.valor || 0), 0);
    const sinSop = T.filter(x => (+x.transferencia || 0) > 0 && !x.comprobante).map(x => 'TTP ' + x.recibo + ' ' + $p(x.transferencia))
      .concat(A.filter(x => (+x.transferencia || 0) > 0 && !/transf|comprob|ref/i.test(x.nota || '')).map(x => 'Factura ' + E(x.paciente) + ' ' + $p(x.transferencia)));
    return { base: +k.base || 0, ef, tr, tef, ttr, ent, gas, n: A.length + T.length, debe: (+k.base || 0) + ef + tef + ent - gas, sinSop, err: [a.error, t.error, g.error].filter(Boolean).map(e => e.message) };
  }

  function fila(nombre, k, r){
    return '<div class="card" style="margin:8px 0;padding:12px;border-left:5px solid #0f6f5c">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>' + E(nombre) + '</b><small class="muted">Último cuadre: ' + E(hora(k.corte)) + '</small></div>' +
      (r.err.length ? '<div class="aviso mal">' + E(r.err.join(' · ')) + '</div>' : '') +
      '<table style="width:100%;font-size:14px;margin-top:6px">' +
      '<tr><td>Base que quedó en el último cuadre</td><td class="der">' + $p(r.base) + '</td></tr>' +
      '<tr><td>+ Efectivo facturado desde entonces</td><td class="der">' + $p(r.ef) + '</td></tr>' +
      '<tr><td>+ Abonos TTP en efectivo</td><td class="der">' + $p(r.tef) + '</td></tr>' +
      (r.ent ? '<tr><td>+ Entradas</td><td class="der">' + $p(r.ent) + '</td></tr>' : '') +
      '<tr><td>− Gastos</td><td class="der">' + $p(r.gas) + '</td></tr>' +
      '<tr style="font-size:17px"><td><b>DEBE TENER EN CAJA HOY</b></td><td class="der"><b>' + $p(r.debe) + '</b></td></tr>' +
      '<tr><td class="muted">Transferencias (van al banco, no a la caja)</td><td class="der muted">' + $p(r.tr + r.ttr) + '</td></tr></table>' +
      (r.sinSop.length ? '<div class="aviso mal" style="margin-top:6px">⚠ Transferencias sin comprobante ni nota: ' + r.sinSop.map(E).join(' · ') + '</div>' : '') +
      (esGer() ? '<div style="margin-top:8px"><button class="btn peq" data-cq="' + E(nombre) + '" data-debe="' + r.debe + '">✅ Cuadrar ahora</button></div>' : '') + '</div>';
  }

  async function cuadrar(nombre, debe, card){
    const contado = prompt('¿Cuánto contó en la caja de ' + nombre + '? (debe tener ' + $p(debe) + ')', String(debe)); if (contado === null) return;
    const base = prompt('¿Con cuánto de base queda para el próximo día?', '0'); if (base === null) return;
    const nC = +String(contado).replace(/\D/g, '') || 0, nB = +String(base).replace(/\D/g, '') || 0, dif = nC - debe;
    await leerMeta(); const ahora = new Date().toISOString();
    META.hist = (META.hist || []).concat([{ cajera: nombre, desde: (META.cajeras[nombre] || {}).corte, hasta: ahora, debia: debe, contado: nC, diferencia: dif, base_nueva: nB, por: YO.nombre }]).slice(-300);
    META.cajeras[nombre] = { corte: ahora, base: nB, nota: 'Cuadre ' + hora(ahora) + ' por ' + YO.nombre + (dif ? ' · diferencia ' + $p(dif) : '') };
    META.cambio = ahora; META.por = YO.nombre;
    const { error } = await C().from('meta').upsert({ clave: 'cuadre_corrido', valor: META }, { onConflict: 'clave' });
    if (error) return alert('No se guardó: ' + error.message);
    try { await C().from('cm_procesos').insert({ area: 'CAJA', proceso: 'Cuadre corrido de ' + nombre, estado: 'CUMPLIDO', responsable: YO.nombre, nota: 'Debía ' + $p(debe) + ', contó ' + $p(nC) + (dif ? ' (diferencia ' + $p(dif) + ')' : ' (exacto)') + '. Base que queda: ' + $p(nB) + '.' }); } catch (e) {}
    toast('✅ ' + nombre + ' cuadrada. Queda con base ' + $p(nB) + (dif ? ' · diferencia ' + $p(dif) : ''), 6000); pintar(card, true);
  }

  async function pintar(card, forzar){
    if (card.dataset.ok && !forzar) return; card.dataset.ok = '1';
    await leerMeta();
    let L = Object.keys(META.cajeras || {});
    if (!esGer()) L = L.filter(n => norm(n) === norm(YO.nombre));
    if (!L.length) { card.remove(); return; }
    card.innerHTML = '<h3 style="margin:0;color:var(--v)">💰 Cuadre de caja corrido</h3><p class="muted" style="margin:2px 0 6px">La caja corre desde el último cuadre: no se reinicia cada día. Se cuadra una sola vez.</p><div class="muted">Calculando…</div>';
    const H = [];
    for (const n of L) H.push(fila(n, META.cajeras[n], await calcular(n, META.cajeras[n])));
    card.innerHTML = card.innerHTML.replace('<div class="muted">Calculando…</div>', '') + H.join('') + '<div style="text-align:right"><button class="btn sec peq" data-crf>↻ Actualizar</button></div>';
    card.querySelectorAll('[data-cq]').forEach(b => b.onclick = () => cuadrar(b.dataset.cq, +b.dataset.debe, card));
    card.querySelector('[data-crf]').onclick = () => pintar(card, true);
  }

  function poner(){
    try { if (typeof YO === 'undefined' || !YO || !YO.nombre) return; } catch (e) { return; }
    const cz = document.getElementById('t-cuadros'), hero = document.querySelector('#t-mi .mi-hero');
    const enCz = cz && cz.offsetParent !== null, sitio = enCz ? cz : hero; if (!sitio) return;
    let card = document.getElementById('crCard');
    if (card && enCz !== (card.parentNode === cz)) { card.remove(); card = null; }
    if (!card) { card = document.createElement('div'); card.id = 'crCard'; card.className = 'card'; card.style.margin = '0 0 14px'; if (enCz) cz.insertBefore(card, cz.firstChild); else hero.insertAdjacentElement('afterend', card); }
    pintar(card);
  }
  window.crCuadre = poner;
  setInterval(poner, 4000);
})();
