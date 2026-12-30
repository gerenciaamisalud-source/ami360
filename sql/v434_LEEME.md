# v434 · «Engranaje» de existencias 360 ↔ Mercado Libre ↔ página (30 dic 2026)

## Dónde se rompía la cadena
| Venta en… | Qué pasaba en el 360 | Qué faltaba |
|---|---|---|
| **Mostrador (ING/FEV del 360)** | `farm_venta_aplicar` baja `farm_stock` y escribe `farm_kardex`. | Nadie encolaba `ML_STOCK`/`PAGINA_STOCK`: ML y la página seguían mostrando lo de antes. Hoy solo se encola al **confirmar una recepción Tatamá** (`tatama_t_online`) o a mano desde el panel. |
| **Mercado Libre** | `ml-pedidos` (cada 5 min) la carga en `pagina_pedidos` (id = N.º de orden, sin duplicar) y `zz_ped_reserva_t` la aparta, así que `stock_online_` baja. | Nada empujaba la nueva existencia a **la página**. |
| **Página** | El fragmento de WordPress llama a `pagina_recibir` → `pagina_pedidos` → apartado. | Nada empujaba la nueva existencia a **Mercado Libre**. |

Además, en `precios-sync` (v399/v401):
1. **Existencia 0 no se escribía en ML**: quedaba ERROR «Sin existencia… Mercado Libre no se cambió» y la publicación seguía vendiendo lo que no hay.
2. **No convertía unidades**: subía las unidades del 360 tal cual (tabletas), y la página y ML venden cajas (regla de Edwin: cantidad = existencia ÷ unidades de la presentación).
3. **Publicaciones que no son de catálogo**: nunca se tocaban, ni siquiera para bajar la existencia después de una venta.
4. **Productos de usuario (MCOU…)**: `/items` da 403; no había ruta por `/user-products/{id}/stock`.

## Qué trae v434
- `sql/v434_engranaje.sql` (solo agrega; no reemplaza nada existente):
  - `eng_config` (encendido/apagado, prueba por códigos, reglas), `canal_unidades` (unidades por canal que pone gerencia), `eng_ux_usado`, `eng_ventas_canal` (registro único por canal + N.º de orden), `eng_log`. Todas con RLS y REVOKE a anon/authenticated.
  - Disparadores **nuevos** (no se tocan los que ya existen): `zzz_eng_kardex_ins/upd` en `farm_kardex`, `zzz_eng_tkardex_ins/upd` en `tatama_kardex` (si tiene `codigo` y `origen`), `zzz_eng_pedido_t` en `pagina_pedidos`. Encolan **un solo** pendiente por código y canal en `precios_cola` (`por = 'ENGRANAJE'`). Cualquier error queda en `eng_log` y **nunca tumba la venta**.
  - Solo encola si el producto está enlazado de forma segura (enlace confirmado, foto, SKU o código de barras; **sin** parecidos por nombre).
  - Funciones: `eng_activar`, `canal_ux_poner`, `eng_reencolar` (sincronización completa), `eng_auditoria` (para el agente auditor de las 5 p. m.). Todas SECURITY DEFINER con `search_path`.
  - Queda **APAGADO** (`eng_config.activo = false`).
- `edge_precios_sync_v434.ts` (copia del original con cambios marcados «v434»; el original `edge_precios_sync.ts` no se tocó):
  - Existencia = `stock_online_` (ya resta apartados) ÷ unidades del canal. Unidades: 1) `canal_unidades` de gerencia; 2) si el producto tiene presentación en el 360 (`farm_presentacion`, v414) se toma la cantidad del título del canal («x30 tab», «C*10 cap»…); 3) si no, la caja del 360; 4) si el 360 no maneja presentación, 1 a 1.
  - Escribe 0 (ML pausa sola por falta de existencia; la página queda «agotado»).
  - MCOU… y publicaciones con `user_product_id` → `/user-products/{id}/stock/type/selling_address` con `x-version`.
  - No catálogo: deja **bajar** (nunca subir) si `ml_bajar_no_catalogo = true`.
  - Precios (`ML`, `PAGINA`): **sin cambios** (lo que Edwin pone a mano manda).
  - Acción nueva `empujar {codigo, seco}` (solo gerencia, no por cron). Hasta 60 filas por pasada (antes 30).
