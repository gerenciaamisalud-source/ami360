/* AMI SALUD 360 Nube · ENCUESTA AL SALIR DE CONSULTA (v208, 18 dic 2026)
   Al firmarse la historia, el paciente queda en encuesta_envios (30 min después). Con el envío automático apagado, recepción la manda con un toque desde su WhatsApp;
   con el automático encendido sale sola por el 311 (función avisos-wa, acción 'encuesta'). La respuesta cae en Calidad y en Seguimiento. */
(function () {
  const e = x => esc(String(x == null ? '' : x)), U = 'https://gerenciaamisalud-source.github.io/ami360/encuesta.html?e=';
  const nom = s => String(s || '').trim().split(/\s+/)[0].toLowerCase().replace(/^./, c => c.toUpperCase());
  const texto = x => 'Hola ' + nom(x.paciente) + ', le saluda AMI SALUD IPS. Gracias por su visita de hoy. 💙 ¿Nos cuenta cómo le fue? Son 6 preguntas rápidas: ' + U + x.token + ' Su opinión nos ayuda a mejorar. Para su próxima cita escríbale a nuestra asistente al 311 362 0668.';
  async function leer() {
    const [c, l] = await Promise.all([sb.from('encuesta_conf').select('activo').eq('id', 1).maybeSingle(), sb.from('encuesta_envios').select('id,token,documento,paciente,celular,servicio,estado,creado').eq('fecha', hoyISO()).order('id')]);
    if (l.error) throw l.error; return { auto: !!(c.data && c.data.activo), L: (l.data || []).filter(x => x.estado !== 'NO_ENVIAR') };
  }
  window.encTile = async function () {
    const { auto, L } = await leer(); if (!L.length) return '';
    const p = L.filter(x => ['PENDIENTE', 'ERROR'].includes(x.estado)).length, r = L.filter(x => x.estado === 'RESPONDIDA').length, falta = auto ? L.filter(x => x.estado === 'ERROR').length : p;
    return '<div class="cz-k ' + (falta ? 'p5' : 'p1') + '" data-ico="⭐" data-czenc="1" style="cursor:pointer"><i>⭐</i><span>Encuesta a los que salieron de consulta</span><b>' + (falta ? falta + ' por enviar' : 'Al día ✅') + '</b><small>' + L.length + ' paciente' + (L.length === 1 ? '' : 's') + ' hoy · ' + r + ' ya respondi' + (r === 1 ? 'ó' : 'eron') + (auto ? ' · sale sola por WhatsApp' : '') + '</small></div>';
  };
  window.encVista = async function () {
    let D; try { D = await leer(); } catch (x) { return toast('No se pudo abrir: ' + x.message); }
    let d = document.getElementById('encDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'encDlg'; d.style.cssText = 'border:0;border-radius:18px;padding:18px;max-width:620px;width:94vw'; document.body.appendChild(d); }
    const EST = { ENVIADO: '✔ Enviada', RESPONDIDA: '⭐ Ya respondió', ENVIANDO: 'Enviando…', SIN_CELULAR: 'Sin celular' };
    d.innerHTML = '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h3 style="margin:0;color:var(--v)">⭐ Gracias por su visita</h3><button class="btn sec peq" data-x>Cerrar</button></div><p class="muted" style="margin:6px 0 10px">' + (D.auto ? 'La encuesta sale sola por WhatsApp media hora después de la consulta.' : 'Toque «Enviar»: se abre WhatsApp con el mensaje de agradecimiento y la encuesta ya escritos.') + '</p>' +
      (D.L.length ? D.L.map(x => '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;padding:9px 0;border-top:1px solid #e3ecea"><div><b>' + e(x.paciente) + '</b><br><span class="muted">' + e(x.servicio || '') + '</span></div>' + (EST[x.estado] ? '<span class="muted" style="white-space:nowrap">' + EST[x.estado] + '</span>' : '<a class="btn peq" style="white-space:nowrap" target="_blank" rel="noopener" data-enc="' + x.id + '" href="https://wa.me/57' + e(x.celular) + '?text=' + encodeURIComponent(texto(x)) + '">📲 Enviar</a>') + '</div>').join('') : '<p class="muted">Todavía no ha salido ningún paciente de consulta hoy.</p>');
    d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelectorAll('[data-enc]').forEach(a => a.addEventListener('click', async () => { const { error } = await sb.rpc('encuesta_marcar', { p_id: Number(a.dataset.enc) }); if (error) return toast('No quedó marcada: ' + error.message); const s = document.createElement('span'); s.className = 'muted'; s.textContent = '✔ Enviada'; a.replaceWith(s); }));
    if (!d.open) d.showModal();
  };
})();
