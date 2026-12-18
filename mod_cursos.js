/* mod_cursos.js · Curso de navegación obligatorio por módulo · v51 · 12 dic 2026
   La primera vez que un funcionario abre un módulo, debe aprobar un curso corto (pasos + preguntas) antes de usarlo. */
(function(){
  const GEN = n => ({ titulo: n, pasos: [
    ['Para qué sirve', 'Este módulo es parte de su trabajo diario en AMI SALUD 360. Úselo solo para lo que gerencia le asignó.'],
    ['Cómo se usa', 'Llene los datos completos y revise antes de guardar. Todo lo que guarda queda registrado con su nombre y la hora.'],
    ['Cuidado con la información', 'Los datos de los pacientes son confidenciales: no los comparta, no tome fotos de la pantalla y cierre la sesión al terminar.'],
    ['Si tiene dudas', 'Pregunte a gerencia o a su jefe inmediato antes de hacer algo que no conoce. Un error se corrige mejor si se avisa a tiempo.']],
    preguntas: [
      ['Todo lo que guarda en el sistema…', ['Queda registrado con su nombre y la hora', 'No queda registrado', 'Solo lo ve usted'], 0],
      ['¿Qué hace con los datos de los pacientes?', ['Los comparto por WhatsApp si me los piden', 'Los mantengo confidenciales y cierro sesión al terminar', 'Les tomo foto para no olvidarlos'], 1]] });

  const C = {
    inicio: { titulo: 'Inicio', pasos: [
      ['Centro de control', 'En Inicio ve de un vistazo los ingresos de los últimos 30 días, las atenciones por servicio y las próximas citas de hoy.'],
      ['Alertas inteligentes', 'Las alertas le avisan lo que necesita atención. Revíselas al empezar el turno.'],
      ['Accesos rápidos', 'Los botones de «Accesos rápidos» lo llevan directo a lo que más se usa (registrar, agenda, pacientes).'],
      ['Meta del mes', 'La barra de la meta muestra cómo va la clínica en el mes. La meta la fija gerencia.']],
      preguntas: [['¿Dónde ve las próximas citas de hoy?', ['En Inicio', 'En Seguridad', 'En Mis solicitudes'], 0], ['La meta del mes la fija…', ['Cualquier funcionario', 'Gerencia', 'El paciente'], 1]] },
    registrar: { titulo: 'Registrar paciente', pasos: [
      ['Documento primero', 'Escriba el documento del paciente: si ya existe, el sistema trae su nombre y datos. Si es nuevo, escriba el nombre completo.'],
      ['Tipo de usuario y pago', 'Escoja bien el tipo de usuario (Particular, Particular 10%, TTP o Convenio) y la forma de pago: de eso sale la tarifa.'],
      ['Servicio y exámenes', 'Escoja el servicio y los exámenes o servicios. El valor estimado se calcula solo. Indique el auxiliar que aplica.'],
      ['Si no está en la lista: a mano', 'Si un procedimiento, servicio o medicamento no aparece (no está en Manager), toque «✍️ Agregar a mano»: escriba el nombre, el valor cobrado a particular, TTP y convenio, y el valor pagado al profesional. Queda agregado a la atención y gerencia lo cuadra después con el CUPS.'],
      ['Guardar', 'Revise todo y toque «Guardar atención». Si se equivocó antes de guardar, use «Limpiar» y empiece de nuevo.']],
      preguntas: [['¿Qué escribe primero al registrar un paciente?', ['El documento', 'El valor', 'La nota'], 0], ['¿De qué depende la tarifa?', ['Del color de la pantalla', 'Del tipo de usuario y la forma de pago', 'De la hora del día'], 1], ['Un medicamento o procedimiento no está en la lista. ¿Qué hace?', ['Lo agrega a mano con sus valores y el pago al profesional', 'No lo cobra', 'Lo escribe en un papel'], 0]] },
    citas: { titulo: 'Agenda de citas', pasos: [
      ['Citas por gestionar', 'Aquí llegan las citas pedidas por la página web, nuestra asistente y el portal. Hay que gestionarlas: llamar, confirmar y asignar fecha y hora.'],
      ['Semáforo', 'Las citas que llevan más de 2 horas sin gestionar se marcan para actuar hoy. Atienda primero las más viejas.'],
      ['Confirmar', 'Cuando hable con el paciente, deje la cita con fecha y hora o márquela como no contestó. Así gerencia sabe quién la gestionó.'],
      ['Lista de espera', 'Si no hay fecha todavía, déjela en «fecha pendiente»: si alguien cancela, el sistema avisa a los que esperan.']],
      preguntas: [['¿De dónde llegan las citas por gestionar?', ['Solo de Manager', 'De la página web, nuestra asistente y el portal', 'De ningún lado'], 1], ['¿Cuáles atiende primero?', ['Las más viejas', 'Las más nuevas', 'Ninguna'], 0]] },
    agenda: { titulo: 'Agenda (lista del día)', pasos: [
      ['Fecha y especialidad', 'Escoja la fecha y la especialidad para ver la lista del día o de la semana.'],
      ['Nueva cita', 'Con «+ Nueva cita» llene especialidad, fecha, hora, documento, paciente, celular y tipo de usuario. Si no hay fecha, marque «Fecha pendiente».'],
      ['Recordatorios', '«Recordar citas de mañana» envía el recordatorio por WhatsApp a los pacientes de mañana.'],
      ['Ya llegué', 'El código QR «Ya llegué» permite que el paciente avise su llegada desde el celular.']],
      preguntas: [['Si el paciente aún no tiene fecha, ¿qué marca?', ['Fecha pendiente (lista de espera)', 'Cancelada', 'Nada'], 0], ['¿Para qué sirve «Recordar citas de mañana»?', ['Borra las citas', 'Envía el recordatorio por WhatsApp', 'Imprime la agenda'], 1]] },
    pacientes: { titulo: 'Pacientes', pasos: [
      ['Buscar', 'Busque por nombre, documento o celular. También puede usar el buscador de arriba en cualquier pantalla.'],
      ['Ficha del paciente', 'En la ficha ve sus datos, atenciones, citas y resultados. Verifique siempre el documento antes de entregar información.'],
      ['Recordatorio de medicamentos', 'Desde la ficha se crea el «Recordatorio de medicamentos», solo con autorización del paciente.'],
      ['Confidencialidad', 'La información del paciente solo se entrega al paciente o a quien él autorice.']],
      preguntas: [['¿Cómo busca un paciente?', ['Por nombre, documento o celular', 'Solo por el color de su ropa', 'No se puede buscar'], 0], ['El recordatorio de medicamentos se crea…', ['A todos sin preguntar', 'Solo con autorización del paciente', 'Nunca'], 1]] },
    lab: { titulo: 'Laboratorio', pasos: [
      ['Exámenes del día', 'Los exámenes salen solos al registrar el paciente en Laboratorio. No hay que escribirlos dos veces.'],
      ['Remisión y tubos', 'La remisión y los tubos pasan a la hoja «LABORATORIO CLÍNICO». Rotule bien cada muestra.'],
      ['Resultados sin entregar', 'Revise la lista de resultados sin entregar de los últimos 20 días y avise a los pacientes.'],
      ['Resultados críticos', 'Si un resultado sale fuera de los límites críticos, avise de inmediato a gerencia y al paciente.']],
      preguntas: [['¿Cuándo aparecen los exámenes del día?', ['Al registrar el paciente en Laboratorio', 'Al final del mes', 'Nunca'], 0], ['Un resultado crítico se avisa…', ['La otra semana', 'De inmediato', 'No se avisa'], 1]] },
    ttp: { titulo: 'Usuarios TTP', pasos: [
      ['Buscar y filtrar', 'Busque al titular por cédula o nombre. Los filtros de arriba muestran: Todos, Activos, 🟢 Al día, 🟠 En mora, 🔴 Bloqueados, ⚪ Retirados y ✨ Nuevos del mes.'],
      ['La ficha de la tarjeta', 'En la ficha ve: cuánto debe y cuántos meses vencidos, si este mes está cubierto, hasta qué mes pagó, el ahorro del núcleo con la tarjeta, el núcleo familiar (titular y beneficiarios) y la línea de tiempo (✓ pagado, ½ abono, ! en mora).'],
      ['Antes de atender con tarifa TTP', 'Verifique que la persona esté en el núcleo y que la tarjeta esté al día. Si está en mora, primero se cobra o se avisa; no se aplica la tarifa TTP a una tarjeta bloqueada o retirada.'],
      ['Registrar un pago', 'Toque «💵 Registrar pago». Escriba el valor recibido y escoja el medio: efectivo, transferencia, Nequi o mixto (en mixto diga cuánto fue en efectivo). Use el modo «✨ Automático», que aplica el pago a los meses más antiguos primero, o «☑ Escoger meses».'],
      ['Revise la vista previa', 'Antes de confirmar, mire «Así queda»: qué meses quedan pagados (✓) y cuáles con abono. Si sobra plata, escoja más meses o deje el modo automático para adelantar.'],
      ['Recibo', 'Al registrar se genera el recibo. Envíelo con «Enviar recibo por WhatsApp» al número del titular o al que él indique.'],
      ['Pagos de hoy', 'Con «🧾 Pagos de hoy» revisa lo que registró en el día. Esa plata entra en su liquidación: debe cuadrar con el efectivo y las transferencias que recibió.'],
      ['Lo que no puede hacer', 'Editar datos, agregar o retirar beneficiarios, cambiar tarifas y aprobar solicitudes del portal lo hacen solo Adriana o gerencia. Si un usuario lo pide, déjelo anotado y avíseles.']],
      preguntas: [
        ['Al registrar un pago en modo «Automático», ¿a qué meses se aplica?', ['A los meses más antiguos primero', 'Siempre al mes actual', 'Al azar'], 0],
        ['En un pago mixto, ¿qué más debe escribir?', ['Cuánto fue en efectivo', 'El correo del usuario', 'Nada más'], 0],
        ['Una persona con la tarjeta en mora pide tarifa TTP. ¿Qué hace?', ['Primero se cobra o se le avisa la mora antes de aplicar la tarifa', 'Le aplico la tarifa sin revisar', 'La retiro del núcleo yo misma'], 0]] },
    pagosl: { titulo: 'Pagos TTP en línea', pasos: [
      ['Para qué sirve', 'El usuario paga su tarjeta TTP en línea con Mercado Pago: tarjeta, PSE, Botón Bancolombia, Efecty o débito automático.'],
      ['Cómo entra el usuario', 'Entra con su cédula y los 4 últimos dígitos de su celular.'],
      ['Compartir el enlace', 'Use «Copiar enlace» para enviárselo al usuario por WhatsApp.'],
      ['Nunca pida claves', 'Usted nunca pide ni escribe datos de tarjetas o claves del usuario.']],
      preguntas: [['¿Con qué entra el usuario a pagar?', ['Con su cédula y los 4 últimos dígitos del celular', 'Con la clave de su banco', 'Con su correo'], 0], ['¿Puede pedirle al usuario los datos de su tarjeta?', ['Sí', 'Nunca', 'Solo si es amigo'], 1]] },
    afiliaciones: { titulo: 'Afiliaciones a la Tarjeta TTP', pasos: [
      ['Formulario en línea', 'Los usuarios llenan sus datos y los de su familia desde el celular; aquí llegan listos para revisar. La tarifa sale sola.'],
      ['Estados', 'Cada afiliación pasa por NUEVA, CONTACTADA, AFILIADA, RECHAZADA o DUPLICADA. Actualice el estado cuando la gestione.'],
      ['Compartir', 'Puede copiar el enlace o mostrar el código QR del formulario.'],
      ['Cambios pedidos', 'Los cambios que piden los usuarios desde el portal no cambian la tarjeta hasta que se aprueban.']],
      preguntas: [['Cuando llama al usuario nuevo, el estado pasa a…', ['CONTACTADA', 'BORRADA', 'PAGADA'], 0], ['¿La tarifa de la afiliación hay que calcularla a mano?', ['Sí, siempre', 'No, sale sola', 'No hay tarifa'], 1]] },
    sala: { titulo: 'Sala de espera', pasos: [
      ['Llamar pacientes', 'Elija el consultorio y toque «Llamar»: la pantalla de la sala anuncia el nombre en voz alta.'],
      ['Consultorios', 'Escoja bien el consultorio (1, 2, 3, laboratorio, toma de muestras, procedimientos, ecografía o caja).'],
      ['Pantalla para TV', '«Abrir pantalla para TV» muestra la sala de espera en el televisor.'],
      ['Respeto', 'Llame a cada paciente una sola vez y espere; si no está, vuelva a llamarlo más tarde.']],
      preguntas: [['¿Qué pasa al tocar «Llamar»?', ['La pantalla anuncia el nombre en voz alta', 'Se borra el paciente', 'Se apaga la TV'], 0], ['¿Qué escoge antes de llamar?', ['El consultorio', 'La música', 'Nada'], 0]] },
    seguimiento: { titulo: 'Seguimiento posatención', pasos: [
      ['Encuesta corta', 'Se pregunta por WhatsApp a los pacientes atendidos cómo los atendimos, del 1 al 5, y si volverían.'],
      ['Anotar respuestas', 'Anote aquí la respuesta de cada paciente para medir la satisfacción.'],
      ['Malas calificaciones', 'Si alguien califica 1 o 2, avise a Calidad para gestionarlo como PQRS.'],
      ['Volver a agendar', 'Aproveche para ofrecer el control o la próxima cita.']],
      preguntas: [['¿En qué escala califica el paciente?', ['Del 1 al 5', 'Del 1 al 100', 'Sí o no'], 0], ['Una calificación de 1 o 2 se avisa a…', ['Calidad', 'Nadie', 'El vecino'], 0]] },
    whatsapp: { titulo: 'WhatsApp automático', pasos: [
      ['Qué envía solo', 'La línea 311 envía sola los avisos de resultados de laboratorio y los recordatorios de medicamentos activos.'],
      ['Revisar', 'Aquí ve qué se envió en los últimos 15 días.'],
      ['Autorización', 'Los recordatorios de medicamentos se crean desde la ficha del paciente, solo con su autorización.'],
      ['Nuestra asistente', 'A los pacientes se les dice que escriban a «nuestra asistente» al 311 362 0668.']],
      preguntas: [['¿Qué número envía los avisos automáticos?', ['La línea 311', 'Mi celular personal', 'Ninguno'], 0], ['¿Cómo se le llama a la línea 311 frente a los pacientes?', ['Nuestra asistente', 'El robot', 'La máquina'], 0]] },
    dia: { titulo: 'Atenciones del día', pasos: [
      ['Qué muestra', 'Todo lo registrado en la hoja del día: lo del 360 de siempre y lo que la app ya pasó a la hoja.'],
      ['Actualización', 'Se actualiza cada hora, de 6 a. m. a 6 p. m.'],
      ['Revisar', 'Úselo para verificar que cada atención quedó registrada antes del cierre.'],
      ['Diferencias', 'Si algo no cuadra, avise a gerencia antes de terminar el día.']],
      preguntas: [['¿Cada cuánto se actualiza?', ['Cada hora', 'Una vez al mes', 'Nunca'], 0], ['Si algo no cuadra, ¿qué hace?', ['Aviso a gerencia antes de terminar el día', 'Lo ignoro', 'Lo borro'], 0]] },
    caja: { titulo: 'Caja', pasos: [
      ['Tipo de movimiento', 'Escoja si es Gasto, Entrada o Base.'],
      ['Descripción y comercio', 'Describa claramente el movimiento y escriba el comercio o quién recibe el dinero.'],
      ['Valor exacto', 'Escriba el valor exacto y guarde. Guarde el soporte (factura o recibo).'],
      ['Movimientos del día', 'Revise la lista de movimientos del día antes del cierre.']],
      preguntas: [['¿Qué tipos de movimiento hay?', ['Gasto, Entrada o Base', 'Solo gasto', 'Ninguno'], 0], ['¿Qué hace con la factura de un gasto?', ['La guardo como soporte', 'La boto', 'La regalo'], 0]] },
    cierre: { titulo: 'Cierre del día', pasos: [
      ['Qué es', 'El cierre resume lo atendido, lo cobrado, los gastos y lo que queda en caja.'],
      ['Contar', 'Cuente el efectivo y compárelo con lo que dice el sistema.'],
      ['Diferencias', 'Si hay diferencia, anótela y avise a gerencia el mismo día.'],
      ['Resumen a gerencia', 'Gerencia recibe un resumen automático por WhatsApp al final del día.']],
      preguntas: [['Si el efectivo no cuadra, ¿qué hace?', ['Lo anoto y aviso a gerencia el mismo día', 'Pongo de mi plata sin decir', 'No hago nada'], 0], ['¿Quién recibe el resumen automático?', ['Gerencia', 'Los pacientes', 'Nadie'], 0]] },
    informes: { titulo: 'Informes', pasos: [
      ['Rango', 'Escoja desde y hasta, o un rango rápido (hoy, 7 días, este mes, 30 días), y toque «Ver informe».'],
      ['Qué muestra', 'Ingresos por día, por tipo de usuario, por servicio y por especialista.'],
      ['Descargar', 'Puede descargar el informe en Excel (CSV).'],
      ['Uso', 'Los informes son de uso interno. No los comparta fuera de la clínica.']],
      preguntas: [['¿Cómo descarga el informe?', ['En Excel (CSV)', 'No se puede', 'Por fax'], 0], ['¿Puede compartir los informes fuera de la clínica?', ['No, son de uso interno', 'Sí, con quien sea', 'Solo en redes sociales'], 0]] },
    especialistas: { titulo: 'Especialistas', pasos: [
      ['Agenda', 'Vea la agenda de hoy y los próximos días por especialidad.'],
      ['Horario', 'Consulte el horario de cada especialista.'],
      ['Liquidación', 'La liquidación por día sale de la hoja.'],
      ['Cambios', 'Cualquier cambio de horario se coordina con gerencia.']],
      preguntas: [['¿Qué ve en Especialistas?', ['Agenda, horario y liquidación por día', 'Recetas de cocina', 'Nada'], 0], ['Los cambios de horario se coordinan con…', ['Gerencia', 'El paciente', 'Nadie'], 0]] },
    farmacia: { titulo: 'Farmacia · curso completo', pasos: [
      ['Qué es este módulo', 'Aquí ve el inventario de la farmacia por bodega, las alertas, los faltantes para comprar, las incidencias de abastecimiento (SISCAATS) y la temperatura. Los datos de inventario y ventas vienen de Manager: no se escriben dos veces.'],
      ['Las bodegas', '009 Depósito · 010 Comercial · 011 Dispensación · 013 Tatamá institucional. Antes de vender o dispensar, mire en qué bodega está el producto y cuánto queda.'],
      ['Dónde se factura cada cosa', 'Todo se factura en Manager, como siempre. Los medicamentos de la droguería (Famisalud) van como ING y esa plata no entra en su caja. Lo que se factura como factura electrónica de venta (FVE) sí entra en su caja y debe entregarlo en la liquidación. Si tiene duda de por dónde facturar algo, pregunte antes de facturar.'],
      ['Ventas de la página y Mercado Libre', 'Los pedidos de la página de la farmacia y de Mercado Libre también se facturan en Manager, con el canal correcto, para que el inventario baje y la venta quede registrada.'],
      ['Buscar un medicamento', 'En «📦 Inventario» busque por nombre, código de barras o registro sanitario y filtre por bodega. Ve existencia, lote y vencimiento.'],
      ['Alertas', 'En «🚨 Alertas» están los lotes vencidos con existencia, los que vencen en 30 días o menos y los que están en o por debajo del punto de reorden. Revíselas al empezar el turno.'],
      ['Primero lo que vence primero', 'Al despachar entregue siempre el lote que vence antes. Los vencidos se separan, no se venden, y se avisa a gerencia.'],
      ['Faltantes', '«🛒 Faltantes» es la lista de lo que se agotó o está por agotarse y se ha vendido. Gerencia la usa para el pedido: avise también lo que los clientes piden y no hay.'],
      ['Incidencias SISCAATS', 'Cada vez que un medicamento no se consiga, llegue incompleto o tarde, regístrelo en «📋 Incidencias SISCAATS» (Resolución 1763 de 2026) con el nombre, la cantidad y lo que pasó. Se descarga en Excel para el reporte.'],
      ['Temperatura y humedad', 'Registre temperatura y humedad dos veces al día, mañana y tarde, y la nevera si tiene medicamentos. Si algo sale fuera de rango, escriba qué hizo: gerencia recibe el aviso.'],
      ['Gastos, entradas y base', 'Los gastos de caja (compras pequeñas, envíos, papelería), las entradas y la base se registran en «Mi liquidación» con «Agregar movimiento»: escoja el tipo, escriba una descripción clara y el valor exacto. Guarde siempre la factura o el recibo.'],
      ['Fiado al personal', 'Si un funcionario se lleva algo fiado, regístrelo el mismo día en «🧾 Fiado al personal»: escoja a la persona y la fecha, busque cada medicamento (del inventario) o procedimiento, o escríbalo a mano si no aparece, con cantidad y valor. Queda en la cuenta de esa persona con el detalle de qué fue y de qué fecha; gerencia decide cuándo se descuenta de la nómina.'],
      ['Alertas sanitarias del INVIMA', 'Cuando gerencia avise de una alerta del INVIMA sobre un producto que manejamos, revise si hay existencias, sepárelo si es un retiro de lotes y oriente al cliente según lo que indique la alerta.']],
      preguntas: [
        ['Un cliente compra medicamentos de la droguería (Famisalud). ¿Esa plata entra en su caja?', ['No, va como ING y no entra en mi caja', 'Sí, siempre', 'Depende del día'], 0],
        ['¿Dónde se registra un gasto de papelería que pagó con plata de la caja?', ['En «Mi liquidación» con «Agregar movimiento» tipo gasto, guardando el recibo', 'En un papel aparte', 'No se registra'], 0],
        ['¿Qué lote despacha primero?', ['El que vence antes', 'El más nuevo', 'Cualquiera'], 0],
        ['Un medicamento llegó incompleto del proveedor. ¿Qué hace?', ['Lo registro en «Incidencias SISCAATS»', 'Nada', 'Lo vendo igual'], 0],
        ['¿Cuántas veces al día se registra la temperatura?', ['Dos: mañana y tarde', 'Una vez al mes', 'Solo si hace calor'], 0],
        ['Un pedido de Mercado Libre se vendió. ¿Dónde se factura?', ['En Manager, con el canal correcto', 'No se factura', 'En un cuaderno'], 0],
        ['Una compañera se lleva un medicamento fiado. ¿Qué hace?', ['Lo registro en «Fiado al personal» con qué fue, cantidad, valor y fecha', 'Lo anoto en un papel', 'No lo registro'], 0]] },
    liquida: { titulo: 'Mi liquidación diaria', pasos: [
      ['Qué es', 'Su liquidación se calcula sola con Manager: factura por factura, la forma de pago, los pagos TTP que registró, la base, los gastos y lo que debe entregar. Solo usted ve la suya; gerencia ve todas.'],
      ['Revise sus facturas', 'Mire factura por factura a quién y de qué. Lo que se cobró en efectivo de facturas electrónicas (FVE) es lo que entrega; las ventas ING de la droguería no entran en su caja.'],
      ['Movimientos de caja', 'Con «Agregar movimiento» registre la base, los gastos y las entradas del día: tipo, descripción clara y valor exacto. Si se equivocó, quítelo y vuelva a escribirlo.'],
      ['Transferencias', 'Marque bien qué se pagó por transferencia: lo que entra por transferencia no está en el efectivo.'],
      ['Cuenta final', 'Al final sale lo que debe entregar. Cuente el efectivo y si no cuadra, avise a gerencia el mismo día. Cuando gerencia la revisa, la marca LIQUIDADO.']],
      preguntas: [
        ['¿Las ventas ING de la droguería entran en su caja?', ['No', 'Sí', 'Solo los sábados'], 0],
        ['¿Dónde registra un gasto pagado con plata de la caja?', ['En «Agregar movimiento», tipo gasto', 'En ningún lado', 'En el WhatsApp'], 0]] },
    calidad: { titulo: 'Calidad y seguridad del paciente', pasos: [
      ['Reportar un evento', 'Cualquier evento adverso o incidente se reporta con «Reportar un evento». Reportar no es castigar: es aprender.'],
      ['PQRS', 'Las peticiones, quejas, reclamos y sugerencias se registran en «Registrar PQRS». El plazo de respuesta es de 15 días hábiles.'],
      ['Semáforo', 'Verde: a tiempo. Naranja: vence en 3 días o menos. Rojo: vencida.'],
      ['Lo que toca hacer', 'Revise «Lo que toca hacer», indicadores, habilitación, PAMEC y encuestas.']],
      preguntas: [['¿Cuál es el plazo para responder una PQRS?', ['15 días hábiles', '1 año', 'No hay plazo'], 0], ['Reportar un evento adverso sirve para…', ['Aprender y evitar que se repita', 'Castigar', 'Nada'], 0]] },
    tcal: GEN('Tablero de calidad'),
    ambiente: { titulo: 'Temperatura y humedad', pasos: [
      ['Dos registros al día', 'Registre temperatura y humedad en la mañana y en la tarde.'],
      ['Nevera', 'Si hay nevera con medicamentos, registre la temperatura actual, mínima y máxima.'],
      ['Fuera de rango', 'Si algo sale fuera de rango, describa qué hizo: gerencia recibe el aviso.'],
      ['Quién registra', 'Escriba quién hizo el registro.']],
      preguntas: [['¿Cuántos registros se hacen al día?', ['Dos: mañana y tarde', 'Uno al mes', 'Ninguno'], 0], ['Si sale fuera de rango, ¿qué hace?', ['Describo qué hice; gerencia recibe el aviso', 'Nada', 'Lo borro'], 0]] },
    cumple: { titulo: 'Cumplimiento normativo', pasos: [
      ['Calendario', 'Todos los reportes y obligaciones de AMI SALUD y Tatamá: qué toca, cuándo vence, cómo se hace y dónde quedó la evidencia.'],
      ['Resolución 256', 'Los indicadores de calidad se calculan con los datos de la app y sirven para el reporte en PISIS.'],
      ['Evidencia', 'Cada obligación cumplida debe tener su evidencia guardada.'],
      ['Vencimientos', 'Revise lo que vence pronto y avise a gerencia si no alcanza.']],
      preguntas: [['¿Qué debe tener cada obligación cumplida?', ['Su evidencia guardada', 'Nada', 'Una foto mía'], 0], ['¿Para qué sirven los indicadores de la Resolución 256?', ['Para el reporte en PISIS', 'Para nada', 'Para la nómina'], 0]] },
    tatama: GEN('Tatamá'), th: GEN('Talento humano'), talento: GEN('Asistencia del personal'), cartera: GEN('Cartera'), conta: GEN('Contabilidad gerencial'),
    missol: { titulo: 'Mis solicitudes', pasos: [
      ['Qué puede pedir', 'Vacaciones, permisos, o dejar una inquietud, queja o sugerencia para gerencia.'],
      ['Vacaciones', 'Llene y firme el formato F-08 aquí mismo, con al menos 15 días hábiles de anticipación.'],
      ['Permisos', 'Llene y firme el formato F-02, con 3 días hábiles de anticipación, salvo calamidad o urgencia.'],
      ['Respuesta', 'La respuesta de gerencia le llega aquí mismo, en el historial.']],
      preguntas: [['¿Con cuánta anticipación pide vacaciones?', ['Al menos 15 días hábiles', 'El mismo día', '1 hora'], 0], ['¿Dónde le llega la respuesta?', ['Aquí mismo, en el historial', 'No llega', 'Por carta'], 0]] },
    mensajes: GEN('Mensajes'), tareas: GEN('Tareas'), tablero: GEN('Tablero de gerencia'), procs: { titulo: 'Procedimientos, servicios y medicamentos a mano', pasos: [
      ['Para qué sirve', 'Aquí quedan los procedimientos, servicios y medicamentos que hacemos o vendemos y que NO están en Manager. Así nada se queda sin cobrar ni sin pagar al profesional.'],
      ['Buscar primero', 'Antes de agregar, búsquelo en la lista al registrar: si ya existe (de Manager o agregado antes), use ese. No lo cree dos veces.'],
      ['Agregar a mano', 'Toque «✍️ Agregar a mano» (aquí o en Registrar paciente). Escriba el nombre claro, la sección (Procedimientos, Medicamentos e insumos, Dermatología…), el profesional que lo hace y el valor cobrado a particular, a TTP y a convenio.'],
      ['Valor pagado al profesional', 'Es obligatorio: valor fijo en pesos, porcentaje del valor cobrado, o «No se le paga a nadie» si es un medicamento, un insumo o lo hace la clínica.'],
      ['Gerencia lo cuadra', 'Lo que usted agrega queda «Por revisar». Gerencia lo cuadra con el CUPS o con el código de Manager y lo aprueba. Mientras tanto ya lo puede usar al registrar.']],
      preguntas: [
        ['¿Qué hace antes de agregar algo a mano?', ['Buscarlo en la lista para no repetirlo', 'Nada, lo crea de una vez', 'Llamar al proveedor'], 0],
        ['Es un medicamento que no lo aplica ningún profesional. ¿Qué escoge en «valor pagado al profesional»?', ['No se le paga a nadie', 'Valor fijo de $50.000', 'Lo deja en blanco'], 0],
        ['¿Quién lo cuadra con el CUPS?', ['Gerencia', 'El paciente', 'Nadie'], 0]] }, nomina: GEN('Nómina'), personal: GEN('Personal con acceso')
  };
  /* Cursos más completos según el cargo */
  const C_ROL = {
    CALIDAD: {
      calidad: { titulo: 'Calidad y seguridad del paciente · jefe de calidad', pasos: [
        ['Su pantalla de trabajo', 'Calidad reúne todo el sistema en una sola pantalla: lo que va bien, lo que toca hacer y lo que está atrasado. Usted y gerencia son las únicas que pueden editar aquí.'],
        ['Eventos de seguridad del paciente', 'Con «⚠️ Reportar un evento» se registra cualquier incidente o evento adverso. En «Eventos de seguridad del paciente» les hace el análisis y el seguimiento. Reportar es aprender, no castigar.'],
        ['PQRS', '«🗣 Registrar PQRS» para peticiones, quejas, reclamos y sugerencias. El plazo de respuesta es de 15 días hábiles. Semáforo: verde a tiempo, naranja vence en 3 días o menos, rojo vencida. El «📬 Buzón para pacientes» recibe las que llegan por la página.'],
        ['Lo que toca hacer', '«✅ Lo que toca hacer» le muestra las tareas y obligaciones de calidad con su fecha: reportes, autoevaluación, PAMEC, residuos, alertas INVIMA, temperatura. Atienda primero las vencidas.'],
        ['Habilitación y PAMEC', '«🏛 Habilitación (Resolución 3100)» muestra cuánto cumple la clínica (cumple, parcial, no cumple) por estándar. «🔁 PAMEC» lleva el ciclo de auditoría para el mejoramiento.'],
        ['Encuesta de satisfacción (Res. 256)', 'La encuesta se envía por WhatsApp a TTP, particulares y convenios después de cada atención. Con «🔗 Copiar enlace de la encuesta» la puede compartir. Satisfacción y recomendación = respuestas 4 y 5.'],
        ['Comités y Liga de la calidad', 'En «👥 Comités» ve los comités programados y sus actas. La «🏆 Liga de la calidad» muestra cómo va cada área.'],
        ['Indicadores de la Resolución 256', 'Al final de Calidad está la tarjeta de indicadores por semestre: oportunidad de citas, inasistencia, satisfacción, PQRS y eventos. Escoja el semestre y descárguela en Excel o PDF para el reporte.'],
        ['Documentos y soportes', 'Todo queda en una sola carpeta del Drive: «CALIDAD AMI SALUD 2025». No cree carpetas aparte: así todos trabajan sobre lo mismo.'],
        ['Mientras se pasa todo', 'Las actas, las tareas detalladas y la calificación de criterios de habilitación siguen en el módulo completo de Calidad del 360. El enlace está al final de esta pantalla.']],
        preguntas: [
          ['¿Cuál es el plazo para responder una PQRS?', ['15 días hábiles', '30 días calendario', 'Un año'], 0],
          ['En la encuesta de satisfacción, ¿qué respuestas cuentan como satisfecho?', ['Las respuestas 4 y 5', 'Solo la 5', 'De la 1 a la 3'], 0],
          ['Una PQRS aparece en naranja. ¿Qué significa?', ['Vence en 3 días o menos', 'Ya está vencida', 'Está cerrada'], 0],
          ['¿Dónde se guardan los documentos del programa de calidad?', ['En una sola carpeta del Drive: CALIDAD AMI SALUD 2025', 'Cada quien en su carpeta', 'En el escritorio del computador'], 0],
          ['Reportar un evento adverso sirve para…', ['Aprender y evitar que se repita', 'Buscar a quién castigar', 'Nada'], 0]] },
      tcal: { titulo: 'Tablero de calidad', pasos: [
        ['Para qué sirve', 'El tablero calcula solo los indicadores de la Resolución 256 de 2016 con los datos de la plataforma: satisfacción global, recomendaría, oportunidad de la cita por especialidad, PQRS respondidas a tiempo y eventos adversos.'],
        ['Metas y semáforo', 'Cada tarjeta muestra el valor y su semáforo frente a la meta: satisfacción y recomendación 90 %, oportunidad de medicina general 3 días, especialistas 15 días y PQRS a tiempo 100 %.'],
        ['Oportunidad de la cita', 'Se calcula con los días entre la solicitud y la cita. Mire el detalle por especialidad para saber cuál se está demorando.'],
        ['Gráficas y ficha mensual', 'Las gráficas muestran la tendencia mes a mes. La «Ficha de indicadores (Res. 256) por mes» se descarga en Excel para el reporte.'],
        ['Plan de mejora', 'Cuando un indicador no cumple, abra una acción en «🛠 Plan de mejora» con responsable y fecha, y vaya marcando el avance hasta cerrarla.'],
        ['Recordatorios y documentos', '«🔔 Recordatorios de calidad» le avisa las obligaciones que vencen. En «📁 Documentos del programa de calidad» están los documentos vigentes del Drive.']],
        preguntas: [
          ['¿Cuál es la meta de oportunidad para medicina general?', ['3 días', '30 días', '1 día'], 0],
          ['Un indicador no cumple la meta. ¿Qué hace?', ['Abro una acción en el plan de mejora con responsable y fecha', 'Lo dejo así', 'Borro el indicador'], 0],
          ['¿Con qué se calcula la oportunidad de la cita?', ['Con los días entre la solicitud y la cita', 'Con la edad del paciente', 'Con el valor de la consulta'], 0]] },
      cumple: { titulo: 'Cumplimiento normativo', pasos: [
        ['Calendario de obligaciones', 'Todos los reportes y obligaciones de AMI SALUD y Tatamá en un calendario: qué toca, cuándo vence, cómo se hace y dónde queda la evidencia.'],
        ['Cumplir una obligación', 'Al cumplirla, márquela y deje la evidencia (archivo o enlace). Sin evidencia no cuenta como cumplida ante una visita.'],
        ['Resolución 256 y PISIS', 'Los indicadores de calidad del trimestre se calculan aquí y se descarga el archivo plano para cargarlo en PISIS.'],
        ['Vencimientos', 'Revise cada semana lo que vence. Si algo no alcanza, avise a gerencia antes de la fecha.']],
        preguntas: [
          ['¿Qué necesita una obligación para contar como cumplida?', ['Su evidencia guardada', 'Solo marcarla', 'Nada'], 0],
          ['¿Para qué sirve el archivo plano de la Resolución 256?', ['Para cargarlo en PISIS', 'Para la nómina', 'Para imprimir recibos'], 0]] }
    },
    ADMINISTRATIVO_TTP: {
      ttp: { titulo: 'Usuarios TTP · administración de tarjetas', pasos: [
        ['Su papel', 'Usted administra las tarjetas TTP: además de registrar pagos, crea cotizantes, edita datos, maneja el núcleo familiar, cambia tarifas, retira o bloquea y aprueba lo que piden los usuarios desde el portal. Solo usted y gerencia pueden hacerlo.'],
        ['Buscar, filtrar y leer la ficha', 'Busque por cédula o nombre y use los filtros (Al día, En mora, Bloqueados, Retirados, Nuevos del mes). En la ficha mire la deuda, los meses vencidos, «Pagado hasta», el ahorro del núcleo y la línea de tiempo (✓ pagado, ½ abono, ! en mora).'],
        ['Nuevo cotizante', 'Con «＋ Nuevo cotizante» llene: cédula del titular, nombres y apellidos, celular (WhatsApp), dirección, correo (opcional), número de tarjeta, fecha de ingreso, tarifa mensual y beneficiarios. Tarifas: 1 a 2 personas $33.000, 3 a 6 personas $66.000 y cada persona adicional $11.000. Se programan 12 meses desde el ingreso. Antes, busque la cédula: no cree tarjetas repetidas.'],
        ['Núcleo familiar', '«👪 Agregar beneficiario» con nombre, documento y parentesco. Para sacar a alguien use «✕ Retirar del núcleo»: queda en «Retirados del núcleo» con la fecha, no se borra.'],
        ['Cambiar tarifa', '«💲 Cambiar tarifa» aplica la nueva tarifa de ahí en adelante a los meses programados. El sistema le muestra la tarifa vigente según el número de personas; las tarifas antiguas se respetan salvo orden de gerencia.'],
        ['Retiro, bloqueo y reactivación', '«🚪 Retiro / bloqueo» deja la fecha de retiro (sirve para saber cuántos se retiran cada mes). «♻️ Reactivar» vuelve a activar la tarjeta. Nunca borre una tarjeta.'],
        ['Registrar pagos', '«💵 Registrar pago»: valor, medio (efectivo, transferencia, Nequi o mixto) y meses (automático = los más antiguos primero, o escoger meses). Revise «Así queda» y confirme. Envíe el recibo por WhatsApp.'],
        ['Pagos en línea', 'Si la ficha dice que tiene pagos en línea aprobados sin aplicar, toque «Aplicar ahora» para que queden en los meses.'],
        ['Solicitudes del portal', 'En «📨 Solicitudes del portal» llegan los cambios que piden los usuarios (datos, beneficiarios). Nada cambia en la tarjeta hasta que usted toque «Aprobar y aplicar». Verifique con el titular antes de aprobar; si algo no cuadra, toque «No aprobar» y llámelo.'],
        ['Indicadores y reportes', '«📊 Indicadores», «🧾 Facturación del mes», «📒 Cartera por edades», «🎁 Referidos» y «📤 Reportes» le muestran cómo va la tarjeta: recaudo, mora, nuevos y retiros. «🔁 Por pasar al 360» muestra lo que falta copiar a la hoja vieja mientras se usen las dos.']],
        preguntas: [
          ['Un usuario pidió desde el portal agregar a su hija. ¿Cuándo queda en la tarjeta?', ['Cuando usted toca «Aprobar y aplicar»', 'De inmediato, solo', 'Nunca'], 0],
          ['Una familia de 4 personas se afilia. ¿Qué tarifa mensual le corresponde?', ['$66.000', '$33.000', '$11.000'], 0],
          ['Al retirar a un beneficiario del núcleo…', ['Queda en «Retirados del núcleo» con la fecha, no se borra', 'Se borra para siempre', 'Se le cobra una multa'], 0],
          ['Al cambiar la tarifa de un cotizante…', ['La nueva tarifa se aplica de ahí en adelante a los meses programados', 'Cambia todos los meses ya pagados', 'No cambia nada'], 0],
          ['Antes de crear un cotizante nuevo, ¿qué revisa?', ['Que la cédula no exista ya', 'Que tenga carro', 'Nada'], 0],
          ['La ficha dice que hay pagos en línea aprobados sin aplicar. ¿Qué hace?', ['Toco «Aplicar ahora» para que queden en los meses', 'Los ignoro', 'Los borro'], 0]] },
      afiliaciones: { titulo: 'Afiliaciones y solicitudes TTP', pasos: [
        ['Formulario en línea', 'Las personas llenan sus datos y los de su familia desde el celular. Aquí llegan con la tarifa calculada.'],
        ['Gestionar cada afiliación', 'Llame a la persona, revise los datos y cambie el estado: NUEVA → CONTACTADA → AFILIADA. Use RECHAZADA si no procede y DUPLICADA si ya tenía tarjeta.'],
        ['Afiliar', 'Al quedar AFILIADA, verifique que la tarjeta quedó creada en Usuarios TTP con el núcleo completo y cobre el primer mes.'],
        ['Cambios pedidos desde el portal', 'En «Cambios pedidos por usuarios TTP» aparecen las solicitudes del portal «Mi AMI SALUD». Nada cambia en la tarjeta hasta que usted lo apruebe.'],
        ['Compartir', 'Use «Copiar enlace» o el «Código QR» para enviar el formulario por WhatsApp o mostrarlo en la recepción.']],
        preguntas: [
          ['Si una persona ya tenía tarjeta y vuelve a llenar el formulario, ¿qué estado le pone?', ['DUPLICADA', 'AFILIADA', 'NUEVA'], 0],
          ['Después de llamar a una persona nueva, el estado pasa a…', ['CONTACTADA', 'RECHAZADA', 'BORRADA'], 0],
          ['Los cambios pedidos desde el portal se aplican…', ['Cuando usted los aprueba', 'Solos', 'Nunca'], 0]] }
    }
  };
  const LIBRES = ['mi', 'seguridad', 'cuadros'];
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `.cu-fondo{position:fixed;inset:0;background:#05221ccc;backdrop-filter:blur(4px);z-index:8800;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto}
  .cu-caja{background:#fff;border-radius:22px;max-width:600px;width:100%;padding:22px;box-shadow:0 30px 80px #0007}
  .cu-top{display:flex;align-items:center;gap:10px;margin-bottom:6px}.cu-top i{font-style:normal;font-size:30px}
  .cu-top b{display:block;color:var(--v);font-size:19px}.cu-top small{color:var(--n);font-weight:800;letter-spacing:.5px}
  .cu-barra{height:6px;background:#e3f1ed;border-radius:9px;overflow:hidden;margin:10px 0 14px}.cu-barra div{height:100%;background:linear-gradient(90deg,#0f6f5c,#13a37f);transition:width .3s}
  .cu-paso h3{margin:0 0 6px;color:#0b4f43}.cu-paso p{font-size:16px;line-height:1.55;margin:0}
  .cu-op{display:block;width:100%;text-align:left;border:2px solid #e3f1ed;background:#fff;border-radius:12px;padding:11px 12px;margin:6px 0;font:inherit;cursor:pointer}
  .cu-op.sel{border-color:#0f6f5c;background:#f3f9f7}.cu-op.mal{border-color:#c0392b;background:#fdecea}.cu-op.ok{border-color:#0f6f5c;background:#e7f6f1}
  .cu-acc{display:flex;gap:8px;justify-content:space-between;margin-top:16px;flex-wrap:wrap}`;
  document.head.appendChild(css);

  let HECHOS = null;
  async function hechos(){ if (HECHOS) return HECHOS; const { data, error } = await sb.rpc('mis_cursos'); HECHOS = new Set(error ? [] : (data || [])); return HECHOS; }

  function curso(t){
    return new Promise(res => {
      const rolC = (() => { try { return C_ROL[YO.rol] && C_ROL[YO.rol][t]; } catch (e) { return null; } })();
      const c0 = rolC || C[t] || GEN(typeof TITULOS !== 'undefined' && TITULOS[t] || t);
      const c = { titulo: c0.titulo, pasos: c0.pasos, preguntas: c0.preguntas.map(q => { const ord = q[1].map((_, j) => j).sort(() => Math.random() - .5); return [q[0], ord.map(j => q[1][j]), ord.indexOf(q[2])]; }) };
      const total = c.pasos.length + 1; let i = 0, resp = {};
      const d = document.createElement('div'); d.className = 'cu-fondo'; document.body.appendChild(d);
      const ger = (() => { try { return YO && YO.rol === 'GERENCIA'; } catch (e) { return false; } })();
      const pintar = () => {
        const enPreg = i >= c.pasos.length;
        let cuerpo = '';
        if (!enPreg) { const p = c.pasos[i]; cuerpo = '<div class="cu-paso"><h3>' + (i + 1) + '. ' + E(p[0]) + '</h3><p>' + E(p[1]) + '</p></div>'; }
        else cuerpo = '<div class="cu-paso"><h3>✍️ Compruebe lo aprendido</h3><p class="muted" style="font-size:14px;margin-bottom:6px">Responda bien todas para poder usar el módulo.</p>' +
          c.preguntas.map((q, k) => '<div style="margin-top:10px"><b>' + (k + 1) + '. ' + E(q[0]) + '</b>' + q[1].map((o, j) => '<button class="cu-op' + (resp[k] === j ? ' sel' : '') + '" data-q="' + k + '" data-o="' + j + '">' + E(o) + '</button>').join('') + '</div>').join('') + '<div id="cuMsg" style="margin-top:8px"></div></div>';
        d.innerHTML = '<div class="cu-caja"><div class="cu-top"><i>🎓</i><div><small>CURSO DE NAVEGACIÓN · OBLIGATORIO LA PRIMERA VEZ</small><b>' + E(c.titulo) + '</b></div></div>' +
          '<div class="cu-barra"><div style="width:' + Math.round(((i + 1) / total) * 100) + '%"></div></div>' + cuerpo +
          '<div class="cu-acc"><span>' + (i > 0 ? '<button class="btn sec" id="cuAtras">← Atrás</button>' : '<button class="btn sec" id="cuSalir">' + (document.body.classList.contains('modo-cuadros') ? 'Volver a mis cuadros' : 'Volver a Mi espacio') + '</button>') + (ger ? ' <button class="btn sec peq" id="cuSaltar">Saltar (gerencia)</button>' : '') + '</span>' +
          (enPreg ? '<button class="btn" id="cuFin">Terminar curso</button>' : '<button class="btn" id="cuSig">Siguiente →</button>') + '</div></div>';
        const q = s => d.querySelector(s);
        if (q('#cuAtras')) q('#cuAtras').onclick = () => { i--; pintar(); };
        if (q('#cuSalir')) q('#cuSalir').onclick = () => { d.remove(); res(false); };
        if (q('#cuSaltar')) q('#cuSaltar').onclick = () => { d.remove(); res(true); };
        if (q('#cuSig')) q('#cuSig').onclick = () => { i++; pintar(); };
        d.querySelectorAll('.cu-op').forEach(b => b.onclick = () => { resp[+b.dataset.q] = +b.dataset.o; pintar(); });
        if (q('#cuFin')) q('#cuFin').onclick = async () => {
          if (Object.keys(resp).length < c.preguntas.length) { q('#cuMsg').innerHTML = '<div class="aviso mal">Responda todas las preguntas.</div>'; return; }
          const malas = c.preguntas.map((p, k) => resp[k] === p[2] ? null : k).filter(x => x !== null);
          if (malas.length) {
            d.querySelectorAll('.cu-op').forEach(b => { const k = +b.dataset.q, j = +b.dataset.o; if (resp[k] === j) b.classList.add(j === c.preguntas[k][2] ? 'ok' : 'mal'); });
            q('#cuMsg').innerHTML = '<div class="aviso mal">Tiene ' + malas.length + ' respuesta(s) por corregir. Repase los pasos con «← Atrás» y vuelva a intentarlo.</div>'; return;
          }
          const { error } = await sb.rpc('curso_aprobar', { p_modulo: t, p_puntaje: 100 });
          if (error) { q('#cuMsg').innerHTML = '<div class="aviso mal">No se guardó: ' + E(error.message) + '</div>'; return; }
          HECHOS && HECHOS.add(t); d.remove(); toast('🎓 ¡Curso aprobado! Ya puede usar «' + c.titulo + '».'); res(true);
        };
      };
      pintar();
    });
  }

  const irOriginal = window.irA;
  if (typeof irOriginal === 'function') window.irA = async function(t){
    if (LIBRES.indexOf(t) >= 0 || window.CZ_VISTA || (typeof YO !== 'undefined' && YO && YO.rol === 'GERENCIA') || new URLSearchParams(location.search).get('pantalla')) return irOriginal.apply(this, arguments);
    const h = await hechos();
    if (h.has(t)) return irOriginal.apply(this, arguments);
    const ok = await curso(t);
    if (ok) return irOriginal.apply(this, arguments);
    return irOriginal.call(this, document.body.classList.contains('modo-cuadros') ? 'cuadros' : 'mi');
  };
  window.cuCursos = C;
  /* v233 · curso de una parte de un módulo: la primera vez es obligatorio; con «otra» se repasa cuando quieran */
  window.cuCurso = async (t, otra) => { if (!otra && (window.CZ_VISTA || (YO && YO.rol === 'GERENCIA') || (await hechos()).has(t))) return true; return curso(t); };

  /* Gerencia: avance de los cursos */
  async function panel(){
    try { if (!YO || YO.rol !== 'GERENCIA') return; } catch (e) { return; }
    const hero = document.querySelector('#t-mi .mi-hero'); if (!hero) return;
    let card = document.getElementById('cuGer');
    if (!card) { card = document.createElement('div'); card.id = 'cuGer'; card.className = 'card'; card.style.marginBottom = '14px'; (document.getElementById('acGer') || document.getElementById('pfGer') || hero).insertAdjacentElement('afterend', card); }
    const { data, error } = await sb.rpc('ger_cursos_avance');
    if (error) { card.innerHTML = '<h3 style="margin:0;color:var(--v)">🎓 Cursos de navegación</h3><p class="muted">' + E(error.message) + '</p>'; return; }
    const L = data || [];
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0;color:var(--v)">🎓 Cursos de navegación</h3><button class="btn sec peq" id="cuVer">Ver avance</button></div><p class="muted" style="margin:4px 0 0">Cada funcionario aprueba el curso de cada módulo la primera vez que lo abre.</p>' +
      '<div id="cuTab" class="oculto" style="overflow:auto;margin-top:8px"><table class="pf-lista"><tr><th>Funcionario</th><th>Cursos aprobados</th><th></th></tr>' +
      L.map(x => '<tr><td><b>' + E(x.nombre) + '</b><br><small class="muted">' + E((x.rol || '').replace(/_/g, ' ')) + '</small></td><td>' + (x.modulos.length ? x.modulos.map(m => '<span class="mi-chip" style="background:#e7f6f1;color:#0b4f43;margin:2px;display:inline-block">' + E((C[m] && C[m].titulo) || m) + '</span>').join('') : '<span class="muted">Ninguno todavía</span>') + '</td><td>' + (x.modulos.length ? '<button class="btn sec peq" data-cu-rei="' + x.personal_id + '">Repetir todos</button>' : '') + '</td></tr>').join('') + '</table></div>';
    card.querySelector('#cuVer').onclick = () => card.querySelector('#cuTab').classList.toggle('oculto');
    card.querySelectorAll('[data-cu-rei]').forEach(b => b.onclick = async () => { if (!confirm('¿Pedirle que repita todos los cursos la próxima vez que abra cada módulo?')) return; const { error } = await sb.rpc('ger_curso_reiniciar', { p_personal_id: +b.dataset.cuRei, p_modulo: null }); toast(error ? 'No se pudo: ' + error.message : '✓ Listo.'); panel(); });
  }
  const origMi = window.cargarMi;
  if (typeof origMi === 'function') window.cargarMi = async function(){ const r = await origMi.apply(this, arguments); setTimeout(panel, 700); return r; };
})();
