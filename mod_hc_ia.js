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
      const { data, error } = await sb.functions.invoke('hc-ia', { body: { modo: 'chat', pregunta: q, historial: A.msgs.slice(0, -1).map(m => ({ rol: m.rol, texto: m.texto })), actual: C.h.contenido, especialidad: (C.h && C.h.especialidad) || C.esp, paciente: { edad: C.edad, sexo: (C.pac || {}).sexo || '' } } });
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
  /* v130 · escalas de salud mental, medicina interna y ginecología */
  const FR4 = op(['Ningún día', 'Varios días', 'Más de la mitad de los días', 'Casi todos los días']);
  const suma = (Q, k) => Q.map((q, i) => '<label>' + (i + 1) + '. ' + q + '</label><select data-c="q' + i + '">' + FR4 + '</select>').join('');
  const PHQ = ['Poco interés o placer en hacer las cosas', 'Se ha sentido decaído(a), deprimido(a) o sin esperanza', 'Dificultad para dormir, o ha dormido demasiado', 'Se ha sentido cansado(a) o con poca energía', 'Poco apetito, o ha comido en exceso', 'Se ha sentido mal consigo mismo(a), o que ha fallado', 'Dificultad para concentrarse', 'Se mueve o habla muy lento, o está más inquieto(a) de lo normal', 'Pensamientos de que estaría mejor muerto(a) o de hacerse daño'];
  const GAD = ['Sentirse nervioso(a), ansioso(a) o con los nervios de punta', 'No poder dejar de preocuparse', 'Preocuparse demasiado por distintas cosas', 'Dificultad para relajarse', 'Estar tan inquieto(a) que no puede quedarse quieto(a)', 'Enojarse o irritarse con facilidad', 'Sentir miedo de que algo terrible vaya a pasar'];
  const chk = (k, t, p) => '<label>' + t + '</label><select data-c="' + k + '"><option value="0">No</option><option value="' + p + '">Sí (+' + p + ')</option></select>';
  Object.assign(CALCS, {
    phq9: ['😔 PHQ-9 – Depresión', () => '<p style="font-size:12.5px;margin:4px 0">En las últimas 2 semanas, ¿con qué frecuencia…?</p>' + suma(PHQ), v => { let t = 0; for (let i = 0; i < 9; i++) t += +v['q' + i]; const g = t < 5 ? 'mínima' : t < 10 ? 'leve' : t < 15 ? 'moderada' : t < 20 ? 'moderadamente severa' : 'severa'; return 'PHQ-9: ' + t + '/27 (depresión ' + g + ')' + (+v.q8 ? ' · ⚠ pregunta 9 positiva: valorar el riesgo suicida en esta consulta' : ''); }],
    gad7: ['😟 GAD-7 – Ansiedad', () => '<p style="font-size:12.5px;margin:4px 0">En las últimas 2 semanas, ¿con qué frecuencia…?</p>' + suma(GAD), v => { let t = 0; for (let i = 0; i < 7; i++) t += +v['q' + i]; return 'GAD-7: ' + t + '/21 (ansiedad ' + (t < 5 ? 'mínima' : t < 10 ? 'leve' : t < 15 ? 'moderada' : 'severa') + ')'; }],
    glasgow: ['🧠 Escala de Glasgow', () => '<label>Apertura ocular</label><select data-c="o"><option value="4">4 · Espontánea</option><option value="3">3 · A la voz</option><option value="2">2 · Al dolor</option><option value="1">1 · Ninguna</option></select><label>Respuesta verbal</label><select data-c="v"><option value="5">5 · Orientada</option><option value="4">4 · Confusa</option><option value="3">3 · Inapropiada</option><option value="2">2 · Incomprensible</option><option value="1">1 · Ninguna</option></select><label>Respuesta motora</label><select data-c="m"><option value="6">6 · Obedece</option><option value="5">5 · Localiza</option><option value="4">4 · Retira</option><option value="3">3 · Flexión anormal</option><option value="2">2 · Extensión</option><option value="1">1 · Ninguna</option></select>', v => 'Glasgow: ' + (+v.o + +v.v + +v.m) + '/15 (O' + v.o + ' V' + v.v + ' M' + v.m + ')'],
    eva: ['🌡️ Dolor (EVA)', () => '<label>Dolor de 0 a 10</label><input type="number" min="0" max="10" data-c="d">', v => { const d = n(v.d); return d === null || d < 0 || d > 10 ? null : 'EVA: ' + d + '/10 (' + (d === 0 ? 'sin dolor' : d < 4 ? 'leve' : d < 7 ? 'moderado' : 'severo') + ')'; }],
    findrisc: ['🩸 FINDRISC – Riesgo de diabetes', () => '<label>Edad</label><select data-c="a"><option value="0">Menos de 45</option><option value="2">45 a 54</option><option value="3">55 a 64</option><option value="4">Más de 64</option></select><label>IMC</label><select data-c="b"><option value="0">Menos de 25</option><option value="1">25 a 30</option><option value="3">Más de 30</option></select><label>Cintura</label><select data-c="c"><option value="0">Hombre &lt; 94 · mujer &lt; 80 cm</option><option value="3">Hombre 94–102 · mujer 80–88 cm</option><option value="4">Hombre &gt; 102 · mujer &gt; 88 cm</option></select><label>¿Hace 30 min diarios de actividad?</label><select data-c="d"><option value="0">Sí</option><option value="2">No</option></select><label>¿Come frutas o verduras a diario?</label><select data-c="e"><option value="0">Sí</option><option value="1">No</option></select>' + chk('f', '¿Toma medicinas para la tensión?', 2) + chk('g', '¿Alguna vez tuvo azúcar alta?', 5) + '<label>Diabetes en la familia</label><select data-c="h"><option value="0">No</option><option value="3">Abuelos, tíos o primos</option><option value="5">Padres, hermanos o hijos</option></select>', v => { const t = 'abcdefgh'.split('').reduce((x, k) => x + +v[k], 0); return 'FINDRISC: ' + t + '/26 (riesgo ' + (t < 7 ? 'bajo' : t < 12 ? 'ligeramente elevado' : t < 15 ? 'moderado' : t <= 20 ? 'alto' : 'muy alto') + ')'; }],
    chads: ['🫀 CHA₂DS₂-VASc – Fibrilación auricular', () => chk('a', 'Insuficiencia cardíaca', 1) + chk('b', 'Hipertensión', 1) + '<label>Edad</label><select data-c="c"><option value="0">Menos de 65</option><option value="1">65 a 74 (+1)</option><option value="2">75 o más (+2)</option></select>' + chk('d', 'Diabetes', 1) + chk('e', 'ACV, AIT o embolia previa', 2) + chk('f', 'Enfermedad vascular', 1) + chk('g', 'Sexo femenino', 1), v => 'CHA₂DS₂-VASc: ' + 'abcdefg'.split('').reduce((x, k) => x + +v[k], 0) + '/9'],
    gesta: ['🤰 Edad gestacional por FUR', () => '<label>Fecha de la última regla</label><input type="date" data-c="f">', v => { if (!v.f) return null; const a = new Date(v.f + 'T00:00:00'), d = Math.floor((Date.now() - a) / 864e5); if (d < 0 || d > 301) return null; const p = new Date(a); p.setDate(p.getDate() + 280); return 'Edad gestacional por FUR: ' + Math.floor(d / 7) + ' semanas y ' + d % 7 + ' días · fecha probable de parto ' + p.toLocaleDateString('es-CO'); }]
  });
  const PARA = [[/urolog/i, 'ipss iief vol psad libre dup damico iciq tfg'], [/psicolog|psiquiat/i, 'phq9 gad7 glasgow'], [/ginec/i, 'gesta imc iciq phq9'], [/interna/i, 'tfg imc findrisc chads eva'], [/nutric/i, 'imc findrisc tfg'], [/ortoped|laboral/i, 'eva imc'], [/pediat/i, 'eva glasgow'], [/general/i, 'imc findrisc tfg eva phq9 gad7 glasgow']];
  const grupos = () => { const C = window.hcCtx ? window.hcCtx() : {}, es = (C.h && C.h.especialidad) || C.esp || '', p = (PARA.find(x => x[0].test(es)) || [0, ''])[1].split(' ').filter(k => CALCS[k]), o = k => '<option value="' + k + '">' + CALCS[k][0] + '</option>'; return p.length ? '<optgroup label="Para ' + e(es) + '">' + p.map(o).join('') + '</optgroup><optgroup label="Otras">' + Object.keys(CALCS).filter(k => !p.includes(k)).map(o).join('') + '</optgroup>' : Object.keys(CALCS).map(o).join(''); };
  window.hcCalcHTML = () => '<div class="hcCalc"><div style="font-size:12.5px;color:#56736b;margin-bottom:4px">Escoja la escala o calculadora. El resultado se puede pasar a la historia con un toque.</div><select id="hcCSel"><option value="">— Escoja —</option>' + grupos() + '</select><div id="hcCBox"></div></div>';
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
