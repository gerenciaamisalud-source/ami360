-- v384 · 29-dic-2026 · Ficha regulatoria de cada producto (CUM, IUM con niveles, ATC, principio, concentración, forma, INVIMA con vencimiento y estado,
-- riesgo de dispositivos, almacenamiento, cadena de frío, control especial, precio regulado) + descripción completa en facturas TAT y de dispensación. YA APLICADO.
-- Registro de lo ejecutado en el editor SQL (las definiciones completas están en la base: select pg_get_functiondef('ami360.<función>'::regproc)).

-- Respaldos (RLS, sin acceso anon/authenticated)
--   ami360.bk_med_codigos_20261229ficha (1066 filas, antes de tocar med_codigos) · ami360.bk_rips_config_20261229ficha
-- precios_regulados estaba vacía (sin respaldo).

-- Columnas nuevas en med_codigos (solo agrega; principio/concentracion/forma/atc/atc_desc/ium ya existían y se reutilizan)
alter table ami360.med_codigos add column if not exists clasif_riesgo text, add column if not exists es_dispositivo boolean, add column if not exists ficha_fuente text,
 add column if not exists ficha_verificada_en timestamptz, add column if not exists invima_vence date, add column if not exists invima_estado text,
 add column if not exists invima_expedicion date, add column if not exists marca text, add column if not exists almacenamiento text, add column if not exists cadena_frio boolean,
 add column if not exists control_especial boolean, add column if not exists ficha_revisar text, add column if not exists ium_n1 text, add column if not exists ium_n2 text,
 add column if not exists ium_n3 text, add column if not exists ium_fuente text, add column if not exists ium_estado text, add column if not exists ium_verificado_en timestamptz;

-- Tablas nuevas (todas con RLS y sin acceso anon/authenticated)
--   med_invima_req (pedidos pg_net a datos.gov.co), med_invima_cum (filas del listado CUM INVIMA: vig i7cb-raxc, ren vgr4-gemg, ven vwwf-4ftk, otr spzp-dfuc; DM y4qt-w6tk)
--   med_ium_sispro (tabla de referencia IUM de SISPRO completa, 34.906 filas, bajada 29-dic con Claude in Chrome; columna ip = principio normalizado)
--   med_ficha_cola (productos nuevos por completar)

-- Funciones
--   med_ficha(p_codigo text) -> jsonb   (authenticated y service_role; la usan recepción, conteo y afacturar). Claves estables:
--     codigo, nombre, marca, titular, laboratorio, principio, principio_activo, concentracion, forma, forma_farmaceutica, via, presentacion, presentacion_invima,
--     contenido, unidad_min, cum, cum_ok, estado_cum, ium, ium_estado (REGISTRA/NO_REGISTRA/PARCIAL/NO_APLICA/SIN_CONSULTAR), ium_texto, ium_verificado,
--     ium_verificado_en, ium_fuente, ium_registra, ium_mostrar_niveles, ium_n1, ium_n2, ium_n3, atc, atc_desc, invima, invima_vence, invima_estado,
--     invima_expedicion, invima_alerta (rojo/amarillo), es_dispositivo, riesgo, clasif_riesgo, almacenamiento, cadena_frio, control_especial, regulado,
--     descripcion_larga, fuente, verificada_en, revisar, completa
--   fe_desc_larga(codigo, nombre, lotes jsonb) -> text  (descripción de factura TAT/dispensación con lote, vence y leyenda de precio regulado)
--   med_universo_() · med_invima_pedir_() · med_invima_recoger_() · med_ficha_completar_(text[]) · med_ium_asignar_(text[]) · med_ficha_cron_() · med_fecha_inv_ · med_reg_norm_ · med_norm_ · num_
--   (las internas con _ al final: sin acceso para anon/authenticated)

-- Productos nuevos: triggers med_ficha_encolar (farm_stock insert; tatama_compra_lineas insert/update de codigo o cum) -> med_ficha_cola
-- Cron: select cron.schedule('ami360_med_ficha', '7,37 0-3,11-23 * * *', 'select ami360.med_ficha_cron_()');  -- cada 30 min de 6 a. m. a 10 p. m.
--   recoge respuestas, completa ficha + IUM, pide al INVIMA lo que falte y deja 1 alerta diaria en ger_notif (tipo INVIMA_REGISTRO, ref invima_alerta:AAAA-MM-DD)
--   con los productos con existencia cuyo registro está vencido/cancelado o vence en < 90 días.
--   Apagar: select cron.unschedule('ami360_med_ficha');

-- Precios regulados: precios_regulados + columnas medicamento, mercado_relevante, id_mr, cantidad, unidad_medida, precio_institucional, margen_ips,
--   precio_comercial_mayorista, precio_final_comercial, unidades_presentacion, precio_max_unidad; índice único (cum, circular).
--   Fuente: MinSalud, datos abiertos «Precio máximo de venta de los medicamentos por presentación comercial» (datos.gov.co nauz-qkjw, act. 17-nov-2026),
--   Circular 22 de 2026 (vigencia 19-ago-2026). precio_max = precio institucional (transacción primaria, secundaria y final institucional); por unidad = / cantidad del CUM.

-- Edge Function afacturar v376 (y su copia afacturar-tat-pruebas): TAT y dispensación usan fe_desc_larga por renglón (<= 300 caracteres; el resto va en
--   informacion_adicional DETALLE). Probado en SETT: SETT900010 y SETT900011 ACEPTADAS. AMI y FAR comercial sin cambios.
