/* mod_hc_vence.js · v297 · 23 dic 2026
   En la historia clínica (todas las especialidades), debajo del asistente: los medicamentos de la farmacia
   (bodega 009) que se vencen en los próximos 2 meses, con ➕ para pasarlos a la fórmula.
   Rojo: vence en 30 días o menos. Ámbar: entre 31 y 60 días. Se refresca cada 10 minutos. */
(function () {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = '#hcVence{padding:10px;margin-top:10px;border-left:5px solid #e3a21a}#hcVence h4{margin:0 0 2px;font-size:15px;color:#7a4b00}' +
    '#hcVence .hv-l{max-height:340px;overflow:auto;margin-top:6px}#hcVence .hv-r{display:flex;gap:8px;align-items:center;padding:6px 2px;border-top:1px solid #f2ece0}' +
    '#hcVence .hv-r b{font-size:13px;display:block}#hcVence .hv-r small{color:#6b7f7a;font-size:11.5px}#hcVence .hv-d{font-size:11px;font-weight:800;border-radius:9px;padding:2px 7px;white-space:nowrap}' +
    '#hcVence .hv-d.r{background:#fdecea;color:#b3261e}#hcVence .hv-d.a{background:#fff3dd;color:#9a5b00}#hcVence .hv-add{border:0;background:#0f6f5c;color:#fff;border-radius:10px;width:34px;height:34px;font-size:18px;cursor:pointer;flex:none}' +
    '#hcVence .hv-add:disabled{background:#c9d6d2;cursor:default}#hcVence input{width:100%;margin-top:6px;padding:6px 9px;border:1px solid #dfe8e5;border-radius:9px;font-size:13px}';
  document.head.appendChild(css);
  let L = null, cuando = 0, q = '';
  const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const dias = f => Math.round((new Date(f + 'T00:00:00Z') - new Date(hoy() + 'T00:00:00Z')) / 864e5);
  async function traer() {
    if (L && Date.now() - cuando < 10 * 60e3) return L;
    try { const r = await sb.rpc('hc_por_vencer', { p_dias: 60 }); if (r.error) throw r.error; L = r.data || []; cuando = Date.now(); } catch (e) { L = L || []; }
    return L;
  }
  function filas() {
    const t = q.trim().toUpperCase(), V = (L || []).filter(x => !t || (x.nombre || '').toUpperCase().includes(t));
    if (!V.length) return '<p class="muted" style="margin:6px 0 0;font-size:13px">' + (t ? 'Nada con ese nombre.' : 'No hay medicamentos por vencer en los próximos 2 meses.') + '</p>';
    const firmada = window.hcCtx && window.hcCtx().h && window.hcCtx().h.estado === 'FIRMADA';
    return V.map((x, i) => { const d = dias(x.vence), cl = d <= 30 ? 'r' : 'a';
      return '<div class="hv-r"><div style="flex:1;min-width:0"><b>' + E(x.nombre) + '</b><small>' + Math.round(+x.cantidad || 0) + ' disponibles · lote ' + E(x.lotes) + '</small></div>' +
        '<span class="hv-d ' + cl + '">' + (d <= 0 ? 'vence hoy' : d === 1 ? '1 día' : d + ' días') + '</span>' +
        '<button class="hv-add" data-hv="' + i + '" title="Agregar a la fórmula"' + (firmada ? ' disabled' : '') + '>➕</button></div>'; }).join('');
  }
  function enlazar(box) {
    box.querySelectorAll('[data-hv]').forEach(b => b.onclick = () => {
      const t = q.trim().toUpperCase(), V = (L || []).filter(x => !t || (x.nombre || '').toUpperCase().includes(t)), x = V[+b.dataset.hv]; if (!x || !window.hcAgregar) return;
      window.hcAgregar('formula', { medicamento: x.nombre });
    });
  }
  async function pintar(box) {
    await traer(); const n30 = (L || []).filter(x => dias(x.vence) <= 30).length;
    box.innerHTML = '<h4>💊 Por vencer en la farmacia (2 meses)</h4><small class="muted">Si sirve para el paciente, formúlelo primero. ' + (L || []).length + ' productos · <b style="color:#b3261e">' + n30 + ' en 30 días o menos</b>. Toque ➕ para pasarlo a la fórmula.</small>' +
      ((L || []).length > 8 ? '<input id="hvQ" placeholder="Buscar en la lista…" value="' + E(q) + '">' : '') + '<div class="hv-l">' + filas() + '</div>';
    const i = box.querySelector('#hvQ'); if (i) i.oninput = () => { q = i.value; box.querySelector('.hv-l').innerHTML = filas(); enlazar(box); };
    enlazar(box);
  }
  /* Se pega debajo del cuadro del asistente cada vez que la historia se vuelve a pintar */
  setInterval(() => {
    const tab = document.querySelector('.hcTab[data-tab="ia"]'); if (!tab) return;
    const card = tab.closest('.card'); if (!card || !card.parentElement || card.parentElement.querySelector('#hcVence')) return;
    const box = document.createElement('div'); box.className = 'card'; box.id = 'hcVence'; box.innerHTML = '<p class="muted" style="margin:0">Buscando medicamentos por vencer…</p>';
    card.after(box); pintar(box);
  }, 800);
})();
