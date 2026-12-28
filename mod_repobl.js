/* AMI SALUD 360 Nube · 📑 REPORTES OBLIGATORIOS · «Agente de reportes» (v344 · 28 dic 2026)
   Sabe todos los reportes que le tocan a AMI SALUD I.P.S. S.A.S. en 2027 (norma, entidad, plataforma, fecha límite exacta,
   responsable, sanción), los pinta por mes con semáforo, avisa a los 15, 10 y 3 días y deja el archivo listo cuando el 360 tiene los datos.
   - Catálogo y fechas 2027: aquí mismo (CAT). Fuente: inventario «Reportes obligatorios 2027» en Drive › AMI SALUD · Trabajo Claude › Calidad › Reportes.
   - Soportes (radicado / certificado de recibo): tabla existente ami360.rep_soportes (la misma de la «Mesa de reportes») y,
     si el reporte está en el catálogo ami360.obligaciones, también obligaciones_cumplidas, así lo ven las demás pantallas.
   - Archivos: bucket privado «calidad», carpeta OBLIG/REP/<reporte>/ (igual que la Mesa de reportes).
   - Generadores: Res. 256 (MCA195MOCA, mismo formato que PISIS ya aceptó con 0 errores) y SISMED (MED100MPRE, Circular 06/2018 mod. 17/2023).
   - El envío final lo hace gerencia en PISIS Cliente Neo con el token de Certicámara: el 360 NO envía nada a ninguna entidad.
   Entradas: window.roAbrir() · cuadro en «Mi espacio» (gerencia y calidad) · cuadro «Reportes obligatorios» en Obligatorios (Calidad) ·
   sección y botón en el Centro de mando · aviso en la pantalla de Agentes (auditor diario).
   Usa del index: sb, YO, irA, toast, hoyISO. Lee: rep_soportes, obligaciones_cumplidas, obligaciones, citas, seguimiento, cal_eventos,
   pacientes, fac_prueba y rpc rips_insumos. Escribe solo en rep_soportes y obligaciones_cumplidas (RLS: gerencia y calidad). */
