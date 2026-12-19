/* AMI SALUD 360 Nube · ¿A QUÉ VIENE? (v251 · 19 dic 2026) · pedido por Edwin
   En la lista del especialista y en la agenda sale a qué viene cada paciente: consulta, control, extracción de cerumen (uno o dos oídos),
   nasolaringoscopia, laboral… Sale de lo cobrado; si todavía no se cobra, de lo agendado. Si no coincide, avisa en naranja.
   El oído lo anota atención al usuario en la agenda (citas.notas, «OÍDO: …»). */
(function () {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const lista = v => { if (typeof v === 'string') { try { v = JSON.parse(v); } catch (x) { v = [v]; } } return (Array.isArray(v) ? v : []).map(x => String(x && x.nombre || x || '').split(' — ')[0].trim()).filter(Boolean); };
  const TIPO = [[/NASO|RINOFIBRO|LARINGOSCOP/, '👃', 'Nasolaringoscopia'], [/LAVADO DE OIDO|IRRIGACION DE OIDO|CERUMEN|TAPON|EXTRACCION/, '👂', 'Extracción de cerumen'], [/LABORAL|OCUPACIONAL/, '🦺', 'Examen laboral'], [/^CONTROL/, '🔁', 'Control'], [/^CONSULTA/, '🩺', 'Consulta']];
  const corto = n => { const x = TIPO.find(k => k[0].test(T(n))); return x ? [x[1], x[2]] : ['🧾', n.charAt(0) + n.slice(1).toLowerCase()]; };
  const unir = L => { const M = new Map(); L.forEach(n => { const [i, t] = corto(n); M.set(t, { i, t, n: (M.get(t) ? M.get(t).n : 0) + 1 }); }); return [...M.values()]; };
  const OI = { DERECHO: '1 oído: derecho', IZQUIERDO: '1 oído: izquierdo', AMBOS: 'los 2 oídos' };
  const oido = c => { const m = T(c.notas).match(/OIDO: (DERECHO|IZQUIERDO|AMBOS)/); return m ? m[1] : /BILATERAL|AMBOS OIDOS|2 OIDOS|DOS OIDOS/.test(T(c.notas)) ? 'AMBOS' : null; };
  const chip = (t, f, c) => '<span style="display:inline-block;background:' + f + ';color:' + c + ';border-radius:20px;padding:3px 11px;font-weight:700;font-size:13.5px;margin:3px 4px 0 0">' + t + '</span>';
  /* c = cita, a = atención cobrada (si ya la hay), editar = true en la agenda */
  window.queViene = function (c, a, editar) {
    const ag = unir(lista(c.servicios).concat(/NASO/.test(T(c.notas)) ? ['NASOLARINGOSCOPIA'] : [])), co = a ? unir(lista(a.servicios)) : [], V = co.length ? co : ag;
    if (!V.length) return /laboral/i.test(c.especialidad || '') ? chip('🦺 Examen laboral', '#fff4e0', '#8a5200') : editar ? '' : '';
    const esp = !co.length && V.length > 1 && V.some(x => x.t === 'Nasolaringoscopia') ? V.filter(x => x.t !== 'Consulta') : V, o = oido(c);
    let h = esp.map(x => chip(x.i + ' ' + E(x.t) + (x.t === 'Extracción de cerumen' ? (o ? ' · ' + OI[o] : x.n > 1 ? ' · los 2 oídos' : '') : ''), x.t === 'Consulta' || x.t === 'Control' ? '#e8f1fb' : '#f1e8fb', x.t === 'Consulta' || x.t === 'Control' ? '#1c5d93' : '#5b2f96')).join('');
    if ([...co, ...ag].some(x => x.t === 'Extracción de cerumen') && (editar || !o)) h += editar ? '<button type="button" onclick="oidoPedir(\'' + E(c.codigo) + '\',this)" style="border:1.5px solid #5b2f96;background:#fff;color:#5b2f96;border-radius:20px;padding:4px 11px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;margin:3px 4px 0 0">' + (o ? '✏️ Cambiar oído' : '👂 ¿Uno o los dos oídos?') + '</button>' : '<span class="muted" style="font-size:12.5px">falta anotar si es uno o los dos oídos</span>';
    const q = ag.filter(x => !co.some(y => y.t === x.t) && !(x.t === 'Consulta' && co.length)); if (co.length && q.length) h += '<div style="font-size:12.5px;color:#b34700;font-weight:700;margin-top:3px">⚠️ Estaba agendado para ' + E(q.map(x => x.t.toLowerCase()).join(' y ')) + '. Confirme.</div>';
    return h ? '<div>' + h + '</div>' : '';
  };
  window.oidoPedir = function (cod, b) {
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#05221ccc;z-index:9500;display:grid;place-items:center;padding:14px';
    d.innerHTML = '<div class="card" role="dialog" aria-modal="true" style="max-width:420px;width:100%;margin:0"><h3 style="margin:0 0 10px;color:var(--v)">👂 ¿Qué oído se va a limpiar?</h3>' + [['DERECHO', 'Solo el derecho'], ['IZQUIERDO', 'Solo el izquierdo'], ['AMBOS', 'Los dos oídos']].map(x => '<button class="btn" data-v="' + x[0] + '" style="width:100%;margin:5px 0;font-size:17px">' + x[1] + '</button>').join('') + '<button class="btn sec" data-x style="width:100%;margin:5px 0 0">Cerrar</button></div>';
    document.body.appendChild(d); d.querySelector('[data-x]').onclick = () => d.remove();
    d.querySelectorAll('[data-v]').forEach(x => x.onclick = async () => { d.querySelectorAll('button').forEach(y => y.disabled = true); const r = await sb.from('citas').select('notas').eq('codigo', cod).maybeSingle(), n = String(r.data && r.data.notas || '').replace(/\s*·?\s*OÍDO: (DERECHO|IZQUIERDO|AMBOS)/g, '').trim(); const { error } = r.error ? r : await sb.from('citas').update({ notas: (n ? n + ' · ' : '') + 'OÍDO: ' + x.dataset.v }).eq('codigo', cod); d.remove(); if (error) return toast('No se guardó: ' + error.message, 6000); b.textContent = '✅ ' + OI[x.dataset.v]; toast('Guardado. El doctor ya lo ve.'); });
  };
})();
