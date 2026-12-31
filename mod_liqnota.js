/* mod_liqnota.js · v453 · 31 dic 2026
   En la Liquidación del día (y en cualquier tarjeta de cajera) muestra arriba lo que gerencia dejó en el CUADRE CORRIDO:
   hora del último cuadre, base que queda para el próximo día y, si la persona está de vacaciones, el aviso.
   Fuente: meta 'cuadre_corrido' (bases) y nom_novedades 'Vacaciones (días)' con su solicitud aprobada. */
(function(){
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  const $p = n => '$' + Math.round(+n || 0).toLocaleString('es-CO');
  const hora = iso => new Date(iso).toLocaleString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const VAC = { 'JULIETH ESTRADA': 'De vacaciones del lunes 4 al jueves 14 de enero de 2027 (solicitud TH #6 aprobada).', 'ADRIANA GRISALES': 'Vacaciones programadas del 28 de enero al 13 de febrero de 2027.' };
  let M = null, t0 = 0;
  async function meta(){ if (M && Date.now() - t0 < 30000) return M; const { data } = await sb.schema('ami360').from('meta').select('valor').eq('clave', 'cuadre_corrido').maybeSingle(); M = (data && data.valor && data.valor.cajeras) || {}; t0 = Date.now(); return M; }
  function nota(nombre){
    const k = Object.keys(M || {}).find(n => { const a = norm(n), b = norm(nombre); return a === b || a.startsWith(b) || b.startsWith(a) || a.split(' ').slice(-2).join(' ') === b.split(' ').slice(-2).join(' '); });
    const v = Object.keys(VAC).find(n => norm(nombre).includes(norm(n).split(' ')[0]) && norm(nombre).includes(norm(n).split(' ')[1]));
    if (!k && !v) return '';
    const c = k ? M[k] : null;
    return '<div class="aviso ok lqn" style="margin:6px 0">' + (c ? '✅ <b>Cuadrada por gerencia</b> el ' + hora(c.corte) + ' · <b>Base para el próximo día: ' + $p(c.base) + '</b>. Lo de antes de esa hora ya quedó cerrado; lo nuevo se suma desde ahí («💰 Cuadre de caja corrido» en Mi espacio).' : '') + (v ? '<br>🏖️ <b>' + VAC[v] + '</b>' : '') + '</div>';
  }
  async function poner(){
    const cards = document.querySelectorAll('.lq-card'); if (!cards.length) return;
    await meta();
    cards.forEach(card => { if (card.querySelector('.lqn')) return; const h = card.querySelector('.lq-cab h3'); if (!h) return; const html = nota(h.textContent); if (!html) return; card.querySelector('.lq-cab').insertAdjacentHTML('afterend', html); });
  }
  setInterval(() => { try { if (typeof YO !== 'undefined' && YO) poner(); } catch (e) {} }, 2000);
})();