(function () {
  if (window.roAbrir) return;
  const $ = id => document.getElementById(id);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const T = (t, ms) => (window.toast ? window.toast(t, ms) : console.log(t));
  const hoy = () => (typeof hoyISO === 'function' ? hoyISO() : new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10));
  const yo = () => { try { return YO; } catch (x) { return window.YO; } };
  const rol = () => (yo() || {}).rol || '';
  const puede = () => ['GERENCIA', 'CALIDAD'].indexOf(rol()) >= 0 && !(window.czVista && window.czVista());
  const quien = () => { const u = yo() || {}; return String(u.nombre || u.email || 'usuario'); };
  const dias = f => f ? Math.round((new Date(f + 'T12:00:00Z') - new Date(hoy() + 'T12:00:00Z')) / 864e5) : null;
  const fch = f => f ? new Date(f + 'T12:00:00Z').toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
  const fc = f => f ? new Date(f + 'T12:00:00Z').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—';
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const ymd = d => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  const ultimoDia = (y, m) => ymd(new Date(Date.UTC(y, m, 0))); /* m: 1..12 */
  const err = x => String((x && x.message) || x || '').replace(/^.*?ERROR:\s*/, '');
  const NIT = '901164275', NIT12 = NIT.padStart(12, '0'), REPS10 = '1704202639', REPS12 = '170420263901';
  const AVISOS = [15, 10, 3];

  /* ───────── Periodos ───────── */
  const P = (p, txt, vence, desde) => ({ p, txt, vence, desde: desde || null });
  const trimestres = (fn, desdeY, hastaY) => { const L = []; for (let y = desdeY; y <= hastaY; y++) for (let q = 1; q <= 4; q++) { const x = fn(y, q); if (x) L.push(x); } return L; };
  const mensual = (y1, m1, n, diaVence) => { const L = []; for (let k = 0; k < n; k++) { const d = new Date(Date.UTC(y1, m1 - 1 + k, 1)), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, sig = new Date(Date.UTC(y, m, diaVence)); L.push(P(y + '-' + String(m).padStart(2, '0'), MESES[m - 1] + ' ' + y, ymd(sig))); } return L; };
  function lunes2027() { const L = []; let d = new Date(Date.UTC(2027, 0, 4)); while (d.getUTCFullYear() === 2027) { const f = ymd(d), sem = L.length + 1; L.push(P('2027-S' + String(sem).padStart(2, '0'), 'Semana epidemiológica ' + sem + ' (se notifica el lunes)', f)); d = new Date(d.getTime() + 7 * 864e5); } return L; }

  /* ───────── Catálogo 2027 (ver el inventario en Drive para fuentes y detalle) ─────────
     aplica: SI · CONFIRMAR (falta respuesta de la entidad) · NO (hoy no aplica; se activa si cambia algo) · CONTADOR (recordatorio tributario) · EVENTO */
  const CAT = [
    { id: 'TOKEN_FIRMA', ico: '🔐', nom: 'Renovar el token de firma digital (Certicámara) antes de que venza', ent: 'Certicámara', plat: 'Certicámara', norma: 'Requisito de PISIS: los archivos van firmados digitalmente (Res. 2239/2020 y anexos de cada reporte)', per: 'Única', aplica: 'SI', resp: 'Gerencia',
      sancion: 'Sin token vigente no se puede firmar ni cargar nada en PISIS (Res. 256 del 30-ene, SISMED del 15-feb).', periodos: [P('2027', 'Vence el 27-ene-2027', '2027-01-27')],
      pasos: ['El 28-dic-2026 se pidió la renovación por correo a renovaciones@certicamara.com (certificado ID 2275140).', 'Hacer seguimiento hasta tener el token nuevo instalado en el computador de gerencia.', 'Probar la firma en PISIS Cliente Neo con un archivo de prueba antes del 27-ene.', 'Adjuntar aquí el certificado nuevo o el correo de Certicámara como soporte.'] },
    { id: 'RES256', ico: '📊', nom: 'Indicadores de calidad · Res. 256/2016 (archivo MCA195MOCA)', ent: 'Ministerio de Salud', plat: 'PISIS (SISPRO) · PISIS Cliente Neo', norma: 'Res. 256/2016, art. 6 parágrafo (mod. Res. 3539/2019): IPS, trimestral, dentro de los 30 días calendario siguientes al trimestre', per: 'Trimestral', aplica: 'SI', resp: 'Gerencia (Calidad)', gen: 'res256',
      sancion: 'Supersalud: no reportar o reportar mal es conducta sancionable (Ley 1438/2011 art. 130 y 131, mod. Ley 1949/2019: multas a personas jurídicas hasta 8.000 SMMLV).',
      ultimo: 'Último envío con soporte: 2026-T3, cargado el 31-oct-2026 (449 registros, 0 errores).',
      periodos: [P('2026-T4', 'Octubre a diciembre de 2026', '2027-01-30'), P('2027-T1', 'Enero a marzo de 2027', '2027-04-30'), P('2027-T2', 'Abril a junio de 2027', '2027-07-30'), P('2027-T3', 'Julio a septiembre de 2027', '2027-10-30'), P('2027-T4', 'Octubre a diciembre de 2027', '2028-01-30')],
      pasos: ['Toque «Preparar»: el 360 arma el archivo con los registros 1 (control), 2 (oportunidad de citas), 3 (satisfacción) y 5 (eventos adversos) y revisa los datos que faltan.', 'Si salen pacientes con datos incompletos, complételos en «Cumplimiento normativo › Archivo plano PISIS» y vuelva a preparar.', 'Abra PISIS Cliente Neo, escoja el tipo de archivo MCA195MOCA, cargue el .txt y fírmelo con el token de Certicámara.', 'Espere los dos correos de noreply@sispro.gov.co: «Correcta la validación de la estructura» y el de «Resultados del procesamiento» (carga total).', 'Adjunte aquí el segundo correo (PDF o pantallazo) como soporte.'] },
    { id: 'SISMED_AMI', ico: '💊', nom: 'SISMED · precios y unidades de medicamentos vendidos (archivo MED100MPRE)', ent: 'Comisión Nacional de Precios de Medicamentos (MinSalud)', plat: 'PISIS (SISPRO) · PISIS Cliente Neo', norma: 'Hasta el 4.º trimestre de 2026: Circular 06/2018 mod. Circular 17/2023 (Anexo 1). Desde 2027: Circular 21/2026 mod. Circular 24/2026 (Rol 2, trimestral, Anexo técnico 2)', per: 'Trimestral', aplica: 'SI', resp: 'Gerencia y farmacia', gen: 'sismed',
      sancion: 'Superintendencia de Industria y Comercio: la omisión, la negativa o la inexactitud del reporte es sancionable (art. 132 Ley 1438/2011, citado en el art. 9 de la Circular 21/2026). Ojo: reportar en cero cuando sí hubo ventas es inexactitud.',
      ultimo: 'Último envío con soporte: 2026-T2 (28-jul-2026), pero se cargó sin registros de detalle (en cero). No hay correo de recibo del 2026-T3, que vencía el 31-oct-2026.',
      periodos: [P('2026-T3', 'Julio a septiembre de 2026 (vencía el 31-oct-2026)', '2026-10-31'), P('2026-T4', 'Octubre a diciembre de 2026 (formato anterior)', '2027-02-15', '2027-01-01'), P('2027-T1', 'Enero a marzo de 2027 (formato nuevo)', '2027-04-30', '2027-04-01'), P('2027-T2', 'Abril a junio de 2027', '2027-07-31', '2027-07-01'), P('2027-T3', 'Julio a septiembre de 2027', '2027-10-31', '2027-10-01'), P('2027-T4', 'Octubre a diciembre de 2027', '2028-02-15', '2028-01-01')],
      pasos: ['Toque «Preparar»: el 360 junta las ventas de medicamentos con factura electrónica del trimestre, saca por CUM y por mes el precio mínimo, el máximo, el valor total y las unidades, y arma el archivo.', 'Lea los avisos: el 360 tiene ventas solo desde el 14-dic-2026; lo facturado antes quedó en Manager. No cargue un archivo incompleto ni «en cero» si hubo ventas.', 'En PISIS Cliente Neo escoja MED100MPRE, cargue el .txt y fírmelo con el token.', 'El reporte solo queda cumplido cuando el segundo correo dice «CT: Cargado totalmente» (art. 7 Circular 21/2026).', 'Adjunte aquí ese correo como soporte.'] },
    { id: 'RIPS', ico: '🧾', nom: 'RIPS de las facturas particulares validados en el MUV (FEV-RIPS)', ent: 'Ministerio de Salud', plat: 'Mecanismo Único de Validación (MUV) FEV-RIPS', norma: 'Res. 948/2026 art. 8 (RIPS como soporte de la factura electrónica de venta; deroga la Res. 2275/2023)', per: 'Mensual (criterio prudente: 5 primeros días del mes siguiente)', aplica: 'CONFIRMAR', resp: 'Gerencia (facturación)', gen: 'rips',
      sancion: 'Supersalud vigila el cumplimiento (art. 22 Res. 948/2026). Sin CUV, una factura a EPS o pagador no se puede radicar.',
      ultimo: 'No hay soporte de validación en el MUV de facturas particulares. El 28-dic-2026 se le preguntó a la mesa de PISIS cómo reportar las atenciones particulares.',
      periodos: mensual(2026, 12, 13, 5),
      pasos: ['Toque «Preparar»: se abre el módulo RIPS del mes, que arma y valida el JSON de cada factura electrónica.', 'Mientras la mesa de PISIS contesta, deje los RIPS validados y guardados; si confirman que los particulares se validan en el MUV, envíelos con el validador (API Docker o cliente/servidor) en los 5 primeros días del mes siguiente.', 'Con pagador (EPS, FOMAG, aseguradora): el RIPS con CUV va con la radicación de la factura (22 días hábiles).'] },
    { id: 'SIVIGILA_SEM', ico: '🦠', nom: 'SIVIGILA · notificación semanal (también negativa) y notificación inmediata', ent: 'Secretaría de Salud de Anserma (UNM) · INS', plat: 'SIVIGILA (aplicativo del INS)', norma: 'Decreto 780/2016 (compila el Decreto 3518/2006) y lineamientos nacionales de vigilancia del INS 2026-2027', per: 'Semanal (lunes); inmediata para eventos de notificación inmediata', aplica: 'SI', resp: 'Gerencia (Calidad) con el médico', gen: 'sivigila',
      sancion: 'Silencio epidemiológico: la secretaría hace búsqueda activa (ya pasó en julio de 2026) y puede abrir proceso sanitario (Ley 9/1979).',
      periodos: lunes2027(),
      pasos: ['Cada lunes antes de las 11:00 a. m. (o lo que diga la Secretaría de Anserma) cargue la notificación de la semana anterior en SIVIGILA.', 'Si no hubo ningún evento de interés en salud pública, haga la notificación negativa: también cuenta.', 'Los eventos de notificación inmediata se reportan el mismo día.', 'Adjunte aquí el pantallazo o el correo de la UNM (basta uno por semana).'] },
    { id: 'TECNO_TRIM_AMI', ico: '🩺', nom: 'Tecnovigilancia · reporte trimestral (también en cero)', ent: 'INVIMA (con la Secretaría de Salud de Caldas)', plat: 'Aplicativo web de Tecnovigilancia del INVIMA', norma: 'Res. 4816/2008 (Programa Nacional de Tecnovigilancia)', per: 'Trimestral; eventos serios en 72 horas', aplica: 'SI', resp: 'Gerencia (referente de tecnovigilancia)', gen: 'cero',
      sancion: 'Medidas sanitarias y sanciones del INVIMA y la secretaría (Ley 9/1979, Decreto 4725/2005).',
      ultimo: 'No hay correo de recibo del INVIMA de los reportes trimestrales de 2026 (sin soporte en el 360).',
      periodos: [P('2026-T4', 'Octubre a diciembre de 2026', '2027-01-08'), P('2027-T1', 'Enero a marzo de 2027', '2027-04-09'), P('2027-T2', 'Abril a junio de 2027', '2027-07-09'), P('2027-T3', 'Julio a septiembre de 2027', '2027-10-08'), P('2027-T4', 'Octubre a diciembre de 2027', '2028-01-07')],
      pasos: ['Revise si en el trimestre hubo incidentes o eventos adversos con dispositivos médicos (Calidad › eventos).', 'Entre al aplicativo de Tecnovigilancia del INVIMA y haga el reporte trimestral; si no hubo eventos, el reporte en cero.', 'La fecha del 360 es una fecha interna prudente (primera semana del trimestre siguiente); el INVIMA recibe los reportes en cero en los primeros días del trimestre.', 'Adjunte el correo de confirmación del INVIMA.'] },
    { id: 'REACTIVO_TRIM_AMI', ico: '🧪', nom: 'Reactivovigilancia · reporte trimestral del laboratorio (también en cero)', ent: 'INVIMA (con la Secretaría de Salud de Caldas)', plat: 'Aplicativo web de Reactivovigilancia del INVIMA', norma: 'Res. INVIMA 2020007532 de 2020 (modifica la Res. 2013038979)', per: 'Trimestral; eventos serios en 72 horas', aplica: 'SI', resp: 'Laboratorio (bacterióloga)', gen: 'cero',
      sancion: 'Medidas sanitarias y sanciones del INVIMA y la secretaría (Ley 9/1979).', ultimo: 'No hay correo de recibo del INVIMA de 2026 (sin soporte en el 360).',
      periodos: [P('2026-T4', 'Octubre a diciembre de 2026', '2027-01-08'), P('2027-T1', 'Enero a marzo de 2027', '2027-04-09'), P('2027-T2', 'Abril a junio de 2027', '2027-07-09'), P('2027-T3', 'Julio a septiembre de 2027', '2027-10-08'), P('2027-T4', 'Octubre a diciembre de 2027', '2028-01-07')],
      pasos: ['La bacterióloga revisa si hubo problemas con reactivos de diagnóstico in vitro en el trimestre.', 'Reporta en el aplicativo de Reactivovigilancia del INVIMA (en cero si no hubo).', 'Adjunta aquí el correo de confirmación.'] },
    { id: 'FARMACO_AMI', ico: '💉', nom: 'Farmacovigilancia · reporte de eventos adversos a medicamentos (VigiFlow)', ent: 'INVIMA / Programa departamental de farmacovigilancia', plat: 'VigiFlow (eReporting)', norma: 'Decreto 2200/2005 y Res. 1403/2007 (servicio farmacéutico); lineamientos del INVIMA', per: 'Mensual (5 primeros días hábiles del mes siguiente); serios en 72 horas', aplica: 'SI', resp: 'Farmacia (regente)', gen: 'cero',
      sancion: 'Medidas sanitarias y sanciones del INVIMA y la secretaría (Ley 9/1979).',
      periodos: [P('2026-12', 'Diciembre 2026', '2027-01-08')].concat(mensual(2027, 1, 12, 7).map(x => Object.assign(x, { txt: x.txt + ' (fecha interna)' }))),
      pasos: ['La regente revisa las sospechas de reacciones adversas y problemas relacionados con medicamentos del mes (Farmacia › eventos).', 'Los serios se reportan en VigiFlow dentro de 72 horas; los no serios, consolidados en los primeros días del mes siguiente.', 'Si no hubo eventos, deje la constancia mensual (y el reporte en cero si la Secretaría de Caldas lo pide).', 'Adjunte el soporte.'] },
    { id: 'RESIDUOS', ico: '♻️', nom: 'Informe anual de gestión interna de residuos (PGIRASA) del año 2026', ent: 'Secretaría de Salud de Caldas (DTSC)', plat: 'Correo / canal que fije la DTSC', norma: 'Res. 591/2024, numeral 4.1.3.2 (informe anual del año anterior con el formato 5.6; la secretaría consolida al MinSalud hasta el 31 de marzo)', per: 'Anual', aplica: 'SI', resp: 'Gerencia', gen: 'residuos',
      sancion: 'Medidas sanitarias de la secretaría (Ley 9/1979) y ambientales (Ley 1333/2009).', ultimo: 'Informe de 2025: enviado, confirmado por Edwin el 22-dic-2026 sin número de radicado.',
      periodos: [P('2026', 'Informe del año 2026', '2027-01-29')],
      pasos: ['La norma no le pone fecha al generador; la DTSC la fija. El 360 usa el 29-ene-2027 (último día hábil de enero) como fecha prudente.', 'Arme el informe con el formato 5.6 desde Obligatorios › PGIRASA (capacitaciones, accidentes, contingencias, auditoría interna y pesajes).', 'Envíelo a la DTSC por el canal que indique y adjunte aquí el recibido.'] },
    { id: 'RESPEL_IDEAM', ico: '🛢️', nom: 'Registro de generadores de residuos peligrosos (RESPEL) · actualización anual', ent: 'Corpocaldas / IDEAM', plat: 'Subsistema RESPEL (IDEAM)', norma: 'Res. 1362/2007 (Decreto 1076/2015, art. 2.2.6.1.6.2); Res. 591/2024 num. 4.1.1.3.1.3', per: 'Anual (a más tardar el 31 de marzo)', aplica: 'CONFIRMAR', resp: 'Gerencia',
      sancion: 'Proceso sancionatorio ambiental (Ley 1333/2009).', periodos: [P('2026', 'Información del año 2026', '2027-03-31')],
      pasos: ['Con los pesajes del PGIRASA, saque el promedio de residuos peligrosos de los últimos 6 meses.', 'Si es de 10 kg/mes o más, la IPS debe estar inscrita en el RESPEL y actualizar cada año antes del 31 de marzo.', 'Confirme con Corpocaldas si AMI está inscrita; adjunte aquí la constancia.'] },
    { id: 'SGSST_MINTRABAJO', ico: '👷', nom: 'SG-SST · autoevaluación de estándares mínimos 2026, plan de mejoramiento y plan anual 2027', ent: 'Ministerio del Trabajo', plat: 'Aplicativo del Fondo de Riesgos Laborales', norma: 'Res. 0312/2019 (art. 27 y 28); el plazo de registro lo fija cada año una circular (en 2026: 31-jul, Circular 0027/2026)', per: 'Anual', aplica: 'SI', resp: 'Julieth (responsable SG-SST) y gerencia', gen: 'sgsst',
      sancion: 'Multas del Ministerio del Trabajo (Ley 1562/2012, art. 13: hasta 500 SMMLV) y del Decreto 1072/2015.', ultimo: 'Los reportes de marzo de 2025 y marzo de 2026 los hizo Helida (soportes fuera del 360).',
      periodos: [P('2026-AUTO', 'Autoevaluación de 2026 y plan anual de trabajo 2027 (diciembre)', '2026-12-31'), P('2026-REG', 'Registro en el aplicativo (fecha prudente hasta que salga la circular de 2027)', '2027-03-31')],
      pasos: ['En diciembre se hace la autoevaluación del año con la tabla de estándares mínimos y se arma el plan de trabajo del año siguiente.', 'Ábralo en SG-SST AMI SALUD del 360.', 'Registre la autoevaluación y el plan de mejoramiento en el aplicativo del Fondo de Riesgos Laborales cuando el Ministerio abra el plazo de 2027.', 'Adjunte el certificado del registro.'] },
    { id: 'AUTOEVAL', ico: '🏥', nom: 'Autoevaluación de habilitación en el REPS (renovación de la inscripción)', ent: 'Secretaría de Salud de Caldas (DTSC)', plat: 'REPS', norma: 'Res. 3100/2019, art. 5; Res. 2313/2026 (amplía 6 meses el plazo a los prestadores de Caldas, hasta cerca del 7-abr-2027)', per: 'Anual', aplica: 'SI', resp: 'Gerencia (Calidad)', gen: 'scal',
      sancion: 'Si no se hace, la inscripción pierde vigencia y los servicios no pueden prestarse; medidas sanitarias (Ley 9/1979).',
      periodos: [P('2027', 'Autoevaluación 2027 (habilitación vigente hasta el 31-ago-2027)', '2027-04-07')],
      pasos: ['Revise criterio por criterio en Sistema de calidad (Res. 3100).', 'Declare la autoevaluación en el REPS con el usuario de gerencia.', 'Descargue el certificado de la autoevaluación y adjúntelo aquí.'] },
    { id: 'FT001_SUPERSALUD', ico: '🏛️', nom: 'Supersalud · información financiera FT001 (corte semestral)', ent: 'Superintendencia Nacional de Salud', plat: 'nRVCC (Supersalud)', norma: 'Circular Externa 2024151000000007-5 de 2024: IPS de los grupos C2, D1, D2 y D3, semestral (cortes 30-jun y 31-dic; plazo 20-jul y 20-feb)', per: 'Semestral', aplica: 'CONFIRMAR', resp: 'Contador y gerencia',
      sancion: 'Supersalud (Ley 1438/2011 art. 130 y 131, mod. Ley 1949/2019).',
      periodos: [P('2026-S2', 'Corte 31-dic-2026', '2027-02-20'), P('2027-S1', 'Corte 30-jun-2027', '2027-07-20')],
      pasos: ['Confirmar con la Supersalud (o con el usuario de la IPS en nRVCC) en qué grupo está AMI SALUD y si debe reportar.', 'Si aplica, el contador arma el FT001 con los estados financieros del corte y lo carga en nRVCC.', 'Adjunte el certificado de recibo.'] },
    { id: 'CARTERA030', ico: '📒', nom: 'Reporte de cartera con EPS y entidades (Circular 030 de 2013)', ent: 'MinSalud y Supersalud', plat: 'PISIS (SISPRO)', norma: 'Circular Conjunta 030/2013, con el ajuste transitorio de la Circular Conjunta 034/2026 (Anexos 1 y 2 a más tardar el 30-abr-2027)', per: 'Trimestral (2027: primer corte el 30-abr)', aplica: 'CONFIRMAR', resp: 'Contador',
      sancion: 'Supersalud.', periodos: [P('2027-T1', 'Facturación jul-dic 2026 y ene-mar 2027, con corte 31-mar-2027', '2027-04-30')],
      pasos: ['Aplica si AMI tiene cartera con EPS, entidades territoriales o el FOMAG (hay cuentas viejas del FOMAG por cobrar).', 'Confirmar con la mesa de PISIS si la cartera del FOMAG entra.', 'Si aplica, el contador arma los anexos 1 y 2 y se cargan en PISIS con el token.'] },
    { id: 'RES4505', ico: '🩸', nom: 'Protección específica y detección temprana (Res. 4505/2012 mod. Res. 202/2021)', ent: 'Ministerio de Salud (vía la EPS de cada paciente)', plat: 'PISIS (la reporta la EAPB)', norma: 'Res. 202/2021: trimestral, del 18 al 25 del segundo mes después del trimestre', per: 'Trimestral', aplica: 'CONFIRMAR', resp: 'Gerencia (Calidad)',
      sancion: 'Supersalud.', periodos: [P('2026-T4', 'Octubre a diciembre de 2026', '2027-02-25', '2027-02-18'), P('2027-T1', 'Enero a marzo de 2027', '2027-05-25', '2027-05-18'), P('2027-T2', 'Abril a junio de 2027', '2027-08-25', '2027-08-18'), P('2027-T3', 'Julio a septiembre de 2027', '2027-11-25', '2027-11-18')],
      pasos: ['La IPS le entrega la información a la EPS con la que tiene contrato y la EPS la carga en PISIS. AMI no tiene contratos con EPS: hoy no hay a quién entregarla.', 'Las citologías y controles a particulares son actividades de detección temprana: falta que la mesa de PISIS diga si la IPS debe reportarlas directamente.', 'Si contestan que sí, el 360 arma el archivo con las citologías del trimestre.'] },
    { id: 'SISDIS_AMI', ico: '🩹', nom: 'SISDIS / SIDIS · precios de dispositivos médicos', ent: 'Comisión Nacional de Precios (MinSalud)', plat: 'PISIS (SISPRO)', norma: 'Circular 23/2026 de la CNPMDM (SIDIS)', per: 'Por confirmar', aplica: 'CONFIRMAR', resp: 'Gerencia', sancion: 'SIC (art. 132 Ley 1438/2011).', periodos: [],
      pasos: ['Revisar con la Circular 23/2026 si los dispositivos que compra o vende AMI tienen precio vigilado.', 'Si aplica, se carga en el calendario con sus fechas.'] },
    { id: 'RNBD_SIC', ico: '🔒', nom: 'Registro Nacional de Bases de Datos (RNBD) ante la SIC', ent: 'Superintendencia de Industria y Comercio', plat: 'RNBD (SIC)', norma: 'Ley 1581/2012; Decreto 1074/2015 (DUR, incluye el Decreto 090/2018): solo sociedades con activos totales de más de 100.000 UVT', per: 'Inscripción y actualización anual', aplica: 'NO', resp: 'Contador y gerencia', sancion: 'SIC (Ley 1581/2012, art. 23).', periodos: [],
      pasos: ['Con el balance de 2026, el contador confirma que los activos totales están por debajo de 100.000 UVT. Si es así, no hay que inscribir.', 'Igual hay que tener política de tratamiento de datos y autorizaciones (eso no se reporta).'] },
    { id: 'CONTROL_ESPECIAL_FRE', ico: '⚖️', nom: 'Medicamentos de control especial · informe mensual al Fondo Rotatorio de Caldas', ent: 'Fondo Rotatorio de Estupefacientes de Caldas', plat: 'Correo (Anexo de la Res. 1478/2006)', norma: 'Res. 1478/2006', per: 'Mensual (primeros 10 días)', aplica: 'NO', resp: 'Regente de farmacia', sancion: 'Fondo Nacional de Estupefacientes / secretaría.', periodos: [],
      pasos: ['Hoy no aplica: el contrato de control especial está suspendido y no se dispensa. Si se reactiva, activar este reporte.'] },
    { id: 'RETHUS', ico: '🪪', nom: 'RETHUS · verificar que todo el talento humano en salud esté inscrito', ent: 'Ministerio de Salud', plat: 'ReTHUS (consulta pública)', norma: 'Ley 1164/2007; Res. 3100/2019 (estándar de talento humano)', per: 'Cada vez que se vincule a alguien', aplica: 'EVENTO', resp: 'Gerencia', sancion: 'Hallazgo en la visita de habilitación.', periodos: [],
      pasos: ['No es un reporte: la IPS consulta el ReTHUS antes de contratar y guarda el pantallazo en la hoja de vida.'] },
    { id: 'NOVEDADES_REPS', ico: '🔁', nom: 'Novedades en el REPS (abrir o cerrar servicios, cambios de datos)', ent: 'Secretaría de Salud de Caldas', plat: 'REPS', norma: 'Res. 3100/2019', per: 'Cada vez que ocurra', aplica: 'EVENTO', resp: 'Gerencia', sancion: 'Medidas sanitarias.', periodos: [], pasos: ['Antes de abrir o cerrar un servicio, o al cambiar un dato del prestador, se reporta la novedad en el REPS.'] },
    { id: 'DIAN_RTE', ico: '🧮', nom: 'DIAN · retención en la fuente mensual (recordatorio para el contador)', ent: 'DIAN', plat: 'MUISCA', norma: 'Decreto 2229/2023 (plazos permanentes en días hábiles): NIT terminado en 5 → 11.º día hábil del mes', per: 'Mensual', aplica: 'CONTADOR', resp: 'Contador', sancion: 'Sanción por extemporaneidad (Estatuto Tributario art. 641) e intereses.',
      periodos: [P('2026-12', 'Retención de diciembre de 2026', '2027-01-19')], pasos: ['El 360 solo recuerda; la fecha exacta la confirma el contador con el calendario de la DIAN.'] },
    { id: 'DIAN_RENTA', ico: '🧮', nom: 'DIAN · renta 2026 de la sociedad (dos cuotas) e información exógena', ent: 'DIAN', plat: 'MUISCA', norma: 'Decreto 2229/2023: renta de personas jurídicas, 1.ª cuota en mayo y 2.ª en julio, 11.º día hábil para el dígito 5. Exógena: según la resolución anual de la DIAN', per: 'Anual', aplica: 'CONTADOR', resp: 'Contador', sancion: 'Estatuto Tributario art. 641, 642 y 651.',
      periodos: [P('2026-R1', 'Renta 2026 · declaración y 1.ª cuota', '2027-05-18'), P('2026-R2', 'Renta 2026 · 2.ª cuota', '2027-07-16')], pasos: ['Fechas calculadas con el Decreto 2229/2023 (festivos de 2027 incluidos); el contador las confirma.', 'La exógena 2026 va según la resolución de la DIAN (abril-mayo de 2027).'] },
    { id: 'ICA_ANSERMA', ico: '🧮', nom: 'Industria y comercio (ICA) Anserma · declaración anual', ent: 'Alcaldía de Anserma (Hacienda)', plat: 'Secretaría de Hacienda municipal', norma: 'Estatuto tributario municipal de Anserma', per: 'Anual', aplica: 'CONTADOR', resp: 'Contador', sancion: 'Sanciones del estatuto municipal.', periodos: [],
      pasos: ['La fecha la fija el municipio: el contador la confirma y se carga aquí.'] }
  ];
  const CATID = {}; CAT.forEach(c => CATID[c.id] = c);
  const TXT_APLICA = { SI: 'Aplica', CONFIRMAR: 'Por confirmar', NO: 'Hoy no aplica', CONTADOR: 'Recordatorio (contador)', EVENTO: 'Cuando ocurra' };

  /* ───────── Datos ───────── */
  const S = { sop: [], obc: [], obIds: new Set(), t: 0, filtro: 'PEND', mes: null };
  async function cargar(forzar) {
    if (!forzar && Date.now() - S.t < 60000) return;
    const [a, b, c] = await Promise.all([
      sb.from('rep_soportes').select('*').order('creado', { ascending: false }).limit(2000),
      sb.from('obligaciones_cumplidas').select('obligacion,periodo,fecha,registro,evidencia').limit(2000),
      sb.from('obligaciones').select('id').limit(500)]);
    S.sop = a.error ? [] : a.data || []; S.obc = b.error ? [] : b.data || []; S.obIds = new Set(((c.data) || []).map(x => x.id)); S.t = Date.now();
  }
  const soporte = (id, p) => S.sop.find(s => s.obligacion === id && s.periodo === p) || null;
  const cumplida = (id, p) => S.obc.find(s => s.obligacion === id && s.periodo === p) || null;
  /* SIVIGILA: un soporte por semana; los soportes de RES256 que ya existen en obligaciones_cumplidas también cuentan */
  function estado(c, x) {
    const s = soporte(c.id, x.p), k = cumplida(c.id, x.p);
    if (s || k) return { k: 'OK', col: '#12936f', t: '✔ Enviado', s, kc: k };
    if (c.aplica === 'NO') return { k: 'NA', col: '#a3aca8', t: 'No aplica' };
    const d = dias(x.vence);
    if (d == null) return { k: 'SF', col: '#d39a12', t: 'Sin fecha' };
    if (d < 0) return { k: 'VENC', col: '#cf4a43', t: 'Vencido hace ' + (-d) + ' d · sin soporte' };
    if (d === 0) return { k: 'HOY', col: '#cf4a43', t: 'Vence hoy' };
    if (d <= 3) return { k: 'R3', col: '#cf4a43', t: 'Faltan ' + d + ' d' };
    if (d <= 10) return { k: 'A10', col: '#e07b16', t: 'Faltan ' + d + ' d' };
    if (d <= 15) return { k: 'A15', col: '#d39a12', t: 'Faltan ' + d + ' d' };
    return { k: 'OKF', col: '#5d8a7e', t: 'Faltan ' + d + ' d' };
  }
  /* todas las filas (reporte × periodo) */
  function filas() {
    const L = []; CAT.forEach(c => (c.periodos || []).forEach(x => L.push({ c, x, e: estado(c, x) })));
    return L.sort((a, b) => String(a.x.vence).localeCompare(String(b.x.vence)));
  }
  const pendiente = r => ['OK', 'NA'].indexOf(r.e.k) < 0 && r.c.aplica !== 'NO';
  /* alertas para Centro de mando, Mi espacio y Agentes: vencidos sin soporte + los que entran en 15, 10 y 3 días */
  function alertas() {
    const L = filas().filter(pendiente), out = [];
    L.forEach(r => { const d = dias(r.x.vence); if (d == null) return;
      if (d < 0 && d >= -120) out.push({ n: 'ROJO', d, r, t: r.c.nom + ' · ' + r.x.txt + ': venció el ' + fc(r.x.vence) + ' y no tiene soporte de envío' });
      else if (d >= 0 && d <= 15) { const umbral = AVISOS.filter(a => d <= a).pop(); out.push({ n: d <= 3 ? 'ROJO' : d <= 10 ? 'NARANJA' : 'AMARILLO', d, r, umbral, t: r.c.nom + ' · ' + r.x.txt + ': vence el ' + fc(r.x.vence) + (d === 0 ? ' (hoy)' : ' (faltan ' + d + ' d)') }); } });
    /* SIVIGILA semanal: solo la semana en curso o la vencida más reciente, para no llenar la lista */
    const siv = out.filter(a => a.r.c.id === 'SIVIGILA_SEM'), resto = out.filter(a => a.r.c.id !== 'SIVIGILA_SEM');
    const sv = siv.filter(a => a.d < 0).sort((a, b) => b.d - a.d)[0], sp = siv.filter(a => a.d >= 0).sort((a, b) => a.d - b.d)[0];
    if (sv) resto.push(Object.assign({}, sv, { t: 'SIVIGILA: ' + siv.filter(a => a.d < 0).length + ' semana(s) sin soporte de notificación (la última venció el ' + fc(sv.r.x.vence) + ')' }));
    if (sp && sp.d <= 3) resto.push(sp);
    return resto.sort((a, b) => a.d - b.d);
  }
  window.roAlertas = async function () { await cargar(); return alertas(); };

  /* ───────── Estilos (los del Centro de mando, en su propia ventana) ───────── */
  function css() {
    if ($('roCss')) return; const s = document.createElement('style'); s.id = 'roCss';
    s.textContent = '#roDlg{--ink:#16302a;--mut:#5d6a65;--line:#e5e7e3;--bg:#f2f4f2;--acc:#0f6f5c;position:fixed;inset:0;background:rgba(8,28,23,.72);backdrop-filter:blur(4px);z-index:96;overflow:auto;padding:14px;color:var(--ink)}' +
      '#roDlg .ro-w{max-width:1180px;margin:0 auto;background:var(--bg);border-radius:22px;padding:0 0 26px;min-height:calc(100vh - 28px);box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden}' +
      '.ro-top{color:#fff;padding:20px 26px 18px;background:radial-gradient(700px 260px at 92% -40%,rgba(255,255,255,.16),transparent 65%),linear-gradient(118deg,#0a3a31 0%,#0d5a4b 48%,#0f6f5c 100%)}' +
      '.ro-hd{display:flex;align-items:center;gap:14px;justify-content:space-between;flex-wrap:wrap}.ro-top h2{margin:2px 0;font-size:24px;font-weight:750;letter-spacing:-.3px}.ro-top small{color:#d6efe7;font-size:13px}' +
      '.ro-bt{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:13.5px;font-weight:650;cursor:pointer;text-decoration:none}.ro-bt.pri{background:#fff;color:#0d5a4b}' +
      '.ro-kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:16px}.ro-kpi div{background:rgba(255,255,255,.12);border-radius:14px;padding:10px 12px}.ro-kpi b{display:block;font-size:26px;line-height:1.1}.ro-kpi span{font-size:12.5px;color:#d6efe7}' +
      '#roCu{padding:18px 26px 0}.ro-c{background:#fff;border:1px solid var(--line);border-radius:18px;padding:16px 18px;margin-bottom:16px;box-shadow:0 1px 2px rgba(22,48,42,.04),0 4px 14px rgba(22,48,42,.04)}' +
      '.ro-c h3{margin:0 0 10px;font-size:16px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.ro-ch{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.ro-ch button{border:1px solid #cfe0da;background:#fff;border-radius:999px;padding:6px 12px;font-size:13px;cursor:pointer}.ro-ch button.on{background:#0f6f5c;color:#fff;border-color:#0f6f5c}' +
      '.ro-mes{margin:14px 0 6px;font-size:14px;font-weight:750;color:#0d5a4b;text-transform:uppercase;letter-spacing:.4px}' +
      '.ro-f{display:flex;gap:12px;align-items:center;border:1px solid #eef0ee;border-left:6px solid var(--s);border-radius:12px;padding:10px 12px;margin:6px 0;background:#fff;cursor:pointer}.ro-f:hover{background:#f8fbfa}' +
      '.ro-f .i{font-size:22px}.ro-f .q{flex:1;min-width:0}.ro-f b{font-size:14.5px}.ro-f small{display:block;color:var(--mut);font-size:12.5px;line-height:1.45}' +
      '.ro-p{display:inline-block;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;color:#fff;background:var(--s);white-space:nowrap}' +
      '.ro-tag{display:inline-block;border-radius:999px;padding:1px 8px;font-size:11.5px;font-weight:700;background:#eef1ef;color:#55615c;margin-left:6px}.ro-tag.c{background:#efe9fb;color:#5b3fa3}.ro-tag.n{background:#eee;color:#777}' +
      '.ro-al{border-radius:12px;padding:9px 12px;margin:6px 0;font-size:14px}.ro-al.ROJO{background:#fbe8e6;color:#8f2418}.ro-al.NARANJA{background:#fdeedd;color:#86430a}.ro-al.AMARILLO{background:#fcf1d8;color:#6e4a00}.ro-al.ok{background:#e5f3ee;color:#0b6b52}' +
      '#roFi{position:fixed;inset:0;background:#05221ccc;z-index:98;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:12px}#roFi .ro-c{max-width:760px;width:100%;margin:8px 0 40px}' +
      '#roFi ol{padding-left:20px;line-height:1.55;font-size:14px}#roFi .ro-res{background:#f6f8f7;border:1px solid #e4ebe8;border-radius:12px;padding:10px 12px;margin:10px 0;font-size:13.5px}' +
      '#roFi .btn{margin:4px 6px 4px 0}#roFi label{display:block;font-size:12.5px;font-weight:700;color:#5d6a65;margin-top:8px}#roFi input,#roFi textarea{width:100%;box-sizing:border-box}' +
      '.ro-mi{border-left:6px solid var(--s,#0f6f5c)}' +
      '@media(max-width:700px){#roDlg{padding:0}#roDlg .ro-w{border-radius:0}.ro-kpi{grid-template-columns:repeat(2,1fr)}#roCu{padding:14px 10px 0}.ro-top{padding:16px}}';
    document.head.appendChild(s);
  }

  /* ───────── Pantalla principal ───────── */
  const escK = ev => { if (ev.key === 'Escape' && !$('roFi')) cerrar(); };
  function cerrar() { const d = $('roDlg'); if (d) d.remove(); document.removeEventListener('keydown', escK); }
  window.roAbrir = async function (idFoco) {
    if (!puede()) return T('Los reportes obligatorios son de gerencia y calidad.');
    css(); let d = $('roDlg');
    if (!d) { d = document.createElement('div'); d.id = 'roDlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Reportes obligatorios'); document.body.appendChild(d); document.addEventListener('keydown', escK); }
    d.innerHTML = '<div class="ro-w"><div class="ro-top"><div class="ro-hd"><div><small>AMI SALUD 360 · Agente de reportes</small><h2>📑 Reportes obligatorios</h2><small>Lo que AMI SALUD I.P.S. S.A.S. tiene que reportar, cuándo vence y su soporte. Avisa a los 15, 10 y 3 días.</small></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="ro-bt pri" href="https://web.sispro.gov.co/" target="_blank" rel="noopener">🏛️ SISPRO / PISIS</a><button class="ro-bt" id="roAc">↻ Actualizar</button><button class="ro-bt" id="roX">✖ Cerrar</button></div></div><div class="ro-kpi" id="roK"></div></div><div id="roCu"><p class="muted">Cargando…</p></div></div>';
    $('roX').onclick = cerrar; $('roAc').onclick = () => { S.t = 0; window.roAbrir(); };
    try { await cargar(); } catch (x) { $('roCu').innerHTML = '<div class="ro-al ROJO">No se pudieron leer los soportes: ' + E(err(x)) + '</div>'; return; }
    pintar(); if (idFoco && CATID[idFoco]) ficha(idFoco);
  };
  function pintar() {
    const F = filas(), Y = '2027', pend = F.filter(pendiente), venc = pend.filter(r => r.e.k === 'VENC'), q15 = pend.filter(r => { const d = dias(r.x.vence); return d >= 0 && d <= 15; });
    const anio = F.filter(r => String(r.x.vence).slice(0, 4) === Y && r.c.aplica !== 'NO' && r.c.id !== 'SIVIGILA_SEM'), okA = anio.filter(r => r.e.k === 'OK').length;
    $('roK').innerHTML = [[venc.length, 'Vencidos sin soporte'], [q15.length, 'Vencen en 15 días'], [okA + ' / ' + anio.length, 'Enviados de ' + Y + ' (sin SIVIGILA)'], [CAT.filter(c => c.aplica === 'CONFIRMAR').length, 'Por confirmar con la entidad']].map(k => '<div><b>' + k[0] + '</b><span>' + k[1] + '</span></div>').join('');
    const al = alertas();
    let L = F; const fl = S.filtro;
    if (fl === 'PEND') L = F.filter(r => pendiente(r) && (r.c.id !== 'SIVIGILA_SEM' || Math.abs(dias(r.x.vence)) <= 7));
    else if (fl === 'OK') L = F.filter(r => r.e.k === 'OK');
    else if (fl === 'CONF') L = F.filter(r => r.c.aplica === 'CONFIRMAR');
    else L = F.filter(r => r.c.id !== 'SIVIGILA_SEM' || Math.abs(dias(r.x.vence)) <= 7);
    const meses = {}; L.forEach(r => { const k = String(r.x.vence).slice(0, 7); (meses[k] = meses[k] || []).push(r); });
    $('roCu').innerHTML =
      '<div class="ro-c"><h3>🚦 Lo urgente</h3>' + (al.length ? al.slice(0, 14).map(a => '<div class="ro-al ' + a.n + '" data-ro="' + E(a.r.c.id) + '" style="cursor:pointer">' + (a.n === 'ROJO' ? '⛔ ' : '⚠️ ') + E(a.t) + '</div>').join('') : '<div class="ro-al ok">✔ No hay reportes vencidos ni por vencer en los próximos 15 días.</div>') +
      '<p class="muted" style="margin:8px 0 0;font-size:12.5px">Los avisos salen a los 15, 10 y 3 días antes de cada fecha límite. Si se vence sin soporte de envío, queda en rojo hasta que se adjunte el radicado. El envío final lo hace gerencia en PISIS Cliente Neo con el token: el 360 no envía nada a ninguna entidad.</p></div>' +
      '<div class="ro-c"><h3>📅 Calendario por mes<span class="ro-ch" style="margin:0">' + [['PEND', 'Pendientes'], ['TODOS', 'Todos'], ['OK', 'Enviados'], ['CONF', 'Por confirmar']].map(b => '<button data-rf="' + b[0] + '"' + (fl === b[0] ? ' class="on"' : '') + '>' + b[1] + '</button>').join('') + '<button data-cat>📚 Todos los reportes</button></span></h3>' +
      (Object.keys(meses).length ? Object.keys(meses).sort().map(k => { const [y, m] = k.split('-'); return '<div class="ro-mes">' + MESES[+m - 1] + ' ' + y + '</div>' + meses[k].map(fila).join(''); }).join('') : '<p class="muted">Nada en este filtro.</p>') +
      '<p class="muted" style="font-size:12.5px;margin-top:10px">SIVIGILA es semanal: aquí sale solo la semana más cercana. Los reportes «cuando ocurra» (REPS, RETHUS) y los que hoy no aplican están en «Todos los reportes».</p></div>';
    $('roCu').querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { S.filtro = b.dataset.rf; pintar(); });
    $('roCu').querySelector('[data-cat]').onclick = catalogo;
    $('roCu').querySelectorAll('[data-ro]').forEach(b => b.onclick = () => ficha(b.dataset.ro, b.dataset.p));
  }
  function fila(r) {
    const c = r.c, x = r.x, e = r.e;
    return '<div class="ro-f" style="--s:' + e.col + '" data-ro="' + E(c.id) + '" data-p="' + E(x.p) + '"><span class="i">' + c.ico + '</span><span class="q"><b>' + E(c.nom) + '</b>' + (c.aplica !== 'SI' ? '<span class="ro-tag ' + (c.aplica === 'CONFIRMAR' ? 'c' : 'n') + '">' + E(TXT_APLICA[c.aplica]) + '</span>' : '') +
      '<small>' + E(x.txt) + ' · límite <b>' + fch(x.vence) + '</b>' + (x.desde ? ' (se puede enviar desde el ' + fc(x.desde) + ')' : '') + ' · ' + E(c.plat) + ' · 👤 ' + E(c.resp) + '</small>' +
      (e.s ? '<small>✔ Radicado ' + E(e.s.radicado || '—') + ' · ' + fc(e.s.fecha_envio) + '</small>' : e.kc ? '<small>✔ ' + E(String(e.kc.registro || 'Cumplido').slice(0, 110)) + '</small>' : '') + '</span><span class="ro-p">' + E(e.t) + '</span></div>';
  }
  function catalogo() {
    const G = [['SI', 'Aplican'], ['CONFIRMAR', 'Por confirmar con la entidad'], ['CONTADOR', 'Recordatorios para el contador'], ['EVENTO', 'Cuando ocurra'], ['NO', 'Hoy no aplican']];
    $('roCu').innerHTML = '<div class="ro-c"><h3>📚 Todos los reportes (' + CAT.length + ')<button class="btn sec peq" data-vol>⬅ Calendario</button></h3>' + G.map(g => { const L = CAT.filter(c => c.aplica === g[0]); return L.length ? '<div class="ro-mes">' + g[1] + ' (' + L.length + ')</div>' + L.map(c => { const prox = (c.periodos || []).map(x => ({ x, e: estado(c, x) })).filter(z => z.e.k !== 'OK' && z.e.k !== 'NA').sort((a, b) => String(a.x.vence).localeCompare(String(b.x.vence)))[0];
      return '<div class="ro-f" style="--s:' + (prox ? prox.e.col : '#12936f') + '" data-ro="' + E(c.id) + '"><span class="i">' + c.ico + '</span><span class="q"><b>' + E(c.nom) + '</b><small>' + E(c.norma) + '</small><small>🏛 ' + E(c.ent) + ' · ' + E(c.plat) + ' · ' + E(c.per) + '</small></span>' + (prox ? '<span class="ro-p">' + fc(prox.x.vence) + '</span>' : '') + '</div>'; }).join('') : ''; }).join('') + '</div>';
    $('roCu').querySelector('[data-vol]').onclick = pintar;
    $('roCu').querySelectorAll('[data-ro]').forEach(b => b.onclick = () => ficha(b.dataset.ro));
  }

  /* ───────── Ficha de un reporte ───────── */
  function ficha(id, pSel) {
    const c = CATID[id]; if (!c) return;
    const per = c.periodos || [], sel = pSel || ((per.map(x => ({ x, e: estado(c, x) })).filter(z => z.e.k !== 'OK').sort((a, b) => String(a.x.vence).localeCompare(String(b.x.vence)))[0] || {}).x || {}).p || (per[0] || {}).p;
    let f = $('roFi'); if (f) f.remove(); f = document.createElement('div'); f.id = 'roFi'; document.body.appendChild(f); f.onclick = ev => { if (ev.target === f) f.remove(); };
    const x = per.find(z => z.p === sel), e = x ? estado(c, x) : null;
    const wa = x ? 'https://wa.me/?text=' + encodeURIComponent('📑 Recordatorio AMI SALUD: ' + c.nom + ' · ' + x.txt + '. Fecha límite: ' + fch(x.vence) + '. Plataforma: ' + c.plat + '. Responsable: ' + c.resp + '.') : '';
    f.innerHTML = '<div class="ro-c"><h3><span>' + c.ico + ' ' + E(c.nom) + '</span><button class="btn sec peq" data-x>✖</button></h3>' +
      '<p style="margin:0 0 6px;font-size:13.5px"><b>Norma:</b> ' + E(c.norma) + '<br><b>Entidad:</b> ' + E(c.ent) + ' · <b>Plataforma:</b> ' + E(c.plat) + '<br><b>Periodicidad:</b> ' + E(c.per) + ' · <b>Responsable:</b> ' + E(c.resp) + '<br><b>¿Aplica?</b> ' + E(TXT_APLICA[c.aplica]) + '</p>' +
      '<p style="margin:0 0 6px;font-size:13.5px"><b>Si no se reporta:</b> ' + E(c.sancion) + '</p>' + (c.ultimo ? '<div class="ro-res">🗂 ' + E(c.ultimo) + '</div>' : '') +
      (per.length ? '<label>Periodo</label><div class="ro-ch">' + per.filter(z => c.id !== 'SIVIGILA_SEM' || Math.abs(dias(z.vence)) <= 21).map(z => { const ez = estado(c, z); return '<button data-per="' + E(z.p) + '"' + (z.p === sel ? ' class="on"' : '') + ' style="border-left:5px solid ' + ez.col + '">' + E(z.p) + ' · ' + fc(z.vence) + '</button>'; }).join('') + '</div>' : '') +
      (x ? '<div class="ro-res"><b>' + E(x.txt) + '</b> · fecha límite <b>' + fch(x.vence) + '</b> · <span class="ro-p" style="--s:' + e.col + '">' + E(e.t) + '</span>' + (e.s ? '<br>✔ Radicado ' + E(e.s.radicado || '—') + ' del ' + fch(e.s.fecha_envio) + (e.s.enlace ? ' · <a href="' + E(e.s.enlace) + '" target="_blank" rel="noopener">enlace</a>' : '') : '') + '</div>' : '') +
      '<h4 style="margin:12px 0 4px">Pasos</h4><ol>' + (c.pasos || []).map(p => '<li>' + E(p) + '</li>').join('') + '</ol>' +
      '<div id="roGen"></div>' +
      '<div style="margin-top:8px">' + (c.gen && x ? '<button class="btn" data-prep>⚙️ Preparar</button>' : '') + (x && puede() ? '<button class="btn sec" data-rad>📎 ' + (e && e.s ? 'Cambiar el soporte' : 'Adjuntar radicado o certificado') + '</button>' : '') + (wa ? '<a class="btn sec" href="' + wa + '" target="_blank" rel="noopener">📲 Recordármelo por WhatsApp</a>' : '') + '</div></div>';
    f.querySelector('[data-x]').onclick = () => f.remove();
    f.querySelectorAll('[data-per]').forEach(b => b.onclick = () => ficha(id, b.dataset.per));
    const pr = f.querySelector('[data-prep]'); if (pr) pr.onclick = () => preparar(c, x, $('roGen'));
    const rd = f.querySelector('[data-rad]'); if (rd) rd.onclick = () => radicar(c, x);
  }

  /* ───────── Soporte (radicado / certificado de recibo) ───────── */
  function radicar(c, x) {
    const ya = soporte(c.id, x.p) || {}, box = $('roGen');
    box.innerHTML = '<div class="ro-res"><b>Soporte del envío · ' + E(x.p) + '</b>' +
      '<label>¿Qué día se envió o se radicó?</label><input type="date" id="roF1" value="' + E(ya.fecha_envio || hoy()) + '">' +
      '<label>Número de radicado, GUID de PISIS o «correo del …»</label><input id="roF2" value="' + E(ya.radicado || '') + '">' +
      '<label>¿Quién lo hizo?</label><input id="roF3" value="' + E(ya.responsable || c.resp) + '">' +
      '<label>Enlace al soporte en el Drive (opcional, https://…)</label><input id="roF4" value="' + E(ya.enlace || '') + '">' +
      '<label>Nota</label><textarea id="roF5" rows="2">' + E(ya.nota || '') + '</textarea>' +
      '<label>Archivo (PDF o pantallazo del correo de recibo)</label><input type="file" id="roF6" accept="image/*,application/pdf">' + (ya.archivo_ruta ? '<small>Ya hay un archivo guardado; si sube otro, lo reemplaza.</small>' : '') +
      '<div style="margin-top:8px"><button class="btn" id="roFOk">✔ Guardar soporte</button></div></div>';
    $('roFOk').onclick = async () => {
      const v = { fecha_envio: $('roF1').value || null, radicado: $('roF2').value.trim() || null, responsable: $('roF3').value.trim() || null, enlace: $('roF4').value.trim() || null, nota: $('roF5').value.trim() || null };
      if (!v.fecha_envio) return T('Falta la fecha de envío.');
      if (!v.radicado && !$('roF6').files[0] && !ya.archivo_ruta && !/^https:\/\//.test(v.enlace || '')) return T('Ponga el radicado, el enlace o suba el archivo de recibo: sin soporte no queda cumplido.');
      if (v.enlace && !/^https:\/\//.test(v.enlace)) return T('El enlace debe empezar por https://');
      $('roFOk').disabled = true;
      try {
        let ruta = ya.archivo_ruta || null; const fl = $('roF6').files[0];
        if (fl) { if (fl.size > 15e6) throw new Error('El archivo pesa más de 15 MB'); ruta = 'OBLIG/REP/' + c.id + '/' + Date.now() + '_' + fl.name.replace(/[^\w.\-]+/g, '_').slice(-80); const up = await sb.storage.from('calidad').upload(ruta, fl, { contentType: fl.type || 'application/octet-stream' }); if (up.error) throw up.error; }
        const fila = Object.assign({ obligacion: c.id, periodo: x.p, vence: x.vence, archivo_ruta: ruta, q_tarea_ref: 'REP-' + c.id + '-' + x.p, por: quien(), actualizado: new Date().toISOString() }, v);
        const r = ya.id ? await sb.from('rep_soportes').update(fila).eq('id', ya.id).select().single() : await sb.from('rep_soportes').insert(fila).select().single();
        if (r.error) throw r.error;
        if (S.obIds.has(c.id) && !cumplida(c.id, x.p)) { const k = await sb.from('obligaciones_cumplidas').insert({ obligacion: c.id, periodo: x.p, fecha: v.fecha_envio, evidencia: /^https:/.test(v.enlace || '') ? v.enlace : null, registro: v.radicado || 'Soporte en Reportes obligatorios', nota: 'Reportes obligatorios · soporte #' + r.data.id, por: quien() }).select().single(); if (!k.error && k.data) await sb.from('rep_soportes').update({ cumplida_id: k.data.id }).eq('id', r.data.id); }
        try { await sb.from('q_tareas').update({ estado: 'CUMPLIDA', hecha_en: new Date().toISOString(), evidencia: 'Radicado ' + (v.radicado || '') + ' · ' + v.fecha_envio }).eq('ref', 'REP-' + c.id + '-' + x.p); } catch (z) {}
        T('✔ Soporte guardado: el reporte queda en verde'); S.t = 0; await cargar(true); if ($('roDlg')) pintar(); ficha(c.id, x.p); if (window.cmInvalidar) window.cmInvalidar();
      } catch (z) { $('roFOk').disabled = false; T('No se pudo guardar: ' + err(z), 7000); }
    };
  }

  /* ───────── Preparar (genera, valida y descarga) ───────── */
  function descargar(nombre, texto) {
    const bytes = new Uint8Array([...texto].map(ch => ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 63)); /* ANSI (latin-1) como pide PISIS */
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'text/plain' })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const lista = (t, L) => L.length ? '<b>' + t + '</b><ul style="margin:4px 0 8px;padding-left:18px">' + L.map(z => '<li>' + z + '</li>').join('') + '</ul>' : '';
  async function preparar(c, x, box) {
    box.innerHTML = '<div class="ro-res">Preparando…</div>';
    try {
      if (c.gen === 'res256') return await genRes256(x, box);
      if (c.gen === 'sismed') return await genSismed(x, box);
      if (c.gen === 'rips') { box.innerHTML = '<div class="ro-res">Abro el módulo RIPS: allí cada factura electrónica del mes tiene su JSON armado y validado con las reglas del Documento Técnico de la Res. 948/2026. Al terminar, vuelva aquí y adjunte el soporte de validación (CUV) del mes.</div>'; return setTimeout(() => { cerrar(); const f = $('roFi'); if (f) f.remove(); try { irA('rips'); } catch (z) {} }, 1200); }
      if (c.gen === 'sgsst') { box.innerHTML = '<div class="ro-res">Abro SG-SST AMI SALUD: allí están la tabla de estándares mínimos de la Res. 0312/2019 y el plan anual de trabajo.</div>'; return setTimeout(() => { cerrar(); const f = $('roFi'); if (f) f.remove(); try { irA('sgsst'); } catch (z) {} }, 1200); }
      if (c.gen === 'scal') { box.innerHTML = '<div class="ro-res">Abro Sistema de calidad (criterios de la Res. 3100/2019) para hacer la autoevaluación antes de declararla en el REPS.</div>'; return setTimeout(() => { cerrar(); const f = $('roFi'); if (f) f.remove(); try { irA('scal'); } catch (z) {} }, 1200); }
      if (c.gen === 'residuos') { box.innerHTML = '<div class="ro-res">Abro Obligatorios de la IPS › PGIRASA: allí están los pesajes, capacitaciones y la auditoría interna con los que se llena el formato 5.6 de la Res. 591/2024.</div>'; return setTimeout(() => { cerrar(); const f = $('roFi'); if (f) f.remove(); try { irA('oblig'); } catch (z) {} }, 1200); }
      if (c.gen === 'sivigila') { box.innerHTML = '<div class="ro-res"><b>Notificación de la semana</b><br>Revise las historias de la semana con diagnósticos de eventos de interés en salud pública (dengue, varicela, agresiones por animales, violencia, intoxicaciones, IRA grave, etc.). Si no hubo ninguno, haga la notificación negativa en SIVIGILA y adjunte el pantallazo aquí. Plataforma: <a href="https://portalsivigila.ins.gov.co/" target="_blank" rel="noopener">portal SIVIGILA del INS</a>.</div>'; return; }
      if (c.gen === 'cero') { const txt = 'Reporte ' + c.nom.split('·')[0].trim() + ' · ' + x.txt + '. AMI SALUD I.P.S. S.A.S., NIT 901.164.275-0, REPS 1704202639-01, Anserma (Caldas). En el periodo no se identificaron eventos ni incidentes para reportar (reporte en cero). Responsable: ' + c.resp + '.';
        box.innerHTML = '<div class="ro-res"><b>Texto del reporte en cero</b> (si no hubo eventos):<br><textarea rows="4" style="width:100%;margin-top:6px">' + E(txt) + '</textarea><button class="btn sec peq" id="roCp">📋 Copiar</button><br><small>Si hubo eventos, se reportan con el formato del INVIMA (los serios dentro de 72 horas).</small></div>';
        $('roCp').onclick = () => { try { navigator.clipboard.writeText(txt); T('Copiado'); } catch (z) {} }; return; }
      box.innerHTML = '<div class="ro-res">Este reporte no tiene archivo que armar desde el 360: siga los pasos.</div>';
    } catch (z) { box.innerHTML = '<div class="ro-al ROJO">No se pudo preparar: ' + E(err(z)) + '</div>'; }
  }
  const rangoTrim = p => { const m = String(p).match(/^(\d{4})-T([1-4])$/); if (!m) return null; const y = +m[1], q = +m[2]; return { y, q, ini: y + '-' + String(q * 3 - 2).padStart(2, '0') + '-01', fin: ultimoDia(y, q * 3) }; };

  /* Res. 256 · anexo técnico 2, mismo armado que el generador de «Cumplimiento normativo» (PISIS lo aceptó con 0 errores en 2026) */
  const TX = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ñÑ]/g, 'N').toUpperCase().replace(/[^A-Z0-9 \-.:]/g, ' ').replace(/\s+/g, ' ').trim();
  const DOC = s => String(s || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  const F10 = s => s ? String(s).slice(0, 10) : '';
  const tipo256 = (esp, mot) => { const t = (String(esp || '') + ' ' + String(mot || '')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/resonancia/.test(t)) return 9; if (/ecograf/.test(t)) return 8; if (/odontolog/.test(t)) return 2; if (/medicina interna|internista/.test(t)) return 3; if (/pediatr/.test(t)) return 4;
    if (/obstetr/.test(t)) return 6; if (/ginecolog/.test(t)) return 5; if (/cirugia general|cirujano general/.test(t)) return 7; if (/medicina general|medico general|consulta general/.test(t)) return 1; return 0; };
  async function genRes256(x, box) {
    const R = rangoTrim(x.p); if (!R) throw new Error('Periodo no válido');
    if (R.fin >= hoy()) { box.innerHTML = '<div class="ro-al AMARILLO">El trimestre ' + E(x.p) + ' todavía no ha terminado (cierra el ' + fch(R.fin) + '). Prepárelo después del cierre.</div>'; return; }
    const [ci, se, ev] = await Promise.all([
      sb.from('citas').select('codigo,especialidad,motivo,documento,paciente,fecha,registrada,estado,fecha_deseada').gte('registrada', R.y + '-01-01').lte('registrada', R.fin + 'T23:59:59').order('registrada').limit(20000),
      sb.from('seguimiento').select('calificacion,quiere_volver,enviado_en,fecha_atencion').gte('fecha_atencion', R.ini).lte('fecha_atencion', R.fin).limit(20000),
      sb.from('cal_eventos').select('tipo,servicio,que,fecha_evento').gte('fecha_evento', R.ini).lte('fecha_evento', R.fin).limit(5000)]);
    const er = ci.error || se.error || ev.error; if (er) throw er;
    const vistos = new Set(), sel = [];
    (ci.data || []).forEach(k => { const t = tipo256(k.especialidad, k.motivo), d = DOC(k.documento); if (!t || !d) return; const key = d + '|' + t, dia = String(k.registrada).slice(0, 10); if (t < 8 && vistos.has(key)) return; vistos.add(key); if (dia >= R.ini && dia <= R.fin) sel.push({ k, t, d }); });
    const docs = [...new Set(sel.map(s => s.d))], pac = {};
    for (let i = 0; i < docs.length; i += 300) { const r = await sb.from('pacientes').select('documento,nombre,tipo_doc,fecha_nac,sexo,apellido1,apellido2,nombre1,nombre2,eapb').in('documento', docs.slice(i, i + 300)); (r.data || []).forEach(p => pac[DOC(p.documento)] = p); }
    const falta = [], reg = [];
    sel.forEach(s => { const p = pac[s.d] || { documento: s.d, nombre: s.k.paciente }, f = [];
      if (['RC', 'TI', 'CC', 'CE', 'PA', 'CD'].indexOf(String(p.tipo_doc || '').toUpperCase()) < 0) f.push('tipo de documento'); if (!p.fecha_nac) f.push('fecha de nacimiento'); if (!/^[HMI]$/.test(p.sexo || '')) f.push('sexo'); if (!p.apellido1 || !p.nombre1) f.push('nombres y apellidos separados'); if (!p.eapb) f.push('código EAPB');
      if (f.length) falta.push(E(p.nombre || s.d) + ' (' + E(s.d) + '): ' + f.join(', '));
      const asig = s.k.fecha && !/CANCEL/i.test(s.k.estado || '');
      reg.push([2, 0, String(p.tipo_doc || '').toUpperCase(), s.d, F10(p.fecha_nac), p.sexo || '', TX(p.apellido1), TX(p.apellido2), TX(p.nombre1), TX(p.nombre2), TX(p.eapb).replace(/ /g, ''), s.t, F10(s.k.registrada), asig ? 1 : 2, asig ? F10(s.k.fecha) : '', F10(s.k.fecha_deseada || s.k.registrada)]); });
    const Sg = se.data || [], enc = Sg.filter(z => z.enviado_en || z.calificacion), cal = n => Sg.filter(z => z.calificacion === n).length;
    const r3 = [3, 0, 'NI', NIT12, cal(5), cal(4), cal(3), cal(2), cal(1), enc.filter(z => !z.calificacion).length, Sg.filter(z => z.quiere_volver === true).length, 0, Sg.filter(z => z.quiere_volver === false).length, 0, enc.filter(z => z.quiere_volver == null).length];
    const Ev = (ev.data || []).filter(z => /ca[ií]da/i.test(z.que || '')), apoyo = z => /laborat|imagen|ecograf|rayos|apoyo/i.test(z.servicio || ''), ea = z => /Evento adverso/.test(z.tipo || '');
    const r5 = [5, 0, 'NI', NIT12, 0, 0, Ev.filter(z => !apoyo(z)).length, Ev.filter(apoyo).length, Ev.filter(ea).length, Ev.filter(z => !ea(z)).length, 0, 0, 0];
    const det = reg.concat([r3, r5]); det.forEach((r, i) => r[1] = i + 1);
    const nombre = 'MCA195MOCA' + R.fin.replace(/-/g, '') + 'NI' + NIT12 + 'C01.txt';
    const lineas = [[1, REPS12, 'NI', NIT12, R.ini, R.fin, det.length].join('|')].concat(det.map(r => r.join('|')));
    /* validación de estructura */
    const errs = [], NC = { 1: 7, 2: 16, 3: 15, 5: 13 };
    lineas.forEach((l, i) => { const c = l.split('|'); if (NC[c[0]] !== c.length) errs.push('Línea ' + (i + 1) + ': tipo ' + c[0] + ' con ' + c.length + ' campos (deben ser ' + NC[c[0]] + ').'); if (/[^\x20-\x7E]/.test(l)) errs.push('Línea ' + (i + 1) + ': tiene caracteres especiales.'); });
    if (!/^MCA195MOCA\d{8}NI\d{12}C\d{2}\.txt$/.test(nombre)) errs.push('Nombre de archivo fuera del estándar.');
    if (+lineas[0].split('|')[6] !== lineas.length - 1) errs.push('El total de registros del control no cuadra.');
    const texto = lineas.join('\r\n') + '\r\n', ok = !errs.length && !falta.length;
    box.innerHTML = '<div class="ro-res"><b>Archivo:</b> <code>' + E(nombre) + '</code> · ' + lineas.length + ' líneas (' + reg.length + ' citas, encuestas del trimestre: ' + Sg.length + ', caídas: ' + Ev.length + ').<br>' +
      (errs.length ? '<div class="ro-al ROJO">' + lista('Errores de estructura', errs.map(E)) + '</div>' : '<div class="ro-al ok">✔ Estructura correcta: control, tipos 2, 3 y 5 con sus campos; nombre según el anexo técnico 2.</div>') +
      (falta.length ? '<div class="ro-al NARANJA">' + lista('Faltan datos obligatorios de ' + falta.length + ' registro(s) (el validador del Ministerio los rechaza)', falta.slice(0, 25).concat(falta.length > 25 ? ['… y ' + (falta.length - 25) + ' más'] : [])) + 'Complételos en «Cumplimiento normativo › Archivo plano PISIS» y vuelva a preparar.</div>' : '') +
      '<button class="btn" id="roDl">⬇ Descargar ' + (ok ? '' : '(con avisos) ') + '.txt</button>' + (falta.length ? '<button class="btn sec" id="roCu2">Ir a completar datos</button>' : '') +
      '<br><small>Cómo subirlo: PISIS Cliente Neo › tipo MCA195MOCA › cargar el .txt › firmar con el token de Certicámara › esperar los dos correos de noreply@sispro.gov.co › adjuntar aquí el segundo como soporte.</small></div>';
    $('roDl').onclick = async () => { descargar(nombre, texto); try { await sb.from('pisis_envios').insert({ periodo: x.p, archivo: nombre, registros: { t2: reg.length, t3: 1, t5: 1 }, generado_por: quien() }); } catch (z) {} };
    const g = $('roCu2'); if (g) g.onclick = () => { cerrar(); const f = $('roFi'); if (f) f.remove(); try { irA('cumple'); } catch (z) {} };
  }

  /* SISMED · Circular 06/2018 mod. 17/2023, Anexo 1 (MED100MPRE): control (7 campos) y detalle tipo 2 (19 campos) */
  async function genSismed(x, box) {
    const R = rangoTrim(x.p); if (!R) throw new Error('Periodo no válido');
    if (R.y >= 2027) { box.innerHTML = '<div class="ro-al AMARILLO">Desde las transacciones de 2027 el SISMED se reporta con el Anexo técnico 2 de la Circular 21/2026 (modificado por la Circular 24/2026), primer envío del 1 al 30 de abril de 2027. Ese formato nuevo todavía no está cargado en el 360: hay que incorporarlo antes de abril (el periodo de prueba de PISIS terminó el 31-dic-2026). No cargue un archivo con el formato anterior para 2027.</div>'; return; }
    if (R.fin >= hoy()) { box.innerHTML = '<div class="ro-al AMARILLO">El trimestre todavía no ha terminado.</div>'; return; }
    const incluirFar = !!(box.dataset.far === '1');
    const fac = await sb.from('fac_prueba').select('id,fecha,tipo,fe_numero,estado,items').gte('fecha', R.ini).lte('fecha', R.fin + 'T23:59:59').eq('tipo', 'FEV').neq('estado', 'ANULADA').limit(20000);
    if (fac.error) throw fac.error;
    const F = (fac.data || []).filter(f => f.fe_numero && (f.items || []).some(i => i.codigo && Number(i.precio) > 0));
    const sinFE = (fac.data || []).filter(f => !f.fe_numero && (f.items || []).some(i => i.codigo)).length;
    const agg = {}, excl = [], meds = new Set(); let leidas = 0;
    for (let i = 0; i < F.length; i += 5) {
      await Promise.all(F.slice(i, i + 5).map(async f => {
        const soloMed = (f.items || []).every(it => it.codigo); if (soloMed && !incluirFar) return; /* FAR: venta de droguería */
        let I; try { const r = await sb.rpc('rips_insumos', { p_fac_id: f.id }); if (r.error) throw r.error; I = r.data || {}; } catch (z) { excl.push(E(f.fe_numero) + ': no se pudo leer el CUM (' + E(err(z)) + ')'); return; }
        leidas++; const mes = +String(f.fecha).slice(5, 7);
        (f.items || []).filter(it => it.codigo && Number(it.precio) > 0).forEach(it => {
          const cum = String(((I.cum || {})[it.codigo] || {}).cum || '').trim(), m = cum.match(/^(\d{1,8})-(\d{1,3})$/);
          if (!m) { excl.push(E(it.nombre || it.codigo) + ' (' + E(f.fe_numero) + '): sin CUM válido («' + E(cum || 'vacío') + '»)'); return; }
          const k = mes + '|' + m[1] + '|' + m[2], pu = Math.round(Number(it.precio) * 100) / 100, q = Math.round(Number(it.cantidad) || 1);
          const a = agg[k] = agg[k] || { mes, exp: m[1], con: m[2], min: pu, max: pu, fmin: f.fe_numero, fmax: f.fe_numero, val: 0, und: 0 };
          if (pu < a.min) { a.min = pu; a.fmin = f.fe_numero; } if (pu > a.max) { a.max = pu; a.fmax = f.fe_numero; } a.val += pu * q; a.und += q; meds.add(m[1] + '-' + m[2]);
        });
      }));
    }
    const L = Object.values(agg).sort((a, b) => a.mes - b.mes || a.exp.localeCompare(b.exp));
    const det = L.map((a, i) => [2, i + 1, REPS10, a.mes, 2, 'VN', '05', 0, 0, 0, a.exp, a.con, 'A', a.min.toFixed(2).replace(/\.00$/, ''), a.max.toFixed(2).replace(/\.00$/, ''), (Math.round(a.val * 100) / 100).toFixed(2).replace(/\.00$/, ''), a.und, DOC(a.fmin), DOC(a.fmax)].join('|'));
    const nombre = 'MED100MPRE' + R.fin.replace(/-/g, '') + 'NI' + NIT12 + '.txt';
    const lineas = [[1, 'NI', NIT, R.ini, R.fin, det.length, meds.size].join('|')].concat(det);
    const errs = []; lineas.forEach((l, i) => { const n = l.split('|').length; if ((i === 0 && n !== 7) || (i > 0 && n !== 19)) errs.push('Línea ' + (i + 1) + ': ' + n + ' campos.'); });
    if (!/^MED100MPRE\d{8}NI\d{12}\.txt$/.test(nombre)) errs.push('Nombre de archivo fuera del estándar (MED100MPREAAAAMMDDZZ999999999999.TXT).');
    const parcial = R.fin >= '2026-10-01' && R.ini < '2026-12-14';
    box.innerHTML = '<div class="ro-res"><b>Archivo:</b> <code>' + E(nombre) + '</code> · ' + det.length + ' registros de detalle · ' + meds.size + ' medicamentos (CUM) · ' + leidas + ' facturas leídas.' +
      '<br><label style="display:inline;font-weight:400"><input type="checkbox" id="roFar" style="width:auto"' + (incluirFar ? ' checked' : '') + '> Incluir las ventas solo de medicamentos (droguería, prefijo FAR)</label>' +
      (parcial ? '<div class="ro-al ROJO">⚠ El 360 tiene facturación solo desde el 14-dic-2026. Lo vendido entre el ' + fch(R.ini) + ' y el 13-dic-2026 quedó en Manager y no está en este archivo. No lo cargue así: complételo con las ventas de Manager (o pida a quien tenga esos datos el reporte del periodo) para no reportar con inexactitud.</div>' : '') +
      (sinFE ? '<div class="ro-al NARANJA">' + sinFE + ' factura(s) con medicamentos sin factura electrónica: no entran.</div>' : '') +
      (errs.length ? '<div class="ro-al ROJO">' + lista('Errores de estructura', errs.map(E)) + '</div>' : '<div class="ro-al ok">✔ Estructura del Anexo 1: control de 7 campos y detalle de 19; operación VN, transacción 05 (final institucional), unidad A (presentación comercial) con expediente y consecutivo del CUM.</div>') +
      (excl.length ? '<div class="ro-al NARANJA">' + lista(excl.length + ' renglón(es) quedaron por fuera', excl.slice(0, 20).concat(excl.length > 20 ? ['… y ' + (excl.length - 20) + ' más'] : [])) + 'Corrija el CUM en Farmacia › ficha del medicamento y vuelva a preparar.</div>' : '') +
      (!det.length ? '<div class="ro-al ROJO">El archivo quedaría sin registros de detalle («en cero»). Solo se carga así si de verdad no hubo ventas de medicamentos en el trimestre.</div>' : '') +
      '<button class="btn" id="roDl">⬇ Descargar .txt</button><br><small>Compras (CM): el 360 no guarda todavía el detalle por CUM de las facturas de proveedor; si el Ministerio las pide, hay que agregarlas. Cómo subirlo: PISIS Cliente Neo › MED100MPRE › cargar › firmar con el token › esperar «CT: Cargado totalmente» › adjuntar aquí ese correo.</small></div>';
    $('roFar').onchange = () => { box.dataset.far = $('roFar').checked ? '1' : '0'; genSismed(x, box).catch(z => T(err(z))); };
    $('roDl').onclick = () => descargar(nombre, lineas.join('\r\n') + '\r\n');
  }

  /* ───────── Entradas: Mi espacio, Obligatorios (Calidad), Centro de mando y Agentes ───────── */
  function htmlAlertas(al, max) {
    return al.length ? al.slice(0, max || 6).map(a => '<div class="ro-al ' + a.n + '" data-roab="' + E(a.r.c.id) + '" style="cursor:pointer;margin:4px 0">' + (a.n === 'ROJO' ? '⛔ ' : '⚠️ ') + E(a.t) + '</div>').join('') + (al.length > (max || 6) ? '<small class="muted">… y ' + (al.length - (max || 6)) + ' más</small>' : '') : '<div class="ro-al ok" style="margin:4px 0">✔ Sin reportes vencidos ni por vencer en 15 días.</div>';
  }
  const enlazarAb = el => el.querySelectorAll('[data-roab]').forEach(b => b.onclick = () => window.roAbrir(b.dataset.roab));
  window.roHtmlMando = async function () { await cargar(); css(); const al = alertas(); return { n: al.length, rojo: al.filter(a => a.n === 'ROJO').length, html: htmlAlertas(al, 8) }; };
  window.roEnlazar = enlazarAb;
  async function mia() {
    const sec = $('t-mi'); if (!sec) return; let c = $('roMia');
    if (!puede()) { if (c) c.remove(); return; }
    try { await cargar(); } catch (x) { return; }
    css(); const al = alertas(), r = al.filter(a => a.n === 'ROJO').length;
    if (!c) { c = document.createElement('div'); c.id = 'roMia'; c.className = 'card ro-mi'; const ext = $('miExtras'); if (ext) ext.before(c); else sec.appendChild(c); }
    c.style.setProperty('--s', r ? '#cf4a43' : al.length ? '#d39a12' : '#12936f');
    c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">📑 Reportes obligatorios</h3><button class="btn peq" id="roMiaAb">Abrir</button></div>' +
      '<p class="muted" style="margin:6px 0">' + (al.length ? r + ' en rojo · ' + (al.length - r) + ' por vencer en 15 días' : 'Al día') + '</p>' + htmlAlertas(al, 4);
    $('roMiaAb').onclick = () => window.roAbrir(); enlazarAb(c);
  }
  window.roMia = mia;
  const esperaMi = setInterval(() => { if (typeof window.cargarMi === 'function' && !window.cargarMi.__ro) { const o = window.cargarMi; window.cargarMi = async function () { const r = await o.apply(this, arguments); try { mia(); } catch (x) {} return r; }; window.cargarMi.__ro = 1; clearInterval(esperaMi); } }, 900);
  /* cuadro en Obligatorios de la IPS (Calidad) */
  const esperaOB = setInterval(() => { const OB = window.AMIOB; if (!OB || !OB.mod) return; clearInterval(esperaOB);
    try { OB.mod({ id: 'repobl', orden: 0, ico: '📑', nom: 'Reportes obligatorios 2027', corto: 'Reportes obligatorios', desc: 'Agente de reportes: fechas 2027, avisos a 15/10/3 días, archivo listo y radicado', resumen: async () => { await cargar(); const al = alertas(), r = al.filter(a => a.n === 'ROJO').length; return { txt: r ? r + ' en rojo' : al.length ? al.length + ' por vencer' : 'Al día', c: r ? '#d64545' : al.length ? '#e3a21a' : '#13a37f', alertas: al.slice(0, 6).map(a => ({ c: a.n === 'ROJO' ? 'rojo' : 'amar', t: a.t })) }; },
      vistas: { inicio: async s => { s.innerHTML = OB.marco('📑 Reportes obligatorios 2027', '<div class="ob-al info" style="cursor:default;display:block">El calendario completo, los avisos y el botón «Preparar» están en la ventana del agente de reportes.</div><button class="btn" id="roObAb">Abrir reportes obligatorios</button><div id="roObAl" style="margin-top:10px"></div>'); $('roObAb').onclick = () => window.roAbrir(); try { await cargar(); css(); $('roObAl').innerHTML = htmlAlertas(alertas(), 10); enlazarAb($('roObAl')); } catch (x) {} } } }); } catch (x) {} }, 1000);
  setTimeout(() => clearInterval(esperaOB), 60000);
  /* pantalla de Agentes (auditor diario): el agente de reportes sale arriba con lo urgente */
  const esperaAg = setInterval(() => { if (typeof window.agEntrar === 'function' && !window.agEntrar.__ro) { const o = window.agEntrar; window.agEntrar = async function () { const r = await o.apply(this, arguments); try { await agentes(); } catch (x) {} return r; }; window.agEntrar.__ro = 1; clearInterval(esperaAg); } }, 1200);
  setTimeout(() => clearInterval(esperaAg), 60000);
  async function agentes() {
    const s = $('t-agentes'); if (!s || !puede()) return; await cargar(); css();
    let c = $('roAg'); if (!c) { c = document.createElement('div'); c.id = 'roAg'; c.className = 'card'; s.prepend(c); }
    const al = alertas();
    c.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0;color:var(--v)">📑 Agente de reportes</h3><button class="btn peq" id="roAgAb">Abrir</button></div>' + htmlAlertas(al, 6);
    $('roAgAb').onclick = () => window.roAbrir(); enlazarAb(c);
  }
})();
