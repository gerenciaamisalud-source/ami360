# v430 · Salida de insumos para la clínica (consumo interno)

Orden de gerencia del 30 dic 2026 (cm_ordenes 132). Archivos: `sql/v430_consumo_interno.sql` y `mod_consumo.js`. **No se ha aplicado ni publicado nada.**

## Qué crea
- **Tablas**: `ami360.consumo_salidas` (cabecera: nro CI-000001, fecha, servicio, funcionario, quién entregó, nota, total a costo, estado ACTIVA/ANULADA, motivo) y `ami360.consumo_salidas_lineas` (bodega, codigo, nombre, lote, fvence, cantidad, costo_unit, costo_total, kardex_id). Secuencia `consumo_salidas_nro_seq`. RLS activado y `REVOKE ALL` a anon y authenticated: solo se entra por las funciones.
- **Funciones públicas** (SECURITY DEFINER, `search_path` fijo, `GRANT EXECUTE` a authenticated):
  - `consumo_registrar(p jsonb) → bigint`: valida, descuenta y devuelve el id. Con `uid` evita duplicados por doble toque.
  - `consumo_anular(p_id, p_motivo) → jsonb`: devuelve el inventario y marca ANULADA (nunca borra).
  - `consumo_listar(p_desde, p_hasta) → jsonb`: salidas con renglones (el costo solo sale para gerencia).
  - `consumo_reporte(p_desde, p_hasta) → jsonb`: solo gerencia. Totales por mes, servicio, funcionario y producto, servicio × mes, frecuencia (entregas, cada cuántos días, cantidad por entrega, consumo diario) y alertas (mes de `p_hasta` > 1,5 × promedio de los 3 meses anteriores, o producto que no se pedía antes; por servicio y para toda la clínica).
  - `consumo_personal() → jsonb`: personal activo para la lista «¿quién lo recibe?».
- **Internas** (sin permiso para nadie): `consumo_puede_()` (= `es_gerencia()` o `farm_puede_ver()`), `consumo_mov_()` (mueve un lote con kardex), `consumo_disp_()` (disponible del lote).

## Función de inventario que se reutiliza y por qué
No hay kardex nuevo. Se usa **el mismo mecanismo de `ami360.tat_mov010_` (v356) y `ami360.tat_inst_mov_` (v399)**: `farm_stock` (bloqueo `for update`, se baja `existen`) + renglón SALIDA en `ami360.farm_kardex` con `origen = 'CONSUMO'` y `ref = CI-xxxxxx`. Esas dos funciones no se pueden llamar directo porque tienen la bodega y el origen fijos (`010/TAT`, `009/TATI`). Por eso `consumo_mov_` es una copia del mismo patrón para 009/010/011.
- Al insertar en `farm_kardex` se disparan solos los triggers que ya existen: `tatama_k_salida` (Tatamá baja si el lote vino por Tatamá, igual que en una venta) y, al anular, `tatama_k_revierte` (Tatamá se repone una sola vez). La anulación copia a `tat_inst_cancelar_`: una ENTRADA de devolución con `revertido = true`, y el renglón original queda `revertido = true`.
- El disponible se cruza con `ami360.inv_lotes_` (que ya resta los apartados de ML y de la página) para no entregar lo que ya está vendido.
- Sin lote = FEFO (primero lo que vence antes; los vencidos no salen). Con lote = sale de ese lote.
- `farm_venta_aplicar` (la función de la facturación) y `farm_ajustar` no están en el repo, así que no se pudo revisar su código. `farm_ajustar` tampoco deja enlazar la salida para anularla después.

## Enganche (falta hacerlo; index.html y sw.js no se tocaron)
1. En `index.html`, después de la línea 3180 (la de `mod_cmproc.js`), agregar:
   `<script src="mod_consumo.js?v=430"></script><!-- v430 · salida de insumos para la clínica (consumo interno; SQL v430) -->`
2. Ojo: el número 430 ya está usado. `sw.js` tiene `const V = 'ami360-v430'` y `index.html` carga `mod_tatama.js?v=430`. Al publicar hay que subir la caché de `sw.js` (por ejemplo a `ami360-v431`) para que los equipos bajen el `index.html` nuevo. `sw.js` no tiene una lista de módulos, así que no hay que agregar `mod_consumo.js` en ningún lado.
3. No hay que hacer nada más: el módulo se engancha solo.
   - **Farmacia**: envuelve `window.farmTop` y agrega el cuadro «🏥 Salida de insumos para la clínica» al final de los cuadros de Farmacia (los de María Danelly y Jessica).
   - **Gerencia**: envuelve `cargarMi` y pone la tarjeta «🏥 Insumos para la clínica» en Mi espacio, debajo de «Órdenes y procesos», con el gasto del mes, las alertas y los botones Registrar, Salidas del mes y «📊 Consumo de la clínica».
   - Todo se abre en una ventana completa (`window.consumoVista('reg' | 'lista' | 'rep')`).
   - También queda `window.farmExtra.consumo`. Si luego se quiere como pestaña de Farmacia, basta con agregar `['consumo','🏥 Insumos clínica']` a la lista de `marco()` en `mod_farmacia.js`.

## Pasos para aplicar y probar
1. Revisar el SQL y correrlo en el editor SQL de Supabase (una sola vez; se puede volver a correr sin problema).
2. Prueba con un producto de poco valor (ver los comentarios al final del SQL):
   - `consumo_registrar` con 1 unidad. Revisar que en `farm_stock` haya bajado 1 y que esté el renglón en `farm_kardex` (origen CONSUMO).
   - Si el lote es de Tatamá, revisar `tatama_kardex`.
3. `consumo_anular` de esa misma salida. Revisar que la existencia vuelva a quedar igual y que el kardex quede revertido.
4. Enganchar `mod_consumo.js`, entrar como farmacia (registrar, listar, anular) y como gerencia (informe, alertas, Excel).

## Riesgos y dudas
- **Unidad y costo**: se descuenta en la misma unidad de `farm_stock.existen` y se valoriza con `farm_stock.costo` del lote. Hay productos por presentación (v414: caja × unidades). Si el costo de alguno está por caja y la existencia por unidad (o al revés), el valor sale mal. Hay que revisarlo con un producto de prueba, por ejemplo el algodón.
- Si un lote no tiene costo, su valor queda en $0.
- No se pudo revisar el código de `farm_puede_ver()`, `inv_lotes_`, `mi_personal_id()` ni `es_gerencia()`: se usan como en v356/v357/v399. Si `inv_lotes_` falla, manda `farm_stock`.
- El kardex que se ve en Farmacia (rpc `farm_kardex`) muestra el origen CONSUMO como lo tenga programado. Puede salir con una etiqueta genérica.
- Farmacia anula hasta 31 días atrás; lo más viejo solo lo anula gerencia. Las entregas se pueden registrar con fecha de hasta 31 días atrás.
- La búsqueda usa `farm_inventario` (la misma del inventario). Solo se muestran 009/010/011 con existencia; Tatamá 013 queda por fuera a propósito.
- El SQL no se ha ejecutado en ninguna base, solo se revisó a mano. El primer error de sintaxis aparecería al correrlo en Supabase.
