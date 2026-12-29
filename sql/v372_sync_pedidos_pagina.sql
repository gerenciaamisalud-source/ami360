-- v372 (SQL) · Sincronización pedidos página ↔ 360 (29 dic 2026)
-- Los pedidos de farmaciaamisalud.com llegan por el fragmento de WordPress que llama a ami360.pagina_recibir (clave en pagina_enlace).
-- Esa función ya hace upsert del estado (cancelado, reembolsado, fallido, completado) y el disparador zz_ped_reserva_t
-- ya libera el apartado con kardex (farm_venta_aplicar, sin doble movimiento porque solo actúa si hay kardex PED sin revertir).
-- Faltaba: si el pedido ya estaba DESPACHADO o FACTURADO (ING/FEV emitida) y luego lo cancelan en la página,
-- el disparador devolvía el apartado al inventario aunque la mercancía ya había salido, y nadie se enteraba.
-- Ahora: en ese caso NO se toca el inventario ni la factura y se crea una alerta para gerencia (ger_notif).

-- Respaldo (hecho antes de cambiar nada)
create table ami360.bk_pagina_pedidos_20261229sync as select * from ami360.pagina_pedidos;
alter table ami360.bk_pagina_pedidos_20261229sync enable row level security;
revoke all on ami360.bk_pagina_pedidos_20261229sync from anon, authenticated;
create table ami360.bk_funciones_20261229sync as select 'ped_reserva_t_'::text nombre, pg_get_functiondef('ami360.ped_reserva_t_()'::regprocedure) def, now() creado;
alter table ami360.bk_funciones_20261229sync enable row level security;
revoke all on ami360.bk_funciones_20261229sync from anon, authenticated;

-- Alerta a gerencia (una sola vez por pedido y estado)
create or replace function ami360.pag_cancel_alerta_(p_id bigint, p_estado text)
returns void language plpgsql security definer set search_path to 'ami360', 'public' as $f$
declare p record; fac text; ref_ text := 'pagcancel:' || p_id || ':' || p_estado;
begin
  if exists (select 1 from ami360.ger_notif where ref = ref_) then return; end if;
  select * into p from ami360.pagina_pedidos where id = p_id;
  select string_agg(coalesce(f.doc,'') || ' ' || f.nro || ' (' || f.estado || ')', ', ') into fac
    from ami360.fac_prueba f where f.ref_ext = p_id::text and (f.estado = 'EMITIDA' or coalesce(f.baja,false));
  insert into ami360.ger_notif (creado, tipo, titulo, detalle, ref, datos, leida)
  values (now(), 'PEDIDO_CANCELADO_DESPACHADO',
    '⚠️ Pedido ' || case when coalesce(p.canal,'PAGINA') = 'ML' then 'de Mercado Libre ' else 'de la página ' end || p_id || ' quedó ' ||
      case p_estado when 'cancelled' then 'CANCELADO' when 'refunded' then 'REEMBOLSADO' else 'FALLIDO' end || ' después de despachado/facturado',
    coalesce(p.cliente->>'nombre','') || ' · $' || to_char(coalesce(p.total,0),'FM999G999G999') ||
      case when p.despachado_en is not null then ' · despachado ' || to_char(p.despachado_en at time zone 'America/Bogota','DD/MM HH24:MI') || coalesce(' por ' || p.despachado_por,'') || coalesce(' · guía ' || p.guia,'') else '' end ||
      coalesce(' · factura ' || fac, '') ||
      '. El inventario y la factura NO se tocaron. Verifique con la transportadora; si el paquete vuelve, regístrelo con «Devolución» en Pedidos de la página.',
    ref_, jsonb_build_object('pedido', p_id, 'estado', p_estado, 'canal', p.canal), false);
end $f$;
revoke all on function ami360.pag_cancel_alerta_(bigint, text) from public, anon, authenticated;

-- Parche al disparador de apartados: no devolver inventario de pedidos ya despachados o facturados; alertar.
do $d$
declare d text; viejo text := $q$if ya and (new.estado in ('cancelled','refunded','failed') or new.cancel is not null) then$q$;
  nuevo text := $q$if new.estado in ('cancelled','refunded','failed') and (tg_op = 'INSERT' or old.estado is distinct from new.estado) and (new.despachado_en is not null or exists (select 1 from ami360.fac_prueba f2 where f2.ref_ext = new.id::text and (f2.estado = 'EMITIDA' or coalesce(f2.baja,false)))) then perform ami360.pag_cancel_alerta_(new.id, new.estado); end if; if ya and (new.estado in ('cancelled','refunded','failed') or new.cancel is not null) and new.despachado_en is null and not exists (select 1 from ami360.fac_prueba f3 where f3.ref_ext = new.id::text and (f3.estado = 'EMITIDA' or coalesce(f3.baja,false))) then$q$;
begin
  d := pg_get_functiondef('ami360.ped_reserva_t_()'::regprocedure);
  if (length(d) - length(replace(d, viejo, ''))) <> length(viejo) then raise exception 'No encontré el bloque a cambiar (una sola vez)'; end if;
  execute replace(d, viejo, nuevo);
end $d$;

-- Pedido ya desfasado al 29 dic: 12408 (despachado 22 dic, ING PR-00319 emitida, cancelado en la página 30 min después)
select ami360.pag_cancel_alerta_(12408, 'cancelled');
