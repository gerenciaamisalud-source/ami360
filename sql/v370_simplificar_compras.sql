-- v370 (29 dic 2026) · Simplificar: lo que ya cubre «🏭 Compras y bodega Tatamá» se quita del menú (oculto, reversible). Nada se borra.
-- 1) Interruptor: lista de partes ocultas de Farmacia. Para volver a mostrar todo: update ami360.meta set valor = '[]'::jsonb where clave = 'farm_ocultas';
insert into ami360.meta(clave, valor, actualizado) values ('farm_ocultas', '["rt-recibir","oc-recibir","oc-visto"]'::jsonb, now())
on conflict (clave) do nothing;

-- 2) Candado en la base: una orden de compra enlazada a una compra Tatamá no se puede recibir por la recepción vieja del depósito (un solo camino).
create or replace function ami360.rt_un_camino() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare v text;
begin
 if new.estado = 'FIRMADA' and coalesce(old.estado, '') <> 'FIRMADA' and new.orden_id is not null then
  select nro into v from ami360.tatama_compras where oc_id = new.orden_id and estado <> 'ANULADA' limit 1;
  if v is not null then raise exception 'Esa orden se recibe por Compras Tatamá (%). No se recibe dos veces.', v; end if;
 end if;
 return new;
end $f$;
revoke execute on function ami360.rt_un_camino() from public, anon, authenticated;
drop trigger if exists rt_un_camino on ami360.recepciones;
create trigger rt_un_camino before insert or update of estado on ami360.recepciones for each row execute function ami360.rt_un_camino();
-- Para quitar el candado: drop trigger rt_un_camino on ami360.recepciones;
