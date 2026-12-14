/* AMI SALUD 360 · Asistente clínico con IA + calculadoras y escalas de urología (v113)
   Va en la columna derecha de la historia clínica. Todo lo que calcula se puede «pasar a la historia». */
(function () {
  const A = { msgs: [], ocupado: false, rec: null };
  const e = x => (typeof esc === 'function' ? esc(String(x == null ? '' : x)) : String(x));
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(x) ? null : x; };
  const f1 = (v, d = 1) => Number(v).toLocaleString('es-CO', { maximumFractionDigits: d, minimumFractionDigits: 0 });

  /* ═════════ Asistente ═════════ */
  const ATAJOS = [
    ['¿Qué me falta?', 'Revisa la historia actual y dime qué me falta preguntar, examinar o registrar para cerrarla bien.'],
    ['Diagnósticos posibles', 'Según lo registrado, ¿cuáles son los diagnósticos diferenciales más probables? Dame código CIE-10.'],
    ['Medicamentos disponibles', 'Busca en nuestro inventario qué medicamentos tenemos disponibles para este caso.'],
    ['Laboratorios que hacemos', 'Busca en nuestro catálogo qué exámenes de laboratorio le puedo ordenar para este caso.'],
    ['Escalas sugeridas', '¿Qué escalas o calculadoras debería aplicarle a este paciente y por qué?'],
    ['Explicación al paciente', 'Redacta recomendaciones claras y sencillas para entregar al paciente según el plan.']
  ];
  window.hcAsistenteHTML = () => '<div style="font-size:12.5px;color:#56736b;margin-bottom:4px">Pregúntele lo que necesite. Ve la historia que está llenando y busca en <b>nuestro inventario</b> y <b>nuestros laboratorios</b>.</div>' +
    '<div>' + ATAJOS.map((a, i) => '<button class="hcChip" data-atajo="' + i + '">' + a[0] + '</button>').join('') + '</div>' +
    '<div id="hcChat" style="max-height:380px;overflow:auto;margin:6px 0"></div>' +
    '<div style="display:flex;gap:5px"><textarea id="hcPreg" rows="2" style="flex:1;font-size:13.5px" placeholder="Ej.: ¿tenemos ciprofloxacino? / ¿qué dosis de tamsulosina?"></textarea><div style="display:flex;flex-direction:column;gap:4px"><button class="btn peq" id="hcEnv">➤</button><button class="btn sec peq" id="hcPMic" title="Preguntar hablando">🎙️</button></div></div>';
  function pintarChat() {
    const box = document.getElementById('hcChat'); if (!box) return;
    box.innerHTML = A.msgs.map((m, i) => '<div class="hcMsg ' + (m.rol === 'yo' ? 'yo' : 'ia') + '">' + e(m.texto).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\n)\*(\S[^*\n]*?)\*(?=\n|$)/g, '$1<b>$2</b>') +
      (m.items && m.items.length ? '<div style="margin-top:6px">' + m.items.map((it, j) => '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;border-top:1px dashed #d9d0ee;padding:3px 0;font-size:12.5px"><span>' + (it.tipo === 'medicamento' ? '💊 ' : '🧪 ') + e(it.nombre) + ' <span class="muted">· ' + e(it.detalle) + '</span></span><button class="hcChip" data-it="' + i + '-' + j + '">＋ ' + (it.tipo === 'medicamento' ? 'Fórmula' : 'Orden') + '</button></div>').join('') + '</div>' : '') + '</div>').join('') +
      (A.ocupado ? '<div class="hcMsg ia">🤖 Pensando…</div>' : '');
    box.scrollTop = box.scrollHeight;
    box.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.it.split('-').map(Number), it = A.msgs[i].items[j];
      if (it.tipo === 'medicamento') window.hcAgregar('formula', { medicamento: it.nombre }); else window.hcAgregar('ordenes', { tipo: 'laboratorio', descripcion: it.nombre }); });
  }
  async function preguntar(q) {
    q = String(q || '').trim(); if (!q || A.ocupado) return; const C = window.hcCtx();
    A.msgs.push({ rol: 'yo', texto: q }); A.ocupado = true; pintarChat();
    try {
      const { data, error } = await sb.functions.invoke('hc-ia', { body: { modo: 'chat', pregunta: q, historial: A.msgs.slice(0, -1).map(m => ({ rol: m.rol, texto: m.texto })), actual: C.h.contenido, especialidad: C.esp, paciente: { edad: C.edad, sexo: (C.pac || {}).sexo || '' } } });
      if (error || !data || !data.ok) throw new Error((data && data.error) || (error && error.message) || 'sin respuesta');
      A.msgs.push({ rol: 'ia', texto: data.respuesta || '—', items: data.items || [] });
    } catch (x) { A.msgs.push({ rol: 'ia', texto: '⚠ No pude responder: ' + x.message }); }
    A.ocupado = false; pintarChat();
  }
  window.hcAsistenteEnlazar = function () {
    const C = window.hcCtx(); if (A.doc !== (C.pac || {}).documento) { A.msgs = []; A.doc = (C.pac || {}).documento; }
    pintarChat();
    document.querySelectorAll('[data-atajo]').forEach(b => b.onclick = () => preguntar(ATAJOS[+b.dataset.atajo][1]));
    const env = document.getElementById('hcEnv'), ta = document.getElementById('hcPreg'); if (!env) return;
    env.onclick = () => { const q = ta.value; ta.value = ''; preguntar(q); };
    ta.onkeydown = ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); env.click(); } };
    document.getElementById('hcPMic').onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Use Google Chrome para hablar.');
      if (A.rec) { try { A.rec.stop(); } catch (x) {} A.rec = null; return; }
      const r = A.rec = new SR(); r.lang = 'es-CO'; r.interimResults = true; r.continuous = false; const b = document.getElementById('hcPMic'); b.textContent = '🔴';
      r.onresult = ev => { let t = ''; for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; ta.value = t; };
      r.onend = () => { A.rec = null; b.textContent = '🎙️'; if (ta.value.trim()) env.click(); };
      try { r.start(); } catch (x) {}
    };
  };
  window.hcChatEstado = () => A.msgs.length;
  window.hcChatRestaurar = () => pintarChat();

  /* ═════════ Calculadoras y escalas de urología ═════════ */
  const op = (L) => L.map((t, v) => '<option value="' + v + '">' + v + ' · ' + t + '</option>').join('');
  const IPSS_Q = ['Vaciamiento incompleto', 'Frecuencia (orinar de nuevo antes de 2 h)', 'Intermitencia', 'Urgencia', 'Chorro débil', 'Esfuerzo para iniciar', 'Nicturia (veces por noche)'];
  const IPSS_O = ['Nunca', 'Menos de 1 de cada 5', 'Menos de la mitad', 'Aprox. la mitad', 'Más de la mitad', 'Casi siempre'];
  const NOC_O = ['Ninguna', '1 vez', '2 veces', '3 veces', '4 veces', '5 o más'];
  const QOL_O = ['Encantado', 'Muy satisfecho', 'Más bien satisfecho', 'Indiferente', 'Más bien insatisfecho', 'Muy insatisfecho', 'Fatal'];
  const IIEF_Q = [['Confianza en lograr y mantener la erección', ['—', 'Muy baja', 'Baja', 'Moderada', 'Alta', 'Muy alta']],
    ['Erección suficiente para la penetración', ['Sin actividad sexual', 'Casi nunca/nunca', 'Pocas veces', 'A veces', 'La mayoría de veces', 'Casi siempre/siempre']],
    ['Mantener la erección tras la penetración', ['No intentó', 'Casi nunca/nunca', 'Pocas veces', 'A veces', 'La mayoría de veces', 'Casi siempre/siempre']],
    ['Dificultad para mantenerla hasta terminar', ['No intentó', 'Extremadamente difícil', 'Muy difícil', 'Difícil', 'Ligeramente difícil', 'Nada difícil']],
    ['Satisfacción con las relaciones', ['No intentó', 'Casi nunca/nunca', 'Pocas veces', 'A veces', 'La mayoría de veces', 'Casi siempre/siempre']]];
  const CALCS = {
    ipss: ['📋 IPSS – Síntomas prostáticos', () => IPSS_Q.map((q, i) => '<label>' + (i + 1) + '. ' + q + '</label><select data-c="q' + i + '">' + op(i === 6 ? NOC_O : IPSS_O) + '</select>').join('') + '<label>Calidad de vida por los síntomas urinarios</label><select data-c="qol">' + op(QOL_O) + '</select>',
      v => { let t = 0; for (let i = 0; i < 7; i++) t += +v['q' + i]; const g = t <= 7 ? 'leve' : t <= 19 ? 'moderado' : 'severo';
        const vac = +v.q0 + +v.q2 + +v.q4 + +v.q5, alm = +v.q1 + +v.q3 + +v.q6; return 'IPSS: ' + t + '/35 (' + g + ') · vaciamiento ' + vac + ', almacenamiento ' + alm + ' · calidad de vida ' + v.qol + '/6'; }],
    iief: ['💙 IIEF-5 (SHIM) – Función eréctil', () => IIEF_Q.map((q, i) => '<label>' + (i + 1) + '. ' + q[0] + '</label><select data-c="q' + i + '">' + q[1].map((t, k) => '<option value="' + k + '"' + (i === 0 && k === 0 ? ' disabled' : '') + (k === 5 ? ' selected' : '') + '>' + k + ' · ' + t + '</option>').join('') + '</select>').join(''),
      v => { let t = 0; for (let i = 0; i < 5; i++) t += +v['q' + i]; const g = t >= 22 ? 'sin disfunción eréctil' : t >= 17 ? 'disfunción eréctil leve' : t >= 12 ? 'leve a moderada' : t >= 8 ? 'moderada' : 'severa'; return 'IIEF-5: ' + t + '/25 (' + g + ')'; }],
    vol: ['📐 Volumen prostático (elipsoide)', () => '<label>Longitud (cm)</label><input data-c="l" inputmode="decimal"><label>Ancho / transverso (cm)</label><input data-c="a" inputmode="decimal"><label>Alto / anteroposterior (cm)</label><input data-c="h" inputmode="decimal"><label>PSA total (ng/mL, opcional, para la densidad)</label><input data-c="psa" inputmode="decimal">',
      v => { const l = n(v.l), a = n(v.a), h = n(v.h); if (!l || !a || !h) return null; const vol = l * a * h * 0.52, p = n(v.psa);
        return 'Volumen prostático: ' + f1(vol) + ' mL (' + f1(vol) + ' g aprox.)' + (p ? ' · densidad de PSA ' + f1(p / vol, 3) + ' ng/mL/cc' + (p / vol > 0.15 ? ' (> 0,15: elevada)' : ' (≤ 0,15)') : ''); }],
    psad: ['🎯 Densidad de PSA', () => '<label>PSA total (ng/mL)</label><input data-c="psa" inputmode="decimal"><label>Volumen prostático (mL)</label><input data-c="vol" inputmode="decimal">',
      v => { const p = n(v.psa), vol = n(v.vol); if (!p || !vol) return null; const d = p / vol; return 'Densidad de PSA: ' + f1(d, 3) + ' ng/mL/cc' + (d > 0.15 ? ' (> 0,15: elevada, mayor riesgo de cáncer)' : ' (≤ 0,15)'); }],
    libre: ['⚖️ Relación PSA libre / total', () => '<label>PSA total (ng/mL)</label><input data-c="t" inputmode="decimal"><label>PSA libre (ng/mL)</label><input data-c="l" inputmode="decimal">',
      v => { const t = n(v.t), l = n(v.l); if (!t || l == null) return null; const r = l / t * 100; return 'PSA libre/total: ' + f1(r) + ' %' + (r < 10 ? ' (< 10 %: riesgo alto)' : r <= 25 ? ' (10–25 %: riesgo intermedio)' : ' (> 25 %: riesgo bajo)'); }],
    dup: ['⏱️ Tiempo de duplicación del PSA', () => '<label>PSA anterior (ng/mL)</label><input data-c="p1" inputmode="decimal"><label>Fecha del PSA anterior</label><input type="date" data-c="f1"><label>PSA actual (ng/mL)</label><input data-c="p2" inputmode="decimal"><label>Fecha del PSA actual</label><input type="date" data-c="f2">',
      v => { const a = n(v.p1), b = n(v.p2); if (!a || !b || !v.f1 || !v.f2) return null; const m = (new Date(v.f2) - new Date(v.f1)) / (30.44 * 864e5); if (m <= 0) return null;
        if (b <= a) return 'Velocidad de PSA: ' + f1((b - a) / (m / 12), 2) + ' ng/mL/año (no aumenta; no aplica tiempo de duplicación)';
        const td = Math.log(2) * m / Math.log(b / a); return 'Tiempo de duplicación del PSA: ' + f1(td) + ' meses · velocidad ' + f1((b - a) / (m / 12), 2) + ' ng/mL/año'; }],
    tfg: ['🫘 Filtración renal (CKD-EPI 2021)', () => '<label>Creatinina (mg/dL)</label><input data-c="cr" inputmode="decimal"><label>Edad (años)</label><input data-c="ed" inputmode="numeric"><label>Sexo</label><select data-c="sx"><option value="M">Masculino</option><option value="F">Femenino</option></select>',
      v => { const cr = n(v.cr), ed = n(v.ed); if (!cr || !ed) return null; const F = v.sx === 'F', k = F ? 0.7 : 0.9, al = F ? -0.241 : -0.302;
        const g = 142 * Math.pow(Math.min(cr / k, 1), al) * Math.pow(Math.max(cr / k, 1), -1.2) * Math.pow(0.9938, ed) * (F ? 1.012 : 1);
        const est = g >= 90 ? 'G1' : g >= 60 ? 'G2' : g >= 45 ? 'G3a' : g >= 30 ? 'G3b' : g >= 15 ? 'G4' : 'G5'; return 'TFG (CKD-EPI 2021): ' + f1(g, 0) + ' mL/min/1,73 m² (estadio ' + est + ')'; }],
    iciq: ['💧 ICIQ-SF – Incontinencia urinaria', () => '<label>¿Con qué frecuencia pierde orina?</label><select data-c="a">' + op(['Nunca', '1 vez por semana o menos', '2-3 veces por semana', '1 vez al día', 'Varias veces al día', 'Continuamente']) + '</select><label>¿Cuánta orina pierde?</label><select data-c="b"><option value="0">0 · Nada</option><option value="2">2 · Muy poca</option><option value="4">4 · Moderada</option><option value="6">6 · Mucha</option></select><label>¿Cuánto afecta su vida diaria? (0 a 10)</label><input type="number" min="0" max="10" data-c="c" value="0">',
      v => { const t = +v.a + +v.b + Math.min(10, Math.max(0, +v.c || 0)); const g = t === 0 ? 'sin incontinencia' : t <= 5 ? 'leve' : t <= 12 ? 'moderada' : t <= 18 ? 'severa' : 'muy severa'; return 'ICIQ-SF: ' + t + '/21 (' + g + ')'; }],
    damico: ['🎗️ Riesgo de cáncer de próstata (D’Amico)', () => '<label>PSA al diagnóstico (ng/mL)</label><input data-c="psa" inputmode="decimal"><label>Gleason / grupo ISUP</label><select data-c="gl"><option value="1">≤ 6 (ISUP 1)</option><option value="2">7 (ISUP 2-3)</option><option value="3">8-10 (ISUP 4-5)</option></select><label>Estadio clínico T</label><select data-c="t"><option value="1">T1 – T2a</option><option value="2">T2b</option><option value="3">T2c o mayor</option></select>',
      v => { const p = n(v.psa); if (p == null) return null; const r = Math.max(p > 20 ? 3 : p > 10 ? 2 : 1, +v.gl, +v.t); return 'Riesgo D’Amico: ' + ['', 'BAJO', 'INTERMEDIO', 'ALTO'][r] + ' (PSA ' + f1(p) + ', Gleason grupo ' + v.gl + ', T ' + ['', 'T1–T2a', 'T2b', '≥T2c'][+v.t] + ')'; }],
    imc: ['⚖️ Índice de masa corporal', () => '<label>Peso (kg)</label><input data-c="p" inputmode="decimal"><label>Talla (cm)</label><input data-c="t" inputmode="decimal">',
      v => { const p = n(v.p), t = n(v.t); if (!p || !t) return null; const i = p / Math.pow(t / 100, 2); return 'IMC: ' + f1(i) + ' kg/m² (' + (i < 18.5 ? 'bajo peso' : i < 25 ? 'normal' : i < 30 ? 'sobrepeso' : 'obesidad') + ')'; }]
  };
  window.hcCalcHTML = () => '<div class="hcCalc"><div style="font-size:12.5px;color:#56736b;margin-bottom:4px">Escoja la escala o calculadora. El resultado se puede pasar a la historia con un toque.</div><select id="hcCSel"><option value="">— Escoja —</option>' + Object.keys(CALCS).map(k => '<option value="' + k + '">' + CALCS[k][0] + '</option>').join('') + '</select><div id="hcCBox"></div></div>';
  window.hcCalcEnlazar = function () {
    const sel = document.getElementById('hcCSel'); if (!sel) return;
    sel.onchange = () => { const k = sel.value, box = document.getElementById('hcCBox'); if (!k) { box.innerHTML = ''; return; } const C = CALCS[k], ctx = window.hcCtx();
      box.innerHTML = '<div style="margin-top:6px">' + C[1]() + '</div><div class="hcRes" id="hcCRes">Llene los datos…</div><button class="btn peq" id="hcCPasar" style="margin-top:6px" disabled>＋ Pasar a la historia</button>';
      const sv = (ctx.h && ctx.h.contenido && ctx.h.contenido.signos_vitales) || {}, pre = { ed: parseInt(ctx.edad) || '', sx: /^f/i.test((ctx.pac || {}).sexo || '') ? 'F' : 'M', p: sv.peso || '', t: k === 'imc' ? (sv.talla || '') : undefined };
      box.querySelectorAll('[data-c]').forEach(i => { if (pre[i.dataset.c] !== undefined && pre[i.dataset.c] !== '') i.value = pre[i.dataset.c]; });
      const calc = () => { const v = {}; box.querySelectorAll('[data-c]').forEach(i => v[i.dataset.c] = i.value); const r = C[2](v); document.getElementById('hcCRes').textContent = r || 'Llene los datos…'; document.getElementById('hcCPasar').disabled = !r; return r; };
      box.querySelectorAll('[data-c]').forEach(i => i.oninput = i.onchange = calc); calc();
      document.getElementById('hcCPasar').onclick = () => { const r = calc(); if (r) window.hcAgregar('escalas', r + ' (' + new Date().toLocaleDateString('es-CO') + ')'); };
    };
  };
})();
