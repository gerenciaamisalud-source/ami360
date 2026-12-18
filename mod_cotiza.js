/* AMI SALUD 360 Nube · COTIZACIÓN DE EXÁMENES (v217 · 18 dic 2026)
   De la orden del médico o de los exámenes escogidos en «Agregar laboratorios» sale una hoja con precios, total, horario del laboratorio,
   preparación y el aviso de reclamar el frasco de orina. Queda guardada: el día que el paciente vuelve se factura sin digitar nada.
   Al facturar, la cotización se cierra sola. Base: cotizaciones; rpc cot_guardar, cot_anular; meta lab_horario. */
(function () {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fec = s => String(s || '').slice(0, 10).split('-').reverse().join('/'), USU = { PARTICULAR: 'Particular', PARTICULAR_10: 'Particular con 10 % de descuento', TTP: 'Usuario TTP', CONVENIO: 'Convenio' };
  const HOR = 'Lunes a viernes de 6:30 a. m. a 5:00 p. m. · Sábados de 6:30 a. m. a 12:00 m. · Domingos y festivos no hay servicio';
  let hor = null; const horario = async () => hor || (hor = await sb.from('meta').select('valor').eq('clave', 'lab_horario').maybeSingle().then(r => r.data && r.data.valor && r.data.valor.texto || HOR, () => HOR));

  /* Hoja para el paciente */
  async function imprimir(c, w) {
    w = w || window.open('', '_blank'); if (!w) return toast('Permita las ventanas emergentes para imprimir.');
    const I = c.items || [], labs = I.filter(i => i.sec === 'LABORATORIO').map(i => i.nombre); let P = null; const h = await horario(); if (labs.length && window.prepPara) try { P = await window.prepPara(labs); } catch (e) {}
    const cant = I.some(i => Number(i.cantidad || 1) > 1), col = P && P.ayuno ? { SI: ['#fdecea', '#a3271b'], PREF: ['#fff4e0', '#8a4b00'] }[P.ayuno.k] || ['#e3f5ee', '#0b5c4b'] : null;
    w.document.open(); w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Cotización ' + E(c.nro) + '</title><style>@page{size:letter;margin:11mm 13mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#1b2b28;margin:0 auto;max-width:190mm;font-size:13px;line-height:1.38;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cab{display:grid;grid-template-columns:auto 1fr auto;gap:16px;align-items:center;border-bottom:2px solid #13a37f;padding-bottom:8px}.e{font-size:11px}.e b{font-size:14px;color:#0f6f5c}.n{text-align:right;font-size:11.5px}.n b{display:block;font-size:19px;color:#0f6f5c}.p{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;margin:9px 0}table{width:100%;border-collapse:collapse}th{background:#eaf5f1;color:#0f6f5c;text-align:left;font-size:11.5px}th,td{padding:5px 7px;border-bottom:1px solid #d5e3de;vertical-align:top}.r{text-align:right;white-space:nowrap}.tt td{font-size:19px;font-weight:800;color:#0f6f5c;border-top:2px solid #13a37f;border-bottom:0}h3{margin:12px 0 4px;font-size:14.5px;color:#0f6f5c}.caja{border:1.5px solid #13a37f;border-radius:10px;padding:7px 11px;margin-top:9px;break-inside:avoid}.ay{border-radius:10px;padding:7px 11px;font-size:16px;font-weight:800}.ay small{display:block;font-size:12px;font-weight:400}.fr{border:2.5px dashed #c46200;background:#fff4e0;border-radius:10px;padding:8px 11px;margin-top:9px;font-size:15px;font-weight:800;color:#8a4b00;break-inside:avoid}.fr small{display:block;font-size:12.5px;font-weight:400;color:#1b2b28}.pr{break-inside:avoid}.pr b{display:block;margin-top:6px}ul{margin:2px 0 0;padding-left:19px}.pie{margin-top:11px;padding-top:6px;border-top:1px solid #d5e3de;font-size:11px;color:#4d635d;text-align:center}</style></head><body><div class="cab"><div>' + window.amiLogo(62) + '</div><div class="e"><b>AMI SALUD I.P.S. S.A.S.</b><br>NIT 901.164.275-0 · REPS 1704202639-01<br>Carrera 4 # 6-23, Anserma, Caldas<br>WhatsApp 311 362 0668 · Llamadas 606 347 0173</div><div class="n">Cotización<b>' + E(c.nro) + '</b>' + fec(new Date(new Date(c.creado) - 5 * 3600e3).toISOString()) + '</div></div>' +
      '<div class="p"><div><b>Paciente:</b> ' + E(c.paciente) + '</div><div><b>Documento:</b> ' + E(c.documento) + '</div><div><b>Tarifa:</b> ' + E(USU[c.tipo_usuario] || c.tipo_usuario) + '</div><div>' + (c.medico ? '<b>Lo ordenó:</b> ' + E(c.medico) : '') + '</div></div>' +
      '<table><tr><th>Examen o servicio</th>' + (cant ? '<th class="r">Cant.</th>' : '') + '<th class="r">Valor</th></tr>' + I.map(i => '<tr><td>' + E(i.nombre) + '</td>' + (cant ? '<td class="r">' + Number(i.cantidad || 1) + '</td>' : '') + '<td class="r">' + pesos((i.cantidad || 1) * i.precio) + '</td></tr>').join('') + '<tr class="tt"><td' + (cant ? ' colspan="2"' : '') + '>TOTAL</td><td class="r">' + pesos(c.total) + '</td></tr></table>' +
      (labs.length ? '<div class="caja"><b>🕗 Horario del laboratorio</b><br>' + E(h) + '</div>' : '') +
      (P && P.orina ? '<div class="fr">🧪 RECLAME EL FRASCO DE ORINA EN RECEPCIÓN ANTES DE IRSE<small>' + (P.orina === '24' ? 'Pida el recipiente grande, para recoger la orina de 24 horas.' : 'Tráigalo el día del examen con la muestra.') + '</small></div>' : '') +
      (P ? '<h3>Cómo debe venir</h3>' + (P.ayuno ? '<div class="ay" style="background:' + col[0] + ';color:' + col[1] + '">' + E(P.ayuno.t) + (P.ayuno.k === 'PREF' ? ' (no es obligatorio)' : '') + (P.ayuno.s && P.ayuno.k === 'SI' ? '<small>' + E(P.ayuno.s) + '</small>' : '') + '</div>' : '') +
        P.bloques.map(b => '<div class="pr"><b>' + E(b.n) + (b.h ? ' · ' + E(b.h) : '') + '</b>' + (b.p.length ? '<ul>' + b.p.map(x => '<li>' + E(x) + '</li>').join('') + '</ul>' : '') + '</div>').join('') + (P.sin.length ? '<div class="pr"><b>Pregunte en recepción cómo debe venir para: </b>' + E(P.sin.join(', ')) + '</div>' : '') : '') +
      '<div class="caja"><b>El día del examen traiga:</b> esta hoja, la orden médica y su documento de identidad.</div>' +
      '<div class="pie">Esta cotización no es una factura. Valores vigentes hasta el ' + fec(c.vence) + '. La atendió ' + E(c.por) + '.</div></body></html>');
    w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 700);
  }
  window.cotImprimir = imprimir;

  /* Guarda e imprime. La ventana se abre antes de esperar a la base para que el navegador no la bloquee */
  window.cotGuardar = async function (q) {
    const w = window.open('', '_blank'); if (w) w.document.write('<p style="font-family:Arial;padding:30px">Preparando la cotización…</p>');
    const { data, error } = await sb.rpc('cot_guardar', { p: Object.assign({ clave: crypto.randomUUID(), por: window.CZ_VISTA ? window.CZ_VISTA_NOMBRE : null }, q) }).then(x => x, e => ({ error: e }));
    if (error) { w && w.close(); return { error }; }
    toast('💲 Cotización ' + data.nro + ' por ' + pesos(data.total) + '. Cuando vuelva, aparece en «Cotizaciones por facturar».', 7000); await imprimir(data, w); return { data };
  };
  const abiertas = async doc => { let q = sb.from('cotizaciones').select('*').eq('estado', 'ABIERTA').gte('creado', new Date(Date.now() - 45 * 864e5).toISOString()).order('id', { ascending: false }).limit(100); if (doc) q = q.eq('documento', doc); const { data, error } = await q; if (error) throw error; return data || []; };
  window.cotAbiertas = abiertas;

  /* Cuadro «Cotizaciones por facturar» */
  window.cotCuadro = async function (donde, refrescar) {
    if (!donde) return; let L; try { L = await abiertas(); } catch (e) { return; } if (!donde.isConnected) return; if (!L.length) { donde.innerHTML = ''; return; }
    const hoy = hoyISO(), ab = donde.querySelector('details'), op = ab ? ab.open : true;
    donde.innerHTML = '<div class="card" style="border-left:6px solid #7a4fc4"><details' + (op ? ' open' : '') + '><summary style="cursor:pointer;font-weight:800;font-size:17px;color:#5b34a0">💲 Cotizaciones por facturar (' + L.length + ')</summary><input data-cb placeholder="Buscar por nombre o cédula" style="margin-top:8px' + (L.length < 6 ? ';display:none' : '') + '">' +
      L.map((c, i) => '<div data-cf="' + E((c.paciente + ' ' + c.documento).toLowerCase()) + '" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 0;border-top:1px solid var(--b);margin-top:8px"><div style="flex:1;min-width:220px"><b>' + E(c.paciente) + '</b> · ' + pesos(c.total) + '<br><span class="muted" style="font-size:13px">C.C. ' + E(c.documento) + ' · ' + E(c.nro) + ' del ' + fec(new Date(new Date(c.creado) - 5 * 3600e3).toISOString()) + ' · ' + c.items.length + (c.items.length === 1 ? ' servicio' : ' servicios') + (c.vence < hoy ? ' · <b style="color:#b45f00">venció, se cobra el precio de hoy</b>' : '') + '</span></div><button class="btn peq" style="background:#e0620c" data-cfa="' + i + '">🧾 Facturar</button><button class="btn sec peq" data-cim="' + i + '">🖨 Reimprimir</button><button class="btn sec peq" data-can="' + i + '" aria-label="Quitar la cotización de ' + E(c.paciente) + '">✕</button></div>').join('') + '</details></div>';
    const q = donde.querySelector('[data-cb]'); q.oninput = () => donde.querySelectorAll('[data-cf]').forEach(x => x.hidden = !x.dataset.cf.includes(q.value.trim().toLowerCase()));
    donde.querySelectorAll('[data-cim]').forEach(b => b.onclick = () => imprimir(L[+b.dataset.cim]));
    donde.querySelectorAll('[data-cfa]').forEach(b => b.onclick = () => { const c = L[+b.dataset.cfa]; if (c.envio_id) window.feAbrir(c.envio_id, refrescar, c); else if (window.czLabDe) window.czLabDe(c); });
    donde.querySelectorAll('[data-can]').forEach(b => b.onclick = async () => { const c = L[+b.dataset.can]; if (!confirm('¿Quitar la cotización de ' + c.paciente + '? Úselo si ya no se va a hacer los exámenes.')) return; const { error } = await sb.rpc('cot_anular', { p_id: c.id }); if (error) return toast(error.message); window.cotCuadro(donde, refrescar); });
  };
  /* También arriba de «Papeles para imprimir» */
  const v0 = window.envVista; if (v0) window.envVista = async function () { await v0.apply(this, arguments); const b = document.getElementById('evB'); if (!b) return; const d = document.createElement('div'); b.before(d); const f = () => { window.cotCuadro(d, f); window.envRefrescar && window.envRefrescar(); }; window.cotCuadro(d, f); };
})();
