# v432 · Nota de toma de muestra del laboratorio

Orden de gerencia (Edwin) del 30 dic 2026. Archivos: `sql/v432_toma_muestra.sql` y `mod_tomamuestra.js`. **Todavía no se ha aplicado ni publicado nada.**

## Qué hace
Cuando Lina (auxiliar) o la bacterióloga sangra o recibe la muestra de un paciente, deja una **nota de toma de muestra** desde la pantalla del laboratorio. No puede guardarla si falta algo de esto (lo revisan la pantalla y también la base):
1. **Orden médica**: de dónde viene (nuestro médico, de afuera o sin orden), quién la ordena, los exámenes facturados, «revisé la orden» y «los exámenes coinciden». Si no coinciden, no deja guardar y la manda a «↩️ Devolver a recepción» (control v305). Si la orden está DEVUELTA, tampoco deja guardar.
2. **Identificación** con dos identificadores (nombre y documento) más confirmación verbal. Si confirma un acompañante (menor de edad o paciente que no puede hablar), pide su nombre y parentesco.
3. **Consentimiento**: no aplica, verbal o escrito. Para VIH exige el escrito (Decreto 1543 de 1997 y Res. 2338 de 2013).
4. **Antes de la toma**: ayuno (y cuántas horas), medicamentos y última dosis, embarazo y FUM (solo en mujeres o si no se sabe el sexo), otras condiciones.
5. **La toma**: hora (hoy, nunca futura ni de hace más de 12 h), tipo (venosa, capilar, orina, heces, secreción, otra), brazo y vena, número de punciones, torniquete (menos o más de 1 minuto) y tubos o recipientes con su cantidad. Con más de 2 punciones exige explicarlo en observaciones (CLSI GP41: máximo 2 intentos por funcionario).
6. **Cómo salió**: complicaciones (hematoma, vasovagal, punción fallida, dolor, sangrado prolongado, parestesia, punción arterial, alergia, otra) y la conducta, que es obligatoria si hubo alguna. Luego, recomendaciones dadas y si el paciente sale bien. Si hubo complicación, viene marcado **«Reportar a Seguridad del paciente»**: entra a `cal_eventos` como incidente o evento adverso, igual que el botón ⚠️ de Calidad.
7. **Rotulado frente al paciente** (obligatorio) y estado de la muestra (adecuada, por repetir o rechazada, con su motivo).
8. Observaciones. **Quién tomó** (sale del usuario del 360) y **hora real** del registro (`registrado_en = now()` del servidor): no se editan. Para corregir, se anula con motivo y se hace una nota nueva. Puede anular quien la hizo, en las primeras 24 h, o gerencia.

Además:
- En cada paciente sale el aviso **«⚠️ Toma difícil la vez pasada»** si en una visita anterior hubo más de 1 punción o alguna complicación (brazo, vena y observación).
- Hay **historial de tomas por paciente** y botones para ver e imprimir la nota.
- Si se toca «✍️ Firmar toma de muestra» sin haber hecho la nota, sale un recordatorio con dos botones: «Hacer la nota ahora» y «Firmar sin nota». Con `TM_EXIGIR = true` (en `mod_tomamuestra.js`) se quita el segundo botón y la nota pasa a ser obligatoria.
- **Informe para gerencia, calidad y la bacterióloga** (botón «📊 Informe de toma de muestras» arriba de la lista): tomas y pacientes, punciones promedio, porcentaje al primer intento, porcentaje con más de 2 punciones, porcentaje con complicaciones y cuántas se reportaron, rechazos con su motivo, torniquete de más de 1 minuto, pacientes sin ayuno, resultados por funcionario y por día, y **cobertura** (de las comandas con la muestra firmada, cuántas tienen nota).

## Base de datos (SQL v432)
- Tabla `ami360.lab_toma_muestra`, con RLS y `REVOKE ALL` a anon y authenticated. Los obligatorios también quedan como `CHECK`: orden verificada, los dos identificadores, verbal y rotulado.
- Funciones con `GRANT` a authenticated, todas SECURITY DEFINER y con `search_path` fijo: `tm_registrar(p jsonb)`, `tm_anular(p_id, p_motivo)`, `tm_ver(p_id)`, `tm_paciente(p_doc)`, `tm_dia(p_fecha)` y `tm_informe(p_desde, p_hasta)`.
- Funciones internas, sin permiso para nadie: `tm_es_bact_()` (lista `meta.lab_bacteriologas`, la misma que usa mod_cuadros), `tm_puede_tomar_()`, `tm_puede_ver_()`, `tm_puede_informe_()` y `tm_quien_()`.
- Permisos:
  - Registran: `es_gerencia()`, `es_rol('LABORATORIO','ENFERMERIA')` o las bacteriólogas.
  - Ven: los anteriores más `CALIDAD` y `MEDICO`.
  - Informe: gerencia, calidad y las bacteriólogas.
- Se leen, sin cambiarlas: `lab_flujo`, `lab_examenes`, `lab_orden_ctl`, `lab_devoluciones`, `atenciones`, `meta` y `personal`. Esas lecturas van dentro de `begin … exception`: si una columna cambia, la nota se guarda igual y solo se pierde el prellenado o el freno de orden devuelta.
- Se probó en un Postgres local con tablas de prueba: se puede correr dos veces, guarda, no repite con el mismo `uid`, frena la orden devuelta, exige consentimiento escrito para VIH, reporta a `cal_eventos`, anula, arma el informe y niega el acceso sin rol.

## Cómo engancharlo (falta; index.html y sw.js no se tocaron)
1. Correr `sql/v432_toma_muestra.sql` en el editor SQL de Supabase (se puede volver a correr).
2. En `index.html`, agregar una línea nueva **después de la línea 3180** (la de `mod_cmproc.js` y `mod_consumo.js`). Tiene que quedar después de `mod_labctl.js`, que está en la línea 3175:
   `<script src="mod_tomamuestra.js?v=432"></script><!-- v432 · nota de toma de muestra del laboratorio (SQL v432) -->`
3. En `sw.js`, subir la caché de `ami360-v431` a `ami360-v432`.
4. No hay que hacer nada más. El módulo envuelve `window.locLab` (de mod_labctl.js), que `labDia` de mod_cuadros.js ya llama al pintar el día del laboratorio (`if (window.locLab) window.locLab(box, fecha, recargar)`). El panel 🩸 queda en cada tarjeta, justo encima del control de la orden (`[data-locbox]`), en las pestañas «Toma de muestras» y «Resultados». No cambia ningún archivo existente.

## Riesgos y dudas
- No se vio el código de `es_rol`, `es_gerencia`, `mi_personal_id` ni la definición de las tablas del laboratorio y de `cal_eventos`. Las columnas se tomaron de cómo las usan mod_labctl.js, mod_cuadros.js y mod_segpac.js. Si `cal_eventos` tiene otra columna obligatoria, la nota se guarda igual y avisa que se reporte con el botón ⚠️.
- Si el rol de Lina no es `LABORATORIO` y ella no está en `meta.lab_bacteriologas`, no verá el botón. Hay que revisarlo en Talento humano.
- La hora de la toma se puede ajustar hasta 12 h hacia atrás (casos en que la nota se llena después). La hora del registro sí es la real.
- El recordatorio al firmar se hace interceptando el clic en captura. Si mod_cuadros cambia el atributo `data-ldmu`, el recordatorio deja de salir, pero la firma sigue funcionando igual.
- Si el SQL no está aplicado, el módulo no pinta nada y no rompe la pantalla.