- Revisado: `deno check` OK en los dos .ts; el SQL se corrió completo en un Postgres 16 de prueba con tablas simuladas: apagado no encola; encendido encola 1 por código y canal; no duplica; respeta `solo_codigos`; pedido repetido = 1 solo registro; un código sin enlace no encola.

## Instalar
1. En Supabase › SQL: respaldo `create table ami360.bk_precios_cola_v434 as select * from ami360.precios_cola;` (con RLS y REVOKE como siempre).
2. Antes de correr, mirar que el apartado de pedidos sea kardex `origen='PED'`, `ref = id del pedido`: `select pg_get_functiondef('ami360.ped_reserva_t_()'::regprocedure);` (solo lo usa `eng_auditoria` para «pedidos sin apartado»).
3. Correr `sql/v434_engranaje.sql`. Debe terminar con «ok v434 (instalado APAGADO…)». Si sale el aviso «tatama_kardex sin columnas…», Tatamá no dispara (avísele a Claude).
4. Publicar `edge_precios_sync_v434.ts` **como el código de la función `precios-sync`** (la misma; no crear otra que lea la misma cola, porque se pisarían). El cron de cada 15 min sigue igual.

## Probar con 1 producto
1. Escoger un producto enlazado a los dos canales, p. ej. el de la caja x35 (`02400015`).
2. En seco (no escribe): `POST precios-sync {"accion":"empujar","codigo":"02400015"}` con sesión de gerencia. Revisar: existencia del 360, unidades (fuente) y lo que quedaría en ML y en la página.
3. Si las unidades no cuadran: `select ami360.canal_ux_poner('02400015','PAGINA',35);` (o `'ML'`).
4. De verdad: `{"accion":"empujar","codigo":"02400015","seco":false}` y verificar en ML y en la página.
5. Encender solo para ese producto: `select ami360.eng_activar(true, array['02400015']);` Hacer una venta de prueba de 1 unidad en el mostrador → en `precios_cola` deben salir `ML_STOCK` y `PAGINA_STOCK` con `por='ENGRANAJE'` → en ≤15 min ML y la página bajan.
6. Encender todo: `select ami360.eng_activar(true, null);` y luego `select ami360.eng_reencolar();` (sincronización completa; la cola sale en tandas de 60 cada 15 min).
7. Apagar en cualquier momento: `select ami360.eng_activar(false);`

## Riesgos
- **Unidades**: si el título del canal o la caja del 360 engañan, la cantidad sale mal. Lo que no se pone en `canal_unidades` dice «deducido…» en el detalle de la cola. Revisar los primeros días.
- **`stock_online_` suma Famisalud 010 + Tatamá 013 comercial** (y lo institucional marcado «Sí»), no la bodega 009. Es la misma cuenta que ya se usaba; si Edwin quiere otra, se cambia allá.
- **Retraso**: ML entra al 360 cada 5 min y la cola corre cada 15 min. En ese rato se puede vender la misma unidad en los dos canales. Se puede bajar el cron de precios-sync a 5 min.
- **Ventas ML/página sin emparejar** (SKU que no está en `prod_enlace`): no hay apartado hasta el ING, así que el 360 no baja todavía. `eng_auditoria().pedidos_sin_apartado` los muestra.
- **ML**: la ruta de productos de usuario (`/user-products/…/stock`, `x-version`) se escribió según la documentación vigente de ML y no se ha probado con la cuenta real. Si falla, queda ERROR con el mensaje de ML.
- **Avisos**: cada ERROR nuevo manda 1 mensaje a gerencia (`precios_cola_marcar`, así estaba). El engranaje no repite un mismo error del mismo producto en 2 h.
- **Regla «solo lo verificado»** (orden 92, habilidad de la página): v434 **no** la aplica a la existencia. Está pendiente de que Edwin decida.
