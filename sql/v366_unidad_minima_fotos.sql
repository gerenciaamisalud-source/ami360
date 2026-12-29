-- v366 · UNIDAD MÍNIMA POR PRODUCTO Y FOTOS SIN «USO INSTITUCIONAL» (29 dic 2026). Solo agrega; no toca facturación ni existencias.
-- Regla de gerencia: a las instituciones se les entrega la presentación (caja) pero se les cobra por unidad mínima (tableta, cápsula, ml…).
-- med_unidad guarda por producto: presentación, contenido y unidad mínima. Se llena sola desde la recepción Tatamá al confirmar el ingreso.
create table if not exists ami360.med_unidad(codigo text primary key, presentacion text, contenido numeric check (contenido is null or contenido > 0), unidad_min text,
 fuente text, compra_id bigint, actualizado timestamptz default now(), por text);
alter table ami360.med_unidad enable row level security;
do $$ begin
 if not exists (select 1 from pg_policies where tablename='med_unidad' and policyname='med_unidad_ver') then
  create policy med_unidad_ver on ami360.med_unidad for select to authenticated using (ami360.farm_puede_ver());
 end if; end $$;
grant select on ami360.med_unidad to authenticated;

-- Al ingresar una compra Tatamá (BORRADOR → RECIBIDA), cada producto con contenido queda con su unidad mínima
create or replace function ami360.tatama_t_unidad() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
begin
 if new.estado = 'RECIBIDA' and old.estado = 'BORRADOR' then
  insert into ami360.med_unidad(codigo, presentacion, contenido, unidad_min, fuente, compra_id, por)
  select distinct on (l.codigo) l.codigo, l.presentacion, l.und_min_caja, l.unidad_min, 'RECEPCION ' || new.nro, new.id, coalesce(new.recibido_por, ami360.tatama_yo())
  from ami360.tatama_compra_lineas l where l.compra_id = new.id and l.codigo is not null and coalesce(l.und_min_caja, 0) > 0 and l.estado <> 'RECHAZADO'
  order by l.codigo, l.n
  on conflict (codigo) do update set presentacion = coalesce(excluded.presentacion, ami360.med_unidad.presentacion), contenido = excluded.contenido,
   unidad_min = coalesce(excluded.unidad_min, ami360.med_unidad.unidad_min), fuente = excluded.fuente, compra_id = excluded.compra_id, actualizado = now(), por = excluded.por;
 end if;
 return null;
exception when others then return null;
end $f$;
drop trigger if exists tatama_t_unidad on ami360.tatama_compras;
create trigger tatama_t_unidad after update of estado on ami360.tatama_compras for each row execute function ami360.tatama_t_unidad();

-- Gerencia/farmacia ajusta la unidad mínima de un producto
create or replace function ami360.med_unidad_poner(p_codigo text, p_presentacion text, p_contenido numeric, p_unidad text) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 if coalesce(trim(p_codigo),'') = '' then raise exception 'Falta el producto'; end if;
 if p_contenido is not null and p_contenido <= 0 then raise exception 'El contenido debe ser mayor que cero'; end if;
 insert into ami360.med_unidad(codigo, presentacion, contenido, unidad_min, fuente, por) values (p_codigo, nullif(trim(p_presentacion),''), p_contenido, nullif(trim(p_unidad),''), 'MANUAL', ami360.tatama_yo())
 on conflict (codigo) do update set presentacion = excluded.presentacion, contenido = excluded.contenido, unidad_min = excluded.unidad_min, fuente = 'MANUAL', actualizado = now(), por = excluded.por;
end $f$;

-- Precios Tatamá por unidad mínima (solo gerencia): precio por caja ÷ contenido
create or replace function ami360.tatama_precios_unidad() returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select case when ami360.es_rol('GERENCIA') then coalesce(jsonb_agg(jsonb_build_object('codigo', p.codigo, 'linea', p.linea, 'nombre', p.nombre, 'presentacion', u.presentacion, 'contenido', u.contenido, 'unidad_min', u.unidad_min,
   'contado_u', round(p.contado / u.contenido, 2), 'd30_u', round(p.d30 / u.contenido, 2), 'd60_u', round(p.d60 / u.contenido, 2), 'd90_u', round(p.d90 / u.contenido, 2), 'd120_u', round(p.d120 / u.contenido, 2),
   'edwin_u', round(p.precio_edwin / u.contenido, 2)) order by p.linea, p.nombre), '[]') else '[]' end
 from ami360.tatama_precios p join ami360.med_unidad u on u.codigo = p.codigo and coalesce(u.contenido, 0) > 0 $f$;

-- Fotos: «tiene leyenda institucional» = no apta (nunca se muestra; se pide la foto de la caja comercial)
alter table ami360.med_foto add column if not exists leyenda_inst boolean default false;
create or replace function ami360.foto_institucional(p_codigo text) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.inv_puede_() and not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 update ami360.med_foto set estado = 'NO', leyenda_inst = true, por = ami360.mi_nombre_(), en = now() where codigo = p_codigo;
 if not found then raise exception 'Ese producto no tiene foto'; end if;
end $f$;

revoke execute on function ami360.tatama_t_unidad() from public, anon, authenticated;
revoke execute on function ami360.med_unidad_poner(text, text, numeric, text), ami360.tatama_precios_unidad(), ami360.foto_institucional(text) from public, anon;
grant execute on function ami360.med_unidad_poner(text, text, numeric, text), ami360.tatama_precios_unidad(), ami360.foto_institucional(text) to authenticated;
insert into ami360.cm_ordenes(area, orden) values
 ('FARMACIA','UNIDAD MÍNIMA EN TODO EL SISTEMA: a las instituciones (hospitales, IPS, droguerías del portal Tatamá) se les entrega la presentación (caja) pero se les cobra por unidad mínima (tableta, cápsula, ml…). El 360 distingue siempre presentación y unidad mínima (tabla med_unidad por producto, se llena desde la recepción). Pedidos/factura institucional: «2 cajas × 10 tabletas = 20 tabletas × $X». 29-dic.'),
 ('FARMACIA','FOTOS SIN «USO INSTITUCIONAL»: ninguna foto de producto (med_foto, portal, catálogo, tienda, publicidad) puede mostrar la leyenda «uso institucional». Siempre la caja original comercial; a las instituciones igual les llega la institucional o la comercial si no hay. 29-dic.');
select 'ok v366';
