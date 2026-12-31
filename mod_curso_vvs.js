/* mod_curso_vvs.js · v448 · 31 dic 2026
   Curso interno del 360: «Atención integral en salud a víctimas de violencia sexual» (Protocolo Minsalud, Res. 459/2012).
   Para médicos y enfermería. Se abre desde una tarjeta en Mi espacio; al aprobar queda registrado (curso_aprobar 'vvs')
   y sale una constancia para imprimir. Gerencia ve el avance en «Cursos de navegación». */
(function(){
  const PASOS = [
    ['Es una urgencia médica', 'Toda víctima de violencia sexual se atiende como URGENCIA, de inmediato y sin importar cuánto tiempo haya pasado desde el hecho. Nunca se le exige denuncia, documento de la EPS ni pago previo para atenderla.'],
    ['Recibir sin revictimizar', 'Hable en un lugar privado, con lenguaje sencillo y sin juzgar. Crea en el relato, no pregunte «por qué» ni culpe a la víctima. Pida que la acompañe una persona de su confianza si ella lo desea. Explique cada paso antes de hacerlo.'],
    ['Valorar el peligro inmediato', 'Primero estabilice: lesiones graves, signos vitales, riesgo suicida y riesgo de que el agresor vuelva a hacerle daño. Si hay peligro para la vida, atienda o remita de inmediato a un nivel de mayor complejidad.'],
    ['Consentimiento informado', 'Antes del examen y de la toma de muestras, explique y pida el consentimiento informado por escrito. En menores de edad, firma el representante, salvo que sea el presunto agresor. La víctima puede aceptar unas partes del protocolo y no otras.'],
    ['Historia clínica completa', 'Registre el relato con las palabras de la víctima, entre comillas, la fecha y hora del hecho, el examen físico completo (incluido el genital, si lo acepta) y todas las lesiones con su descripción. La historia es prueba: escriba claro y completo.'],
    ['Exámenes de laboratorio', 'Solicite prueba de embarazo, VIH, sífilis, hepatitis B y C y las demás pruebas de infecciones de transmisión sexual del protocolo. Deje programados los controles.'],
    ['Profilaxis dentro de las 72 horas', 'Si la consulta es dentro de las primeras 72 horas, inicie la profilaxis para VIH y las demás infecciones de transmisión sexual, y la vacuna contra hepatitis B si no está vacunada. Entre más temprano, mejor funciona.'],
    ['Anticoncepción de emergencia y derechos', 'Ofrezca anticoncepción de emergencia dentro de las primeras 72 horas (idealmente lo antes posible). Informe a la mujer sobre su derecho a la interrupción voluntaria del embarazo cuando el embarazo es producto de violencia sexual.'],
    ['Salud mental', 'Brinde primeros auxilios psicológicos y remita a psicología o psiquiatría. Valore de nuevo el riesgo suicida.'],
    ['Evidencias y cadena de custodia', 'Si la víctima lo autoriza, recoja las evidencias (ropa, muestras) en el kit de violencia sexual, rotule cada una y llene el formato de cadena de custodia. Entregue las muestras solo a la autoridad competente (Medicina Legal o Policía Judicial).'],
    ['Avisar a las autoridades y notificar', 'Informe el caso a la autoridad (Fiscalía o Policía Judicial); en niños, niñas y adolescentes, además active al ICBF o la Comisaría de Familia. Notifique el caso al SIVIGILA (evento de violencia de género e intrafamiliar).'],
    ['Seguimiento y cierre', 'Programe controles para revisar resultados, tolerancia a la profilaxis y salud mental (a las 2 semanas, 6 semanas, 3 y 6 meses). El caso se cierra cuando la víctima completó su atención y quedó vinculada a la ruta de protección.']];
  const PREG = [
    ['Una víctima llega 5 días después del hecho. ¿Cómo se atiende?', ['Como urgencia, de inmediato', 'Se le da cita para la otra semana', 'Ya no se atiende porque pasó mucho tiempo'], 0],
    ['¿Qué se le exige a la víctima para atenderla?', ['Nada: ni denuncia, ni EPS, ni pago', 'La denuncia ante la Fiscalía', 'El pago de la consulta'], 0],
    ['¿Hasta cuántas horas se inicia la profilaxis para VIH?', ['Hasta 72 horas', 'Hasta 7 días', 'Hasta un mes'], 0],
    ['¿Cómo se escribe el relato en la historia clínica?', ['Con las palabras de la víctima, entre comillas', 'Resumido con mis opiniones', 'No se escribe'], 0],
    ['En una menor de edad, ¿quién firma el consentimiento si el presunto agresor es el papá?', ['No lo firma el papá; firma otro representante o la autoridad', 'Lo firma el papá', 'No se pide consentimiento'], 0],
    ['¿A quién se le entregan las muestras del kit?', ['Solo a la autoridad competente, con cadena de custodia', 'A cualquier familiar', 'Se botan después del examen'], 0],
    ['¿Qué se hace siempre en un caso de niño, niña o adolescente?', ['Avisar a la autoridad y activar al ICBF o la Comisaría de Familia', 'Esperar a que los papás decidan', 'Nada distinto a un adulto'], 0],
    ['¿Dónde se notifica el caso?', ['En el SIVIGILA', 'En Facebook', 'No se notifica'], 0]];
  const TIT = 'Atención integral en salud a víctimas de violencia sexual';
  const esper = () => { try { return YO && /GERENCIA|ESPECIALISTA|MEDIC|ENFERM|ASISTENC/i.test(YO.rol || ''); } catch (e) { return false; } };
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function registrar(){ if (window.cuCursos) window.cuCursos.vvs = { titulo: TIT, pasos: PASOS, preguntas: PREG }; }

  function constancia(){
    const f = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
    const w = window.open('', '_blank'); if (!w) return;
    w.document.write('<html><head><title>Constancia · ' + E(TIT) + '</title><style>body{font-family:Arial;padding:50px;color:#0b4f43;text-align:center}h1{font-size:22px}p{font-size:16px;line-height:1.6;color:#222}.f{margin-top:60px;font-size:13px;color:#555}</style></head><body>' +
      '<h2>AMI SALUD I.P.S. S.A.S.</h2><h1>CONSTANCIA DE CAPACITACIÓN INSTITUCIONAL</h1><p>Se hace constar que <b>' + E(YO.nombre) + '</b> realizó y aprobó el curso interno<br><b>«' + E(TIT) + '»</b><br>(Protocolo de atención integral en salud para víctimas de violencia sexual · Res. 459 de 2012)<br>con evaluación aprobada al 100 %, el ' + E(f) + '.</p>' +
      '<p class="f">Registro en AMI SALUD 360 · Plan de capacitación 2027 · Anserma, Caldas</p><script>setTimeout(()=>print(),400)<\/script></body></html>');
    w.document.close();
  }

  async function tarjeta(){
    registrar();
    if (!esper()) return;
    const cz = document.getElementById('t-cuadros'), hero = document.querySelector('#t-mi .mi-hero');
    const enCz = cz && cz.offsetParent !== null, sitio = enCz ? cz : hero; if (!sitio) return;
    let card = document.getElementById('vvsCard');
    if (card && !sitio.contains(card) && !(hero && card.previousElementSibling === hero)) card.remove(), card = null;
    if (card && enCz !== (card.parentNode === cz)) { card.remove(); card = null; }
    if (!card) { card = document.createElement('div'); card.id = 'vvsCard'; card.className = 'card'; card.style.margin = '0 0 14px'; if (enCz) cz.insertBefore(card, cz.firstChild); else hero.insertAdjacentElement('afterend', card); }
    else if (card.dataset.ok) return;
    card.dataset.ok = '1';
    let hecho = false; try { const { data } = await sb.rpc('mis_cursos'); hecho = (data || []).indexOf('vvs') >= 0; } catch (e) {}
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><h3 style="margin:0;color:var(--v)">🎓 ' + E(TIT) + '</h3><small class="muted">Curso del 360 para médicos y enfermería · 12 pasos y 8 preguntas · ' + (hecho ? '✅ Aprobado' : 'Pendiente') + '</small></div>' +
      '<span><button class="btn peq" id="vvsIr">' + (hecho ? 'Repasar' : 'Hacer el curso') + '</button>' + (hecho ? ' <button class="btn sec peq" id="vvsCon">🖨 Constancia</button>' : '') + '</span></div>';
    card.querySelector('#vvsIr').onclick = async () => { registrar(); const ok = await window.cuCurso('vvs', true); if (ok) { delete card.dataset.ok; tarjeta(); constancia(); } };
    if (card.querySelector('#vvsCon')) card.querySelector('#vvsCon').onclick = constancia;
  }
  window.vvsCurso = tarjeta;
  const origMi = window.cargarMi;
  if (typeof origMi === 'function') window.cargarMi = async function(){ const r = await origMi.apply(this, arguments); setTimeout(tarjeta, 900); return r; };
  setTimeout(registrar, 0);
  setInterval(() => { try { if (typeof YO !== 'undefined' && YO && YO.nombre) tarjeta(); } catch (e) {} }, 3000);
})();
