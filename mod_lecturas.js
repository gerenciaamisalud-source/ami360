/* AMI SALUD 360 Nube · LECTURA ESCRITA DE RESULTADOS (médico) · v67 · 12 dic 2026
   El paciente pide la lectura desde «Mis resultados»; aquí el médico (Dr. Juan Pablo u otro habilitado por gerencia) ve los valores
   digitados en Manager con lo que está fuera de rango, abre el PDF, escoge una plantilla, la ajusta y la envía. Queda por escrito y
   al paciente le llega aviso por WhatsApp. Base: lec_pendientes, lec_valores, lec_responder, lec_medicos_set. */
(function () {
  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s));
  const fec = s => s ? new Date(String(s).length > 10 ? s : s + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const ger = () => typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA';
  const PIE = '\n\nSi tiene síntomas o dudas, pida su cita con nuestra asistente al 311 362 0668.';
  const PLANTILLAS = [
    ['NORMAL', '✅ Todo normal', h => 'Sus resultados están dentro de los límites normales. Siga con sus hábitos saludables y sus controles de rutina.'],
    ['LEVE', '🟡 Leve, control', h => 'Sus resultados muestran ' + (h || '[hallazgo]') + ' levemente fuera del rango normal. No es urgente, pero le recomendamos una cita de control con medicina general para revisarlo.' + PIE],
    ['CONSULTA', '🟠 Debe consultar', h => 'Sus resultados muestran ' + (h || '[hallazgo]') + ' fuera del rango normal. Debe consultar al médico para valoración y manejo.' + PIE],
    ['PRIORITARIO', '🔴 Consultar pronto', h => 'Sus resultados muestran ' + (h || '[hallazgo]') + ' con valores que requieren valoración médica pronto. Por favor consulte en los próximos días; si presenta síntomas, acuda a urgencias.' + PIE]
  ];
  const num = v => { const m = String(v == null ? '' : v).replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null; };
  function marca(x) { const r = num(x.resultado), a = num(x.min), b = num(x.max); if (r == null) return ''; if (b != null && b > 0 && r > b) return 'ALTO'; if (a != null && a > 0 && r < a) return 'BAJO'; return ''; }
  function hallazgos(V) { return V.filter(x => marca(x)).map(x => String(x.examen).split(/[,(]/)[0].trim().toLowerCase() + (marca(x) === 'ALTO' ? ' elevado' : ' bajo')).filter((v, i, a) => a.indexOf(v) === i).join(', '); }

  function tarjeta() { const sec = document.getElementById('t-mi'); if (!sec) return null; let c = document.getElementById('lecCard'); if (!c) { c = document.createElement('div'); c.id = 'lecCard'; c.className = 'card'; sec.insertBefore(c, sec.children[1] || null); } return c; }

  async function pintar() {
    const { data: r, error } = await sb.rpc('lec_pendientes');
    if (error || !r) { const c = document.getElementById('lecCard'); if (c) c.remove(); return; }
    const c = tarjeta(); if (!c) return; const P = r.pendientes || [], L = r.listas || [];
    c.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">🩺 Lectura de resultados</h3>' + (ger() ? '<button class="btn sec peq" id="lecMed">👨‍⚕️ Médicos que leen</button>' : '') + '</div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 10px">Pacientes que pidieron, desde «Mis resultados», que el médico les lea sus exámenes. La lectura queda por escrito y al paciente le llega aviso por WhatsApp. Es orientativa: si hay algo para manejar, se le indica que consulte.</p>' +
      (P.length ? P.map(x => '<div class="card" style="margin:8px 0;padding:10px;border-left:4px solid #e67e22"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>' + E(x.paciente) + '</b> <small class="muted">' + E(x.documento) + '</small><br><small>' + E(x.examen) + ' · tomado ' + fec(x.fecha) + ' · pedido ' + fec(x.creado) + '</small>' + (x.pregunta ? '<br><small>❓ <i>' + E(x.pregunta) + '</i></small>' : '') + '</div><button class="btn peq" data-lec="' + x.id + '">✍️ Leer</button></div><div id="lecF' + x.id + '"></div></div>').join('')
        : '<p class="muted">✅ No hay lecturas pendientes.</p>') +
      (L.length ? '<details style="margin-top:10px"><summary><b>Lecturas enviadas (últimos 30 días): ' + L.length + '</b></summary><div style="overflow:auto"><table><tr><th>Paciente</th><th>Examen</th><th>Lectura</th><th>Médico</th><th>Aviso</th></tr>' +
        L.map(x => '<tr><td>' + E(x.paciente) + '<br><small class="muted">' + fec(x.respondida) + '</small></td><td style="font-size:12px">' + E(x.examen) + '</td><td style="font-size:12px;max-width:340px;white-space:pre-wrap">' + E(x.dictamen) + '</td><td style="font-size:12px">' + E(x.medico || '') + '</td><td>' + (x.avisado ? '✅' : '⏳') + '</td></tr>').join('') + '</table></div></details>' : '');
    c.querySelectorAll('[data-lec]').forEach(b => b.onclick = () => abrir(P.find(y => y.id === +b.dataset.lec)));
    const bm = document.getElementById('lecMed'); if (bm) bm.onclick = () => medicos(r.medicos || []);
  }

  async function abrir(x) {
    const f = document.getElementById('lecF' + x.id); if (!f) return;
    if (f.innerHTML) { f.innerHTML = ''; return; }
    f.innerHTML = '<p class="muted">Cargando valores…</p>';
    const { data: V } = await sb.rpc('lec_valores', { p_id: x.id }); const vals = Array.isArray(V) ? V : [];
    const h = hallazgos(vals);
    f.innerHTML = (vals.length ? '<div style="overflow:auto;margin-top:8px"><table><tr><th>Examen</th><th>Resultado</th><th>Referencia</th><th></th></tr>' +
        vals.map(v => { const m = marca(v); return '<tr' + (m ? ' style="background:#fff4e5"' : '') + '><td style="font-size:12px">' + E(v.examen) + '</td><td><b>' + E(v.resultado) + '</b> ' + E(v.unidad) + '</td><td style="font-size:12px">' + E(v.ref || ((v.min || v.max) ? v.min + ' – ' + v.max : '')) + '</td><td>' + (m ? '<b style="color:#c0392b">' + (m === 'ALTO' ? '▲ Alto' : '▼ Bajo') + '</b>' : '') + '</td></tr>'; }).join('') + '</table></div>'
        : '<p class="muted" style="font-size:12.5px">No encontré los valores en la copia de Manager: revise el PDF.</p>') +
      '<div style="margin:8px 0"><button class="btn sec peq" id="lecPdf' + x.id + '">📄 Ver PDF</button></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">' + PLANTILLAS.map(p => '<button class="btn sec peq" data-pl="' + p[0] + '">' + p[1] + '</button>').join('') + '</div>' +
      '<label class="muted" style="font-size:12px">Hallazgos (se llenan solos con lo fuera de rango; puede corregirlos)</label><input id="lecH' + x.id + '" value="' + E(h) + '">' +
      '<label class="muted" style="font-size:12px;display:block;margin-top:6px">Lectura para el paciente (lenguaje sencillo)</label><textarea id="lecT' + x.id + '" rows="5" style="width:100%"></textarea>' +
      '<button class="btn" id="lecOk' + x.id + '" style="margin-top:6px">📨 Enviar lectura al paciente</button>';
    let pl = h ? 'CONSULTA' : 'NORMAL';
    const poner = k => { pl = k; const p = PLANTILLAS.find(q => q[0] === k); document.getElementById('lecT' + x.id).value = p[2](document.getElementById('lecH' + x.id).value.trim()); };
    poner(pl);
    f.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => poner(b.dataset.pl));
    document.getElementById('lecPdf' + x.id).onclick = async () => { const { data: u, error } = await sb.storage.from('resultados').createSignedUrl(x.ruta, 300); if (error) return toast(error.message); window.open(u.signedUrl, '_blank', 'noopener'); };
    document.getElementById('lecOk' + x.id).onclick = async e => {
      const t = document.getElementById('lecT' + x.id).value.trim();
      if (/\[hallazgo\]/.test(t)) return toast('Complete el hallazgo antes de enviar.');
      if (!confirm('¿Enviar esta lectura a ' + x.paciente + '? Le llegará el aviso por WhatsApp.')) return;
      e.target.disabled = true;
      const { error } = await sb.rpc('lec_responder', { p_id: x.id, p_plantilla: pl, p_dictamen: t });
      if (error) { e.target.disabled = false; return toast(error.message, 6000); }
      toast('✅ Lectura enviada'); pintar();
    };
  }

  async function medicos(ids) {
    const { data: P, error } = await sb.from('personal').select('id,nombre,rol,activo').eq('activo', true).order('nombre');
    if (error) return toast(error.message);
    const sel = (ids || []).map(Number);
    const w = document.createElement('div'); w.className = 'card'; w.style.cssText = 'position:fixed;inset:10% 8% auto 8%;z-index:9999;max-height:75vh;overflow:auto;box-shadow:0 10px 40px #0005';
    w.innerHTML = '<h3 style="margin-top:0;color:var(--v)">👨‍⚕️ ¿Quién puede leer resultados?</h3><p class="muted" style="font-size:12.5px">Gerencia y quien tenga cargo de médico ya pueden. Marque aquí a los demás (por ejemplo el Dr. Juan Pablo cuando se registre).</p>' +
      (P || []).map(p => '<label style="display:block;margin:4px 0"><input type="checkbox" value="' + p.id + '"' + (sel.indexOf(p.id) >= 0 ? ' checked' : '') + '> ' + E(p.nombre) + ' <small class="muted">' + E(p.rol) + '</small></label>').join('') +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" id="lecMedOk">Guardar</button><button class="btn sec" id="lecMedNo">Cerrar</button></div>';
    document.body.appendChild(w);
    w.querySelector('#lecMedNo').onclick = () => w.remove();
    w.querySelector('#lecMedOk').onclick = async () => { const v = [...w.querySelectorAll('input:checked')].map(i => +i.value); const { error: e2 } = await sb.rpc('lec_medicos_set', { p_ids: v }); if (e2) return toast(e2.message); toast('Guardado'); w.remove(); pintar(); };
  }

  const espera = setInterval(() => {
    if (typeof window.cargarMi === 'function' && !window.cargarMi.__lec) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { pintar(); } catch (e) {} return r; }; window.cargarMi.__lec = 1; clearInterval(espera); }
  }, 300);
})();
