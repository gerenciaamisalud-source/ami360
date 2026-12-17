/* AMI SALUD 360 Nube · FECHAS DE ESPECIALISTAS (v156 · 17 dic 2026)
   Cuadro para atención al usuario: qué día viene cada especialista; el que no tiene fecha dice «Sin fecha». Solo gerencia las cambia.
   Es la misma fecha que usan la agenda, la página y la asistente (especialidades.fechas). Base: rpc esp_fecha_mover. */
(function () {
  const e = x => esc(String(x == null ? '' : x)), F = { L: [], J: [], N: {} };
  const ICO = n => /GENERAL/i.test(n) ? '🩺' : /PSICOL/i.test(n) ? '🧠' : /UROL/i.test(n) ? '🩺' : /ECOGR|RADIO/i.test(n) ? '🩻' : /OTORR/i.test(n) ? '👂' : /DERMA/i.test(n) ? '🧴' : /GINEC/i.test(n) ? '🌸' : /INTERNA/i.test(n) ? '🫀' : /LABORAL/i.test(n) ? '👷' : /LABORAT/i.test(n) ? '🧪' : /ORTOP/i.test(n) ? '🦴' : /PSIQUI/i.test(n) ? '💭' : '👩‍⚕️';
  const D = f => new Date(f + 'T12:00:00'), largo = f => D(f).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''), anio = f => f.slice(0, 4) !== hoyISO().slice(0, 4) ? ' de ' + f.slice(0, 4) : '';
  const dias = f => Math.round((D(f) - D(hoyISO())) / 864e5), falta = f => { const n = dias(f); return n === 0 ? '¡HOY!' : n === 1 ? 'Mañana' : 'Faltan ' + n + ' días'; };
  const h12 = t => { const [h, m] = String(t).split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' a. m.' : ' p. m.'); };
  const ger = () => YO && YO.rol === 'GERENCIA' && !window.CZ_VISTA;
  async function leer() {
    const hoy = hoyISO(), [a, j, c] = await Promise.all([sb.from('especialidades').select('*').eq('activa', true).order('nombre'), sb.from('esp_jornadas').select('especialidad,fecha,desde,hasta').gte('fecha', hoy), sb.from('citas').select('especialidad,fecha,estado').gte('fecha', hoy).limit(3000)]); if (a.error) throw a.error;
    F.J = j.data || []; F.N = {}; (c.data || []).filter(x => !/CANCEL|REASIGN/i.test(x.estado || '')).forEach(x => { const k = x.especialidad + '|' + x.fecha; F.N[k] = (F.N[k] || 0) + 1; });
    F.L = (a.data || []).map(x => ({ id: x.id, n: x.nombre, p: x.profesional || '', fijo: (x.dias || []).length > 0, f: (x.fechas || []).map(String).filter(f => f >= hoy).sort() }));
    /* una sola tarjeta por especialidad, aunque tenga varios profesionales */
    const U = {}; F.L.forEach(x => { const y = U[x.n]; if (!y) return U[x.n] = x; y.p = [...new Set([y.p, x.p].filter(Boolean))].join(' · '); y.f = [...new Set(y.f.concat(x.f))].sort(); y.fijo = y.fijo || x.fijo; }); F.L = Object.values(U);
    const g = x => x.f.length ? 0 : x.fijo ? 1 : 2; F.L.sort((x, y) => g(x) - g(y) || (x.f[0] || '').localeCompare(y.f[0] || '') || x.n.localeCompare(y.n));
  }
  const texto = () => 'AMI SALUD de Anserma, Caldas\nFechas de especialistas:\n\n' + F.L.filter(x => x.f.length).map(x => ICO(x.n) + ' ' + x.n + ': ' + x.f.map(f => largo(f) + anio(f)).join(' y ')).join('\n') + '\n\nMedicina general, psicología y laboratorio: de lunes a sábado.\n\nSepare su cita por WhatsApp con nuestra asistente: 311 362 0668\nTambién: 350 344 2907 y 322 906 5743\nCarrera 4 # 6-23, Anserma';
  window.espFechas = async function () {
    const s = $('t-cuadros'); if (s.classList.contains('oculto')) irA('cuadros'); window.scrollTo(0, 0); document.body.classList.add('fuera-cuadros');
    if (!$('efCss')) document.head.insertAdjacentHTML('beforeend', '<style id="efCss">.efG{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}.efC{background:#fff;border:1px solid #dbe8e4;border-left:7px solid var(--c);border-radius:16px;padding:14px 16px}.efC h3{margin:0;font-size:18px;color:#1d3a33;text-transform:none}.efF{font-size:21px;font-weight:800;color:var(--c);margin:6px 0 2px;line-height:1.2}.efF::first-letter{text-transform:uppercase}.efT{display:inline-block;background:var(--c);color:#fff;border-radius:99px;padding:2px 11px;font-size:12.5px;font-weight:800}.efB{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}</style>');
    s.innerHTML = '<div class="cz-hero"><div style="font-size:40px">📅</div><div><h2>Fechas especialistas</h2><p>Qué día viene cada uno. ' + (ger() ? 'Lo que cambie aquí queda en la agenda.' : 'Si preguntan por uno sin fecha, anote los datos en la agenda y se le llama.') + '</p></div><button class="cz-salir" id="efV">⬅ Mis cuadros</button></div><div id="efL"><div class="card"><p class="muted">Cargando…</p></div></div>';
    $('efV').onclick = () => irA('cuadros'); pinta();
  };
  async function pinta() {
    try { await leer(); } catch (x) { if ($('efL')) $('efL').innerHTML = '<div class="aviso mal">No pude traer las fechas: ' + e(x.message) + '</div>'; return; } if (!$('efL')) return;
    const uno = (x, i) => { const c = x.f.length ? (dias(x.f[0]) < 2 ? '#e0620c' : '#0f6f5c') : x.fijo ? '#1c5d93' : '#8a9691';
      return '<div class="efC" style="--c:' + c + '"><h3>' + ICO(x.n) + ' ' + e(x.n) + '</h3>' + (x.p ? '<div class="muted" style="font-size:13px">' + e(x.p) + '</div>' : '') +
        (x.f.length ? x.f.map((f, k) => { const J = F.J.find(j => j.especialidad === x.n && String(j.fecha) === f), n = F.N[x.n + '|' + f] || 0; return '<div class="efF"' + (k ? ' style="font-size:17px"' : '') + '>' + e(largo(f)) + anio(f) + '</div><span class="efT">' + falta(f) + '</span> <span class="muted" style="font-size:13px">' + (J ? 'de ' + h12(J.desde) + ' a ' + h12(J.hasta) + ' · ' : '') + n + (n === 1 ? ' cita' : ' citas') + '</span>' + (ger() ? ' <button class="btn sec peq" data-q="' + i + '|' + f + '" title="Quitar esta fecha">✖</button>' : ''); }).join('') : '<div class="efF">' + (x.fijo ? 'De lunes a sábado' : 'Sin fecha') + '</div><span class="muted" style="font-size:13px">' + (x.fijo ? 'Atención permanente' : 'Anote al interesado y se le avisa cuando haya') + '</span>') +
        '<div class="efB">' + (window.agUServicio ? '<button class="btn peq" data-a="' + i + '">' + (x.f.length || x.fijo ? '🗓️ Agendar' : '📝 Anotar interesado') + '</button>' : '') + (ger() && !x.fijo ? '<button class="btn sec peq" data-p="' + i + '">＋ Poner fecha</button>' : '') + '</div><div data-z="' + i + '"></div></div>'; };
    $('efL').innerHTML = '<div class="efB" style="margin:0 0 12px"><button class="btn sec" id="efW">📋 Copiar para WhatsApp</button></div><div class="efG">' + F.L.map(uno).join('') + '</div>';
    const q = (s, f) => $('efL').querySelectorAll(s).forEach(b => b.onclick = () => f(b));
    $('efW').onclick = async () => { try { await navigator.clipboard.writeText(texto()); toast('📋 Copiado. Péguelo en el WhatsApp.'); } catch (x) { prompt('Copie el texto:', texto()); } };
    q('[data-a]', b => window.agUServicio(F.L[b.dataset.a].n));
    q('[data-q]', async b => { const [i, f] = b.dataset.q.split('|'); if (!confirm('¿Quitar ' + largo(f) + ' de ' + F.L[i].n + '?')) return; const { error } = await sb.rpc('esp_fecha_mover', { p_esp: F.L[i].n, p_fecha: f, p_quitar: true }); if (error) return toast(error.message, 7000); toast('Fecha quitada'); pinta(); });
    q('[data-p]', b => { const i = b.dataset.p, z = $('efL').querySelector('[data-z="' + i + '"]'); if (z.innerHTML) { z.innerHTML = ''; return; }
      z.innerHTML = '<div style="background:#f4faf8;border-radius:12px;padding:10px;margin-top:10px"><label>Fecha en que viene</label><input type="date" data-f min="' + hoyISO() + '"><div class="grid g2" style="margin-top:6px"><div><label>Desde (opcional)</label><input type="time" data-d></div><div><label>Hasta</label><input type="time" data-h></div></div><button class="btn peq" data-g style="margin-top:8px">Guardar fecha</button><div data-m></div></div>'; const w = s => z.querySelector(s);
      w('[data-g]').onclick = async () => { const f = w('[data-f]').value; if (!f) return w('[data-m]').innerHTML = '<div class="aviso mal">Escoja la fecha.</div>'; w('[data-g]').disabled = true; const { error } = await sb.rpc('esp_fecha_mover', { p_esp: F.L[i].n, p_fecha: f, p_desde: w('[data-d]').value || null, p_hasta: w('[data-h]').value || null }); if (error) { w('[data-g]').disabled = false; return w('[data-m]').innerHTML = '<div class="aviso mal">' + e(error.message) + '</div>'; } toast('✅ ' + F.L[i].n + ': ' + largo(f)); pinta(); }; });
  }
})();
