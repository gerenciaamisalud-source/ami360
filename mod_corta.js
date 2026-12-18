/* AMI SALUD 360 Nube · HISTORIA CORTA (v203, 18 dic 2026)
   Deja a la vista lo esencial y recoge lo demás en cajones que el profesional abre si los necesita. Es solo presentación: no borra ni cambia datos.
   Cada cajón dice qué tiene escrito y si le falta algo para firmar. Como cada profesional los deje, así los encuentra en el siguiente paciente. */
(function () {
  const nor = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), e = s => esc(String(s == null ? '' : s)), LLA = 'hcCajones';
  const lee = () => { try { return JSON.parse(localStorage.getItem(LLA) || '{}') || {}; } catch (x) { return {}; } }, pon = (k, v) => { try { const o = lee(); o[k] = v; localStorage.setItem(LLA, JSON.stringify(o)); } catch (x) {} };
  document.head.insertAdjacentHTML('beforeend', '<style>.ctNo{display:none!important}.ctB{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1.5px solid #cfe2db;background:#f5faf8;border-radius:12px;padding:10px 13px;margin:8px 0 4px;font:inherit;cursor:pointer;color:#14322b}.ctB:hover{border-color:#13a37f}.ctB b{font-size:14.5px;white-space:nowrap}.ctB span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:#56736b}.ctB i{font-style:normal;font-weight:800;color:#0f6f5c;font-size:13px;white-space:nowrap}.ctB.lle{background:#e9f7f1;border-color:#8fd0b9}.ctB.fal{background:#fff4e8;border-color:#e8a25a}.ctB.fal i{color:#c46200}.ctB.ab{border-bottom-left-radius:0;border-bottom-right-radius:0}@media(max-width:640px){.ctB{flex-wrap:wrap}.ctB span{flex-basis:100%;order:3}}</style>');
  const valores = L => { const R = []; L.forEach(x => { (x.matches('input,select,textarea') ? [x] : [...x.querySelectorAll('input,select,textarea')]).forEach(c => { if (c.type === 'checkbox' || c.type === 'radio') return; const v = c.tagName === 'SELECT' ? (c.value ? c.options[c.selectedIndex].text : '') : c.value; if (String(v).trim()) R.push(String(v).trim().replace(/\s+/g, ' ')); }); }); return R; };
  function armar(F) {
    if (F._ct || !document.getElementById('hcFirmar') || !F.contains(document.getElementById('hcFirmar'))) return; F._ct = 1;
    const hijo = x => { while (x && x.parentElement !== F) x = x.parentElement; return x; }, campo = k => F.querySelector('[data-k="' + k + '"]'), rotulo = k => { const t = hijo(campo(k)); let p = t && t.previousElementSibling; return p && p.tagName === 'LABEL' ? p : t; };
    const hasta = (a, b) => { const R = []; for (let x = a; x && x !== b; x = x.nextElementSibling) R.push(x); return R; }, lab = re => [...F.children].find(x => x.tagName === 'LABEL' && re.test(nor(x.textContent))), mg = /medicina general/i.test((document.querySelector('.cz-hero p b') || {}).textContent || ''), C = [];
    const cajon = (k, ico, t, L, antes) => { L = L.filter(x => x && !x._ctU); if (!L.length || !antes) return; L.forEach(x => x._ctU = 1); const b = document.createElement('button'); b.type = 'button'; b.className = 'ctB'; antes.before(b); const o = { k, b, L, t, ico, ab: !!lee()[k] }; b.onclick = () => { o.ab = !o.ab; pon(k, o.ab); ver(o); }; C.push(o); };
    const ver = o => { o.L.forEach(x => x.classList.toggle('ctNo', !o.ab)); pinta(o); };
    const falta = o => { const r = nor((document.getElementById('hcRev') || {}).textContent); if (!r) return false; return o.L.some(x => (x.matches('label,.hfT') ? [x] : [...x.querySelectorAll('label,.hfT')]).some(l => { const s = nor(l.textContent).replace(/[^a-z0-9 /]/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > 5 && r.includes(s); })); };
    const pinta = o => { const V = valores(o.L), f = falta(o); o.b.className = 'ctB' + (f ? ' fal' : V.length ? ' lle' : '') + (o.ab ? ' ab' : ''); o.b.setAttribute('aria-expanded', String(o.ab)); o.b.innerHTML = '<b>' + o.ico + ' ' + e(o.t) + '</b><span>' + (o.ab ? '' : e(V.join(' · ').slice(0, 220)) || 'Sin datos') + '</span><i>' + (f ? '● Falta · ' : V.length && !o.ab ? '✔ ' + V.length + ' · ' : '') + (o.ab ? 'Cerrar ▲' : 'Abrir ▼') + '</i>'; };
    /* Antecedentes: quedan a la vista patológicos, farmacológicos y alérgicos */
    const gr = campo('antecedentes.personales'), G = gr && hijo(gr), rs = campo('revision_sistemas') && rotulo('revision_sistemas'), sv = lab(/^signos vitales/), ef = campo('examen_fisico') && rotulo('examen_fisico'), pa = campo('paraclinicos') && rotulo('paraclinicos'), an = campo('analisis') && rotulo('analisis');
    if (G) { const oc = ['quirurgicos', 'familiares', 'toxicos', 'otros'].map(k => campo('antecedentes.' + k)).filter(Boolean).map(x => { while (x.parentElement !== G) x = x.parentElement; return x; }), sig = G.nextElementSibling, fin = rs || sv || ef; if (sig) cajon('ant', '🗂️', 'Más antecedentes y hábitos', oc.concat(hasta(sig, fin)), sig); }
    if (rs) cajon('rs', '🔎', 'Revisión por sistemas', hasta(rs, sv || ef), rs);
    if (/otorrino/i.test((document.querySelector('.cz-hero p b') || {}).textContent || '') && sv) { const t = document.getElementById('orEx') || ef; if (t) cajon('sv', '❤️', 'Signos vitales', hasta(sv, t), sv); }
    if (mg && ef) { const t = hijo(campo('examen_fisico')).nextElementSibling, L = hasta(t, pa || an).filter(x => x.classList.contains('hfG')); if (L.length) cajon('ef', '🩺', 'Cómo llega y examen por sistemas', L, L[0]); }
    if (pa && an) cajon('pa', '🧮', 'Exámenes que trae y escalas', hasta(pa, an), pa);
    const re = campo('recomendaciones') && rotulo('recomendaciones'), ot = lab(/^otros papeles/), ri = [...F.children].find(x => x.classList.contains('hfG') && /rips/i.test((x.querySelector('.hfT') || {}).textContent || ''));
    if (re) cajon('re', '🏠', 'Recomendaciones, incapacidad y control', hasta(re, ot || ri || document.getElementById('hcRev')), re);
    if (ot) cajon('ot', '📄', 'Remisión, certificado y constancia', hasta(ot, ri || document.getElementById('hcRev')), ot);
    if (ri) cajon('ri', '🧾', 'Datos para RIPS', [ri], ri);
    if (!C.length) return; C.forEach(ver);
    const todo = document.createElement('div'); todo.style.cssText = 'text-align:right;margin:-4px 0 2px'; todo.innerHTML = '<button type="button" class="hcChip" data-ct="1">↕ Abrir todo</button> <button type="button" class="hcChip" data-ct="0">Historia corta</button>'; F.prepend(todo); todo.onclick = x => { const b = x.target.closest('[data-ct]'); if (b) C.forEach(o => { o.ab = b.dataset.ct === '1'; pon(o.k, o.ab); ver(o); }); };
    let tb; const luego = () => { clearTimeout(tb); tb = setTimeout(() => { if (F.isConnected) C.forEach(pinta); }, 250); }; F.addEventListener('input', luego); F.addEventListener('change', luego); const rv = document.getElementById('hcRev'); if (rv) new MutationObserver(luego).observe(rv, { childList: true, subtree: true });
    F._ctA = x => { const o = C.find(q => q.L.some(l => l === x || l.contains(x))); if (o && !o.ab) { o.ab = true; ver(o); } };
    document.getElementById('hcFirmar').addEventListener('click', () => C.forEach(o => { if (!o.ab && falta(o)) { o.ab = true; ver(o); } }), true);
  }
  /* Abre el cajón donde está una casilla (lo usan las calculadoras y el asistente) */
  window.ctAbre = x => { const F = document.getElementById('hcForm'); if (F && F._ctA && x) F._ctA(x); };
  new MutationObserver(() => { const F = document.getElementById('hcForm'); if (F && !F._ct) armar(F); }).observe(document.documentElement, { childList: true, subtree: true });
})();
