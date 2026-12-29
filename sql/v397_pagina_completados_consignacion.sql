-- v396 (SQL) · 29 dic 2026 · Pedidos de la página «Completado» en WooCommerce sin pasar por el 360 + pago por consignación
-- Causa (pedido 12429, Azeflu, contra entrega): en la página lo marcaron «Completado» (24/12 22:18) cuando el cliente consignó,
-- sin ING ni guía en el 360. La pantalla de Pedidos de la página tomaba todo «completed» como ya despachado y lo escondía.
-- El arreglo de la lista va en mod_pagina.js (v396). Aquí: función para que la regente marque el pago por consignación/transferencia
-- (solo deja constancia en pago_mp; pagina_recibir no toca pago_mp, así que la sincronización no lo borra) y aviso en el 12429.

-- Respaldo
create table if not exists ami360.bk_pagina_pedidos_20261229consig as select * from ami360.pagina_pedidos where id = 12429;
alter table ami360.bk_pagina_pedidos_20261229consig enable row level security;
revoke all on ami360.bk_pagina_pedidos_20261229consig from anon, authenticated;

create or replace function ami360.pagina_consig_confirmar(p_id bigint, p_medio text, p_ref text)
returns jsonb language plpgsql security definer set search_path to 'ami360', 'public' as $f$
declare o pagina_pedidos; quien text;
begin
  if not farm_puede_ver() then raise exception 'Sin permiso para farmacia'; end if;
  select * into o from pagina_pedidos where id = p_id for update;
  if o.id is null then raise exception 'No encontré el pedido %', p_id; end if;
  if coalesce(o.canal,'PAGINA') = 'ML' then raise exception 'Los pagos de Mercado Libre los confirma Mercado Libre'; end if;
  if o.pago_mp is not null and o.pago_mp->>'estado' = 'approved' then raise exception 'Ese pedido ya tiene el pago confirmado'; end if;
  if coalesce(trim(p_ref),'') = '' then raise exception 'Escriba el número del comprobante o la referencia de la consignación'; end if;
  quien := coalesce((select nombre from personal where auth_id = auth.uid() and activo limit 1), 'gerencia');
  update pagina_pedidos set
    pago_mp = jsonb_build_object('estado','approved','medio',coalesce(nullif(trim(p_medio),''),'Consignación'),
      'op', coalesce(nullif(trim(p_medio),''),'Consignación') || ' ' || trim(p_ref), 'valor', o.total, 'por', quien, 'en', now(),
      'antes', o.pago_mp)
  where id = p_id;
  return jsonb_build_object('ok', true);
end $f$;
revoke all on function ami360.pagina_consig_confirmar(bigint, text, text) from public, anon;
grant execute on function ami360.pagina_consig_confirmar(bigint, text, text) to authenticated;

-- Aviso en el pedido 12429 (no se marca pagado: lo confirma la regente al ver la consignación)
update ami360.pagina_pedidos set pago_mp = jsonb_build_object('estado','POR_CONFIRMAR','aviso','El cliente consignó: confirmar pago','en',now(),'por','Claude')
where id = 12429 and pago_mp is null;
