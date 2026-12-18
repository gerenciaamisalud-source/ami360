/* AMI SALUD 360 Nube · CORRECTOR AL ESCRIBIR (v201, 18 dic 2026)
   Lo que el médico ESCRIBE a mano en la historia se corrige al salir de la casilla: ortografía, tildes y término médico.
   No toca fórmula, diagnósticos CIE-10, signos vitales ni cifras. Si la corrección cambia un número, un lado (derecho/izquierdo) o quita una negación, se descarta.
   Siempre se puede deshacer. Al firmar se cancela lo que esté en camino: nadie firma algo que no vio. IA: hc-ia, modo «orto». */
(function () {
  let turno = 0; const sin = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cifras = s => (String(s).match(/\d+(?:[.,]\d+)*/g) || []).join('|'), lados = s => (sin(s).match(/\b(derech|izquierd|bilateral)/g) || []).sort().join('|'), niega = s => (sin(s).match(/\b(no|ni|sin|niega|nunca|tampoco|ausencia|ausente|ausentes|negativo|negativa)\b/g) || []).length;
  window.ortoSegura = (a, b) => { a = window.dicNum ? window.dicNum(a) : a; if (!b || cifras(a) !== cifras(b) || lados(a) !== lados(b)) return false; if ((niega(a) > 0) !== (niega(b) > 0)) return false; return b.length <= a.length * 1.8 + 40 && b.length >= a.length * .35; };
  const sirve = t => t && t.closest && (t.closest('#hcForm') || (t.closest('.smV') && /^(obs|indicaciones|dx)$/.test(t.dataset.c || t.dataset.o || ''))) && !t.closest('#hcFo,#hcFoP,#hcOr,#hcDx,.hcSV,#hcFq') && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|)$/.test(t.getAttribute('type') || ''))) && !t.readOnly && !t.disabled && !/numeric|decimal|tel/.test(t.inputMode || '') && !/^(signos_vitales|incap\.|rips\.|formula)/.test(t.dataset.k || '') && t.dataset.c !== 'tipo' && t.dataset.c !== 'cie10';
  const rotulo = t => { const l = t.closest('div,td') && (t.closest('div').querySelector('label') || t.previousElementSibling); return String((t.dataset.k || t.dataset.c || '') + ' · ' + ((l && l.textContent) || t.placeholder || '')).replace(/🎙️/g, '').trim().slice(0, 120); };
  const pon = (t, v) => { t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); };
  function aviso(t, antes, queda) {
    const v = t._ortoA; if (v) v.remove(); const pie = t.closest('.omW') || t, d = t._ortoA = document.createElement('div'); d.className = 'orA'; d.style.cssText = 'font-size:12px;color:#0f6f5c;margin:2px 0 4px;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
    d.innerHTML = '<span>✨ Corregido</span><button type="button" class="btn sec peq" style="font-size:11.5px;padding:2px 8px">↩ Dejar como lo escribí</button>'; d.title = 'Usted escribió: ' + antes;
    d.querySelector('button').onclick = () => { t._ortoOk = antes; pon(t, antes); d.remove(); }; pie.insertAdjacentElement('afterend', d);
  }
  /* v210 · lo que la IA no reconoce se le pregunta al médico; nunca lo adivina */
  function dudas(t, D) {
    const pie = t.closest('.omW') || t; (t._ortoD || []).forEach(x => x.remove()); t._ortoD = [];
    (Array.isArray(D) ? D : []).slice(0, 3).forEach(x => { const q = String(x.texto || '').trim(), v = t.value; if (!q || !v.includes(q) || (t._ortoV || []).includes(q)) return;
      const d = document.createElement('div'); d.className = 'orD'; d.dataset.q = q; d.setAttribute('role', 'alert'); d.style.cssText = 'font-size:13px;color:#7a3c00;background:#fff4e0;border-left:5px solid #e0620c;border-radius:8px;padding:6px 10px;margin:4px 0;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
      d.innerHTML = '<span>❓ <b>¿Qué quiso decir con «' + esc(q) + '»?</b> ' + esc(x.porque || '') + '</span><button type="button" class="btn sec peq" data-a="e">✏️ Corregirlo</button><button type="button" class="btn sec peq" data-a="q">Quitarlo</button><button type="button" class="btn sec peq" data-a="b">Está bien así</button>';
      const fin = () => { d.remove(); if (window.hcRevisarYa) window.hcRevisarYa(); };
      d.querySelector('[data-a=e]').onclick = () => { const i = t.value.indexOf(q); t.focus(); if (i >= 0) t.setSelectionRange(i, i + q.length); };
      d.querySelector('[data-a=q]').onclick = () => { const n = t.value.replace(q, '').replace(/ +([,.;:])/g, '$1').replace(/([,;]) *(?=[,;.])/g, '').replace(/ {2,}/g, ' ').trim(); t._ortoOk = n; pon(t, n); fin(); };
      d.querySelector('[data-a=b]').onclick = () => { (t._ortoV = t._ortoV || []).push(q); fin(); };
      pie.insertAdjacentElement('afterend', d); t._ortoD.push(d); });
    if (t._ortoD.length && window.hcRevisarYa) window.hcRevisarYa();
  }
  window.ortoDudas = () => [...document.querySelectorAll('#hcForm .orD')].map(d => d.dataset.q);
  /* v210 · un 0 donde no puede haber 0 significa que no se tomó (el dolor sí puede ser 0) */
  const SIN0 = /^(esp\.(ef_gluco|ef_glas|per_abd)|signos_vitales\.(ta|fc|fr|temp|sat|peso|talla))$/;
  document.addEventListener('focusout', e => { const t = e.target; if (!t.dataset || !SIN0.test(t.dataset.k || '') || t.readOnly || t.type === 'number' || !/^\s*0+([.,/]0+)*\s*$/.test(t.value)) return; pon(t, 'No se tomó'); });
  document.addEventListener('input', e => { const t = e.target; if (t._ortoD && t._ortoD.length) t._ortoD = t._ortoD.filter(d => t.value.includes(d.dataset.q) ? true : (d.remove(), false)); }, true);
  document.addEventListener('focusin', e => { if (sirve(e.target)) { e.target.spellcheck = true; e.target.lang = 'es'; } });
  document.addEventListener('input', e => { if (!e.isTrusted || !sirve(e.target)) return; e.target._ortoT = 1; if (e.target._ortoA) { e.target._ortoA.remove(); e.target._ortoA = null; } }, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#hcFirmar,[data-env]')) turno++; }, true);
  document.addEventListener('focusout', e => { if (e.target._ortoT && sirve(e.target)) corrige(e.target); });
  async function corrige(t, voz) {
    t._ortoT = 0; const antes = t.value, lim = antes.trim(); if (lim.length < 4 || lim.length > 6000 || !/[a-záéíóúñ]{3}/i.test(lim) || t._ortoOk === antes) return;
    const mio = turno;
    try {
      const esp = (document.querySelector('.cz-hero p b') || {}).textContent || '', { data, error } = await sb.functions.invoke('hc-ia', { body: { modo: 'orto', campo: rotulo(t), texto: lim, especialidad: esp } });
      if (error || !data || !data.ok || mio !== turno || !t.isConnected || t.value !== antes || (!voz && document.activeElement === t)) return;
      const b = String(data.texto || '').trim(); t._ortoOk = b; if (b && b !== lim && window.ortoSegura(lim, b)) { pon(t, b); aviso(t, antes, b); } dudas(t, data.dudas);
    } catch (x) {}
  }

  /* ───── Micrófono en cada casilla de la historia (las grandes ya tenían el suyo) ───── */
  document.head.insertAdjacentHTML('beforeend', '<style>.omW{display:block;position:relative;min-width:0}.hcMt .omW{flex:1}.omW>input,.omW>textarea{padding-right:34px!important}.omM{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:27px;height:27px;border:0;border-radius:50%;background:#e2f5ee;cursor:pointer;font-size:13px;line-height:1;padding:0;z-index:2}.omW>textarea~.omM{top:6px;transform:none}.omM:hover{background:#c5ebdd}.omM.on{background:#c0392b;animation:hcP 1.2s infinite}</style>');
  let R = null; const numero = t => t.type === 'number' || /numeric|decimal/.test(t.inputMode || '') || /^signos_vitales\./.test(t.dataset.k || '') || t.dataset.du != null;
  const cabe = t => !t.readOnly && !t.disabled && !t._om && (t.tagName === 'TEXTAREA' || /^(text|number|)$/.test(t.getAttribute('type') || '')) && t.dataset.c !== 'cie10' && t.dataset.k !== 'rips.autorizacion' && t.dataset.k !== 'signos_vitales.imc' && t.dataset.o !== 'documento' && t.dataset.du == null && t.dataset.dic == null;
  window.ortoNumero = function (k, v) {
    let s = sin(v).replace(/(\d)\s*(?:punto|coma)\s*(\d)/g, '$1.$2').replace(/(\d),(\d)/g, '$1.$2'); const n = s.match(/\d+(?:\.\d+)?/g) || []; if (k === 'minutos' && !n.length) return /media hora/.test(s) ? '30' : /hora y media/.test(s) ? '90' : /una hora/.test(s) ? '60' : /cuarto de hora/.test(s) ? '15' : ''; if (!n.length) return '';
    if (k === 'minutos') { const h = s.match(/(\d+(?:\.\d+)?)\s*horas?/), m = s.match(/(\d+(?:\.\d+)?)\s*min/); if (h) return String(Math.round(+h[1] * 60 + (/hora[s]? y media/.test(s) ? 30 : m ? +m[1] : 0))); }
    if (k === 'signos_vitales.ta') { if (n.length >= 2) return n[0] + '/' + n[1]; const m = n[0].match(/^(\d{2,3})(\d{2})$/); return m && n[0].length >= 4 && +m[1] > +m[2] ? m[1] + '/' + m[2] : ''; }
    if (k === 'signos_vitales.talla') { if (n.length >= 2 && +n[0] <= 2) return String(+n[0] * 100 + (n[1].length === 1 ? +n[1] * 10 : +n[1])); if (+n[0] > 0 && +n[0] < 2.6 && /\./.test(n[0])) return String(Math.round(+n[0] * 100)); }
    return n[0];
  };
  function hablar(t, b) {
    if (R) { const r = R; R = null; try { r.stop(); } catch (x) {} if (r._b === b) return; }
    document.querySelectorAll('.hcMicF.on').forEach(x => x.click()); const g = document.getElementById('hcMic'); if (g && g.classList.contains('on')) g.click();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Este navegador no permite dictar. Use Google Chrome.');
    const r = new SR(), num = numero(t), largo = t.tagName === 'TEXTAREA', busca = t.dataset.bus != null || t.dataset.c === 'medicamento' || !!t.closest('#hcDx'), form = !!t.closest('#hcFo') || (!!t.closest('.smV') && !sirve(t)); r.lang = 'es-CO'; r.interimResults = !num; r.continuous = largo; r._b = b; R = r; b.classList.add('on');
    const base = num || busca ? '' : t.value.replace(/\s+$/, ''), antes0 = t.value; let dicho = ''; t._ortoT = 0;
    r.onresult = e => { let f = '', i = ''; for (let k = e.resultIndex; k < e.results.length; k++) { const x = e.results[k][0].transcript; if (e.results[k].isFinal) f += x; else i += x; } if (f) { f = f.trim(); dicho = (dicho + ' ' + (num || form ? f : window.dicSigue ? window.dicSigue((base + ' ' + dicho).trim(), f) : f)).trim(); } if (!num) t.value = [base, dicho, i.trim()].filter(Boolean).join(' '); };
    r.onerror = e => { if (/not-allowed/.test(e.error)) toast('Permita el micrófono en Chrome (candado de la barra de direcciones).'); };
    r.onend = () => { if (R === r) R = null; b.classList.remove('on'); if (!t.isConnected) return; if (!dicho) { if (!num) t.value = antes0; return; }
      if (num) { const v = window.ortoNumero(t.dataset.k || t.dataset.c, dicho); return v ? pon(t, v) : toast('Oí «' + dicho + '» y no encontré el número. Dígalo otra vez o escríbalo.', 5000); }
      if (busca) t.focus(); pon(t, [base, dicho].filter(Boolean).join(' ')); if (!busca && !form) corrige(t, 1); };
    try { r.start(); } catch (x) { R = null; b.classList.remove('on'); }
  }
  function ponerMics() {
    document.querySelectorAll('#hcForm,.smV').forEach(enF); }
  function enF(F) { const foco = document.activeElement;
    F.querySelectorAll('input,textarea').forEach(t => { if (!cabe(t)) return; t._om = 1; if (t.dataset.k && F.querySelector('[data-mic="' + t.dataset.k + '"]')) return;
      const w = document.createElement('span'), b = document.createElement('button'); w.className = 'omW'; b.type = 'button'; b.className = 'omM'; b.textContent = '🎙️'; b.title = 'Dictar en esta casilla'; b.tabIndex = -1; t.before(w); w.append(t, b);
      b.onmousedown = e => e.preventDefault(); b.onclick = e => { e.preventDefault(); e.stopPropagation(); hablar(t, b); }; });
    if (foco && foco !== document.activeElement && foco.isConnected && F.contains(foco)) foco.focus();
  }
  document.addEventListener('click', e => { if (R && e.target.closest && e.target.closest('#hcMic,.hcMicF,#hcFirmar,#hcPMic')) { const r = R; R = null; try { r.stop(); } catch (x) {} } }, true);
  new MutationObserver(ponerMics).observe(document.documentElement, { childList: true, subtree: true }); ponerMics();
})();
