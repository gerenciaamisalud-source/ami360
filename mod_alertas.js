/* AMI SALUD 360 Nube · RESULTADOS ALTERADOS POR CONFIRMAR (innovación 1) · v71 · 12 dic 2026
   La plataforma detecta sola, en los valores digitados en Manager, lo que sale fuera de rango (más del umbral, 10 % por defecto).
   Primero lo ve la bacterióloga: repite la prueba y decide. Si CONFIRMA, al paciente le llega un WhatsApp para que pida cita
   médica pronto (sin decirle el resultado). Si era error o no requiere, lo DESCARTA. Base: lab_alertas_lista, lab_alerta_decidir. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const fec = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';

  async function pintar() {
    const sec = document.getElementById('t-lab'); if (!sec) return;
    let c = document.getElementById('alCard'); if (!c) { c = document.createElement('div'); c.id = 'alCard'; c.className = 'card'; const rs = document.getElementById('rsCard'); if (rs && rs.nextSibling) sec.insertBefore(c, rs.nextSibling); else sec.prepend(c); }
    const { data: r, error } = await sb.rpc('lab_alertas_lista');
    if (error) { c.remove(); return; }
    const P = r.pendientes || [], R = r.recientes || [];
    c.style.borderLeft = P.length ? '5px solid #e67e22' : '';
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">⚠️ Resultados alterados por confirmar' + (P.length ? ' (' + P.length + ')' : '') + '</h3><button class="btn sec peq" id="alLim">⚙️ Límites por examen</button></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 10px">La plataforma marca los valores que se salen del rango de referencia. Repita la prueba si hace falta y decida: <b>✅ Confirmado</b> → al paciente le llega un WhatsApp para que pida cita médica pronto (no se le dice el resultado). <b>❌ Descartar</b> → era error de muestra o no requiere control.</p>' +
      (P.length ? P.map((p, i) => '<div class="card" style="margin:8px 0;padding:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>' + E(p.paciente || 'Paciente') + '</b> <small class="muted">' + E(p.documento || '') + ' · examen del ' + fec(p.fecha) + '</small><br><small>' + (p.celular ? '📱 ' + E(p.celular) : '<span style="color:#c0392b">⚠️ Sin celular: no le llegará el aviso</span>') + '</small></div>' +
          '<span style="white-space:nowrap"><button class="btn peq" data-alok="' + i + '">✅ Confirmado: avisar</button> <button class="btn sec peq" data-alno="' + i + '">❌ Descartar</button></span></div>' +
          '<div style="overflow:auto;margin-top:6px"><table><tr><th>Examen</th><th>Resultado</th><th>Referencia</th><th></th></tr>' +
          p.items.map(x => '<tr><td style="font-size:12px">' + E(x.examen) + '</td><td><b>' + E(x.resultado) + '</b> ' + E(x.unidad) + '</td><td style="font-size:12px">' + E(x.vmin) + ' ' + E(x.vmax) + '</td><td><b style="color:#c0392b">' + (x.direccion === 'ALTO' ? '▲' : '▼') + ' ' + E(x.desvio) + ' %</b></td></tr>').join('') + '</table></div></div>').join('')
        : '<p class="muted">✅ No hay resultados alterados por confirmar.</p>') +
      (R.length ? '<details style="margin-top:8px"><summary><b>Revisados (15 días): ' + R.length + '</b></summary><div style="overflow:auto"><table><tr><th>Paciente</th><th>Examen</th><th>Decisión</th><th>Aviso</th></tr>' +
        R.map(x => '<tr><td>' + E(x.paciente) + '</td><td style="font-size:12px">' + E(x.examen) + ' (' + E(x.resultado) + ')</td><td style="font-size:12px">' + (x.estado === 'CONFIRMADO' ? '✅ Confirmado' : '❌ Descartado') + ' · ' + E(x.revisado_por || '') + (x.nota ? '<br><i>' + E(x.nota) + '</i>' : '') + '</td><td>' + (x.estado === 'CONFIRMADO' ? (x.avisado ? '✅' : '⏳') : '') + '</td></tr>').join('') + '</table></div></details>' : '');
    document.getElementById('alLim').onclick = limites;
    const ids = i => P[+i].items.map(x => x.id);
    c.querySelectorAll('[data-alok]').forEach(b => b.onclick = async () => {
      const p = P[+b.dataset.alok];
      if (!confirm('¿Confirma que repitió o verificó la prueba de ' + p.paciente + ' y el resultado sigue alterado?\n\nLe llegará un WhatsApp para que pida cita médica pronto.')) return;
      const nota = prompt('Nota (opcional): ¿qué hizo para confirmarlo?', 'Prueba repetida, se confirma');
      const { error: e } = await sb.rpc('lab_alerta_decidir', { p_ids: ids(b.dataset.alok), p_estado: 'CONFIRMADO', p_nota: nota || null });
      if (e) return toast(e.message, 6000); toast('✅ Confirmado. Se le avisa al paciente por WhatsApp.'); pintar();
    });
    c.querySelectorAll('[data-alno]').forEach(b => b.onclick = async () => {
      const nota = prompt('¿Por qué se descarta? (ej.: muestra hemolizada, valor repetido normal, no requiere control)', '');
      if (nota === null) return;
      const { error: e } = await sb.rpc('lab_alerta_decidir', { p_ids: ids(b.dataset.alno), p_estado: 'DESCARTADO', p_nota: nota || null });
      if (e) return toast(e.message, 6000); toast('Descartado'); pintar();
    });
  }

  async function limites() {
    const { data: r, error } = await sb.rpc('lab_umbrales_lista'); if (error) return toast(error.message);
    const w = document.createElement('div'); w.className = 'card'; w.style.cssText = 'position:fixed;inset:6% 5% auto 5%;z-index:9999;max-height:85vh;overflow:auto;box-shadow:0 10px 40px #0005';
    w.innerHTML = '<h3 style="margin-top:0;color:var(--v)">⚙️ ¿Cuánto debe salirse del rango para avisar?</h3><p class="muted" style="font-size:12.5px">Límite general: <input id="alGen" type="number" min="0" max="500" value="' + r.general + '" style="width:80px"> % <button class="btn sec peq" id="alGenOk">Guardar general</button><br>Para cada examen puede poner su propio límite (vacío = usa el general) o quitar el aviso. Ej.: glicosilada 5 %, hemograma 15 %.</p>' +
      '<div style="overflow:auto"><table><tr><th>Examen</th><th>Avisos 30 días</th><th>Límite %</th><th>¿Avisar?</th><th></th></tr>' +
      (r.examenes || []).map((x, i) => '<tr><td style="font-size:12.5px">' + E(x.examen) + '<br><small class="muted">' + E(x.codp) + '</small></td><td>' + x.alertas_30d + '</td><td><input type="number" min="0" max="500" data-u="' + i + '" value="' + (x.umbral == null ? '' : x.umbral) + '" placeholder="' + r.general + '" style="width:70px"></td><td><input type="checkbox" data-a="' + i + '"' + (x.alertar ? ' checked' : '') + '></td><td><button class="btn sec peq" data-g="' + i + '">Guardar</button></td></tr>').join('') + '</table></div><button class="btn" id="alLimNo" style="margin-top:10px">Cerrar</button>';
    document.body.appendChild(w);
    w.querySelector('#alLimNo').onclick = () => { w.remove(); pintar(); };
    w.querySelector('#alGenOk').onclick = async () => { const v = +w.querySelector('#alGen').value; const { error: e } = await sb.rpc('lab_umbral_fijar', { p_codp: '*', p_umbral: v, p_alertar: true }); if (e) return toast(e.message); toast('Límite general: ' + v + ' %'); };
    w.querySelectorAll('[data-g]').forEach(b => b.onclick = async () => { const i = +b.dataset.g, x = r.examenes[i]; const v = w.querySelector('[data-u="' + i + '"]').value; const al = w.querySelector('[data-a="' + i + '"]').checked;
      const { error: e } = await sb.rpc('lab_umbral_fijar', { p_codp: x.codp, p_umbral: v === '' ? null : +v, p_alertar: al }); if (e) return toast(e.message); toast('✓ ' + x.examen.slice(0, 30) + ': ' + (al ? (v === '' ? 'límite general' : v + ' %') : 'sin aviso')); });
  }

  const espera = setInterval(() => {
    if (typeof window.irA === 'function' && !window.irA.__al) { const o = window.irA; window.irA = function (t) { const r = o.apply(this, arguments); if (t === 'lab') setTimeout(pintar, 700); return r; }; window.irA.__al = 1; clearInterval(espera); }
  }, 400);
})();
