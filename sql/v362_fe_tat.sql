-- v362 (29 dic 2026) · Prefijo TAT (Tatamá) en la facturación electrónica con Afacturar
-- Cambio mínimo: AMI y FAR siguen exactamente igual.
--  1) Respaldo de la definición actual de fe_reservar en la tabla existente ami360.bk_funciones.
--  2) fe_reservar acepta TAT en producción (antes solo AMI y FAR). Se reemplaza solo ese texto.
--  3) fe_documentos.tat_pedido_id: enlaza la factura TAT con el pedido del portal (evita facturar dos veces el mismo pedido).
insert into ami360.bk_funciones (nombre, definicion)
select 'ami360.fe_reservar · v362 antes de habilitar TAT', pg_get_functiondef('ami360.fe_reservar'::regproc);

do $$
declare d text := pg_get_functiondef('ami360.fe_reservar'::regproc);
        a text := $q$p_prefijo not in ('AMI', 'FAR')$q$;
        b text := $q$p_prefijo not in ('AMI', 'FAR', 'TAT')$q$;
begin
  if position(b in d) > 0 then return; end if;          -- ya aplicado
  if position(a in d) = 0 then raise exception 'No encontré la regla de prefijos en fe_reservar'; end if;
  execute replace(d, a, b);
end $$;

alter table ami360.fe_documentos add column if not exists tat_pedido_id bigint;
create index if not exists fe_documentos_tat_pedido on ami360.fe_documentos (tat_pedido_id) where tat_pedido_id is not null;

select 'ok v362';
