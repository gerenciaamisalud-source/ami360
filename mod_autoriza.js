/* AMI SALUD 360 Nube · AUTORIZACIÓN DE DESCUENTO (v198, 18 dic 2026)
   - Cuando alguien del personal toma algo a crédito le llega una tarea: escoge cuotas y mes, y firma con el mouse o el dedo.
   - Solo firma el dueño del crédito desde su usuario; gerencia la ve firmada y la imprime. Firmar NO descuenta: eso lo autoriza gerencia en Nómina.
   Base: aut_ver, aut_firmar, nom_autoriza.
   v451 (31 dic 2026): si el concepto empieza por «RECIBO DE CAJA» se muestra como recibo (1 sola cuota, sin escoger), no como crédito. */
(function () {
  const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $$ = v => '$' + Math.round(+v || 0).toLocaleString('es-CO');
  const fec = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
  const ME = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mes = p => ME[+String(p).slice(5) - 1] + ' de ' + String(p).slice(0, 4);
  const sig = p => { let y = +p.slice(0, 4), m = +p.slice(5) + 1; if (m > 12) { m = 1; y++; } return y + '-' + String(m).padStart(2, '0'); };
  const texto = a => String(a.texto).replace(/desde (\d{4}-\d{2})/, (x, p) => 'desde ' + mes(p));
  function hoja(a) {
    return '<div style="border:1px solid #cfe3dd;border-radius:12px;padding:14px;background:#fff"><p style="margin:0 0 8px"><b>' + E(a.nombre) + '</b>' + (a.documento ? ' · C.C. ' + E(a.documento) : '') + '</p><p style="margin:0 0 10px;text-align:justify">' + E(texto(a)) + '</p><img src="' + E(a.firma) + '" alt="Firma" style="max-width:260px;height:90px;object-fit:contain;display:block"><div style="border-top:1px solid #333;width:260px;padding-top:3px;font-size:13px">' + E(a.nombre) + '<br>Firmado el ' + new Date(a.creado).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Bogota' }) + '</div></div>';
  }
  function imprimir(a) {
    const w = window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir.');
    w.document.write('<!doctype html><meta charset="utf-8"><title>Autorización de descuento</title><style>body{font:15px/1.5 Arial,sans-serif;margin:40px;color:#17324d}</style><div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #13a37f;padding-bottom:8px;margin-bottom:16px">' + (window.amiLogo ? window.amiLogo(56) : '<b>AMI SALUD I.P.S. S.A.S.</b>') + '<div style="text-align:right">USO INSTITUCIONAL<br><b>Autorización de descuento N.º ' + E(a.id) + '</b></div></div>' + hoja(a) + '<p style="font-size:12px;color:#666">AMI SALUD I.P.S. S.A.S. · NIT 901.164.275-0 · Carrera 4 # 6-23, Anserma, Caldas</p>');
    w.document.close(); setTimeout(() => w.print(), 500);
  }
  window.autAbrir = async function (deuda, listo) {
    const { data: d, error } = await sb.rpc('aut_ver', { p_deuda: deuda }); if (error) return toast(error.message);
    const v = document.getElementById('auDlg'); if (v) v.remove();
    const D = document.createElement('div'); D.id = 'auDlg'; D.style.cssText = 'position:fixed;inset:0;background:#0008;z-index:1000;display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto';
    document.body.appendChild(D); const q = s => D.querySelector(s), fuera = () => { D.remove(); if (listo) listo(); };
    const RC = /^RECIBO DE CAJA/i.test(String(d.concepto || '')) || (Array.isArray(d.items) && d.items.some(i => /^RECIBO DE CAJA/i.test(String(i.nombre || ''))));
    const marco = h => { D.innerHTML = '<div class="card" style="max-width:600px;width:100%;margin:16px 0"><h3 style="margin:0 0 8px;color:var(--v)">' + (RC ? '🧾 Recibo de caja · plata entregada a cuenta de su pago' : '✍️ Autorización de descuento') + '</h3>' + h + '</div>'; };
    if (d.firmada) { marco('<div class="aviso ok" style="margin-bottom:10px">✓ Firmada: ' + d.firmada.cuotas + ' cuota' + (d.firmada.cuotas > 1 ? 's' : '') + ' de ' + $$(d.firmada.valor_cuota) + ', desde ' + mes(d.firmada.desde) + '.</div>' + hoja(d.firmada) + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn sec" data-i>🖨️ Imprimir</button><button class="btn" data-x>Cerrar</button></div>'); q('[data-i]').onclick = () => imprimir(d.firmada); q('[data-x]').onclick = fuera; return; }
    const its = Array.isArray(d.items) && d.items.length ? d.items.map(i => '<li>' + E(+i.cant || 1) + ' × ' + E(i.nombre) + ' <b>' + $$(i.subtotal != null ? i.subtotal : i.cant * i.valor) + '</b></li>').join('') : '<li>' + E(d.concepto) + '</li>';
    const s = +d.saldo, tope = d.tope == null ? null : +d.tope, op = []; for (let n = 1; n <= 24 && op.length < 12; n++) { const c = Math.ceil(s / n); if (tope == null || c <= tope) op.push([n, c]); }
    const cab = '<p style="margin:0"><b>' + E(d.nombre) + '</b> · ' + fec(d.fecha) + '</p><ul style="margin:6px 0 8px;padding-left:20px;font-size:14px">' + its + '</ul><p style="font-size:18px;margin:0 0 10px">' + (RC ? 'Valor recibido: ' : 'Total a crédito: ') + '<b>' + $$(s) + '</b></p>';
    if (d.estado !== 'PENDIENTE' || s <= 0) { marco(cab + '<p class="muted">Este crédito ya no está pendiente.</p><div style="text-align:right"><button class="btn" data-x>Cerrar</button></div>'); q('[data-x]').onclick = fuera; return; }
    if (!op.length) { marco(cab + '<div class="aviso nar">Ya no le queda cupo mensual para este descuento. Hable con gerencia para acordar cómo pagarlo.</div><div style="text-align:right;margin-top:10px"><button class="btn" data-x>Cerrar</button></div>'); q('[data-x]').onclick = fuera; return; }
    const nom = d.vinculacion === 'SERVICIOS' ? 'honorarios' : 'nómina';
    if (RC) { op.length = 0; op.push([1, s]); }
    marco(cab + '<div class="grid g2"' + (RC ? ' style="display:none"' : '') + '><div><label>¿En cuántas cuotas lo quiere pagar?</label><select data-n>' + (RC ? '' : '<option value="">— Escoja —</option>') + op.map(o => '<option value="' + o[0] + '"' + (RC ? ' selected' : '') + '>' + o[0] + ' cuota' + (o[0] > 1 ? 's' : '') + ' de ' + $$(o[1]) + '</option>').join('') + '</select></div><div><label>¿Desde qué ' + nom + '?</label><select data-m><option value="' + d.mes + '">' + mes(d.mes) + '</option><option value="' + sig(d.mes) + '">' + mes(sig(d.mes)) + '</option></select></div></div>' +
      '<div data-t style="background:#f3f8f6;border-radius:10px;padding:10px 12px;margin:10px 0;font-size:14px;text-align:justify"></div><label>Firme aquí con el mouse o con el dedo</label><canvas width="560" height="190" style="width:100%;height:190px;border:2px dashed #0f6f5c;border-radius:14px;background:#fff;touch-action:none;cursor:crosshair"></canvas>' +
      '<div data-e></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sec" data-b>Borrar firma</button><button class="btn sec" data-x style="margin-left:auto">Después</button><button class="btn" data-ok>' + (RC ? 'Firmo el recibo' : 'Autorizo y firmo') + '</button></div>');
    const t = () => { const n = +q('[data-n]').value, o = op.find(z => z[0] === n); if (RC) { q('[data-t]').innerHTML = 'Recibí de AMI SALUD I.P.S. S.A.S. la suma de <b>' + $$(s) + '</b> en efectivo, como pago o abono a mi ' + (nom === 'nómina' ? 'nómina' : 'cuenta de honorarios') + ' de <b>' + mes(d.mes) + '</b>. Este valor ya se me entregó y se descuenta de lo que me corresponde ese mes. No es un préstamo ni genera cuotas.'; return; } q('[data-t]').innerHTML = n ? 'Autorizo de manera libre y voluntaria a AMI SALUD I.P.S. S.A.S. a descontar de mis ' + (nom === 'nómina' ? 'pagos de nómina' : 'honorarios') + ' este crédito de <b>' + $$(s) + '</b> en <b>' + n + ' cuota' + (n > 1 ? 's mensuales de hasta ' : ' de ') + $$(o[1]) + '</b>, desde <b>' + mes(q('[data-m]').value) + '</b>, sin intereses. ' + (nom === 'nómina' ? 'El descuento se hace de lo que reciba por encima del salario mínimo, incluida la bonificación, y no puede afectar el salario mínimo legal ni la parte inembargable. Si termina mi contrato, autorizo descontar el saldo de mi liquidación final, dentro de los límites de ley.' : 'Si termina mi contrato, autorizo descontar el saldo de mis honorarios pendientes.') + ' Si en un mes no se puede descontar la cuota, la pagaré directamente o acordaremos por escrito otro plazo.' : 'Escoja las cuotas para ver lo que va a firmar.'; };
    q('[data-n]').onchange = q('[data-m]').onchange = t; t();
    const c = q('canvas'), x = c.getContext('2d'); let pinta = false, largo = 0, ult = null; x.lineWidth = 2.6; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#0b2f8a';
    const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (z) {} pinta = true; ult = pos(e); x.beginPath(); x.moveTo(ult[0], ult[1]); };
    c.onpointermove = e => { if (!pinta) return; e.preventDefault(); const p = pos(e); largo += Math.hypot(p[0] - ult[0], p[1] - ult[1]); ult = p; x.lineTo(p[0], p[1]); x.stroke(); };
    c.onpointerup = c.onpointercancel = () => { pinta = false; };
    q('[data-b]').onclick = () => { x.clearRect(0, 0, c.width, c.height); largo = 0; }; q('[data-x]').onclick = fuera;
    const dice = h => { q('[data-e]').innerHTML = '<div class="aviso mal" style="margin-top:8px">' + E(h) + '</div>'; };
    if (!d.mia) { q('[data-ok]').disabled = true; dice('Vista de gerencia: solo puede firmar ' + d.nombre + ' desde su propio usuario.'); return; }
    q('[data-ok]').onclick = async () => { q('[data-e]').innerHTML = '';
      if (!q('[data-n]').value) return dice('Escoja en cuántas cuotas lo quiere pagar.'); if (largo < 60) return dice('Falta la firma en el recuadro.');
      const b = q('[data-ok]'); b.disabled = true; b.textContent = 'Guardando…';
      const r = await sb.rpc('aut_firmar', { p_deuda: deuda, p_cuotas: +q('[data-n]').value, p_desde: q('[data-m]').value, p_firma: c.toDataURL('image/png') });
      if (r.error) { b.disabled = false; b.textContent = 'Autorizo y firmo'; return dice(r.error.message); }
      toast(RC ? '✓ Recibo de caja firmado' : '✓ Autorización firmada'); window.autAbrir(deuda, listo);
    };
  };
})();
