-- v371c · Recepción Tatamá: «➕ Crear en las otras bodegas» (y automático al confirmar) y «✅ Procesado» automático por producto. Solo agrega.
alter table ami360.tatama_compra_lineas add column if not exists precios_guardado_en timestamptz;
create table if not exists ami360.bk_farm_stock_20261229 as select * from ami360.farm_stock where false;
alter table ami360.bk_farm_stock_20261229 enable row level security;

-- Crea el producto (sin existencias) en 009, 010 y 011 donde falte, con los datos de la línea y los precios base o anteriores
create or replace function ami360.tatama_crear_bodegas_(p_linea bigint) returns int language plpgsql security definer set search_path = ami360, public as $f$
declare l ami360.tatama_compra_lineas; b text; n int := 0; pb ami360.precio_base; pr jsonb; m ami360.farm_stock; v_nom text; v_cu numeric;
begin
 select * into l from ami360.tatama_compra_lineas where id = p_linea; if not found or l.codigo is null then return 0; end if;
 v_nom := ami360.prod_nombre(l.codigo, l.descripcion); v_cu := round(coalesce(l.costo_caja, 0) * (1 + coalesce(l.iva_pct, 0) / 100) / greatest(coalesce(l.und_caja, 1), 1), 2);
 select * into m from ami360.farm_stock where codigo = l.codigo order by (bodega = '009') desc, id desc limit 1;
 foreach b in array array['009','010','011'] loop
  if exists (select 1 from ami360.farm_stock where codigo = l.codigo and bodega = b) then continue; end if;
  select * into pb from ami360.precio_base where codigo = l.codigo and bodega = b;
  select x into pr from jsonb_array_elements(ami360.prod_precios_previos(l.codigo)) x where x->>'bodega' = b limit 1;
  if pr is null then select x into pr from jsonb_array_elements(ami360.prod_precios_previos(l.codigo)) x limit 1; end if;
  insert into ami360.farm_stock(bodega, codigo, nombre, barras, cum, invima, laboratorio, lote, fvence, existen, costo, p1, p2, p3, contado)
  values (b, l.codigo, coalesce(m.nombre, v_nom), coalesce(m.barras, ami360.prod_barras(l.codigo)), coalesce(l.cum, m.cum), coalesce(l.invima, m.invima), coalesce(l.laboratorio, m.laboratorio),
   upper(coalesce(l.lote, '')), l.vence, 0, coalesce(nullif(v_cu, 0), m.costo), coalesce(pb.p1, (pr->>'p1')::numeric, m.p1), coalesce(pb.p2, (pr->>'p2')::numeric, m.p2), coalesce(pb.p3, (pr->>'p3')::numeric, m.p3), true);
  insert into ami360.fg_cambios(por, tabla, registro, bodega, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), 'farm_stock', l.codigo, b, l.codigo, 'crear', null, 'creado sin existencias desde la recepción ' || coalesce((select nro from ami360.tatama_compras where id = l.compra_id), ''), 'BODEGA');
  n := n + 1;
 end loop;
 return n;
end $f$;
create or replace function ami360.tatama_crear_bodegas(p_linea bigint) returns int language plpgsql security definer set search_path = ami360, public as $f$
begin if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if; return ami360.tatama_crear_bodegas_(p_linea); end $f$;

-- Al confirmar el ingreso: lo que falte en 009/010/011 se crea solo
create or replace function ami360.tatama_t_crear_todas() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare r record;
begin
 if new.estado = 'RECIBIDA' and old.estado = 'BORRADOR' then
  for r in select id from ami360.tatama_compra_lineas where compra_id = new.id and estado = 'ACEPTADO' and codigo is not null loop
   begin perform ami360.tatama_crear_bodegas_(r.id); exception when others then null; end;
  end loop;
 end if;
 return null;
end $f$;
drop trigger if exists tatama_t_crear_todas on ami360.tatama_compras;
create trigger tatama_t_crear_todas after update of estado on ami360.tatama_compras for each row execute function ami360.tatama_t_crear_todas();

-- «✅ Procesado»: guardado por gerencia y sin nada pendiente (página/ML aplicado o resuelto con nota)
create or replace function ami360.tatama_procesado_(p_compra bigint, p_codigo text) returns void language sql security definer set search_path = ami360, public as $f$
 update ami360.tatama_compra_lineas l set precios_ok = (l.precios_guardado_en is not null and not exists (select 1 from ami360.precios_cola q where q.compra_id = p_compra and q.codigo = p_codigo and q.estado <> 'APLICADO' and not coalesce(q.resuelto, false)))
 where l.compra_id = p_compra and l.codigo = p_codigo $f$;
create or replace function ami360.tatama_marcar_guardado(p_compra bigint, p_codigo text) returns boolean language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 update ami360.tatama_compra_lineas set precios_guardado_en = now(), precios_ok_por = ami360.tatama_yo(), precios_ok_en = now() where compra_id = p_compra and codigo = p_codigo;
 perform ami360.tatama_procesado_(p_compra, p_codigo);
 return coalesce((select bool_and(precios_ok) from ami360.tatama_compra_lineas where compra_id = p_compra and codigo = p_codigo), false);
end $f$;
create or replace function ami360.tatama_t_cola_procesado() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
begin if new.compra_id is not null then perform ami360.tatama_procesado_(new.compra_id, new.codigo); end if; return null; exception when others then return null; end $f$;
drop trigger if exists tatama_t_cola_procesado on ami360.precios_cola;
create trigger tatama_t_cola_procesado after insert or update on ami360.precios_cola for each row execute function ami360.tatama_t_cola_procesado();

create or replace function ami360.tatama_panel_precios(p_compra bigint) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 return coalesce((select jsonb_object_agg(z.codigo, z.j) from (
  select c.codigo, jsonb_build_object(
   'stock', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'bodega', s.bodega, 'p1', s.p1, 'p2', s.p2, 'p3', s.p3, 'costo', s.costo, 'existen', (select sum(existen) from ami360.farm_stock x where x.codigo = s.codigo and x.bodega = s.bodega)) order by s.bodega), '[]')
     from (select distinct on (bodega) * from ami360.farm_stock where codigo = c.codigo and bodega in ('009','010','011') order by bodega, (existen > 0) desc, id desc) s),
   'previos', ami360.prod_precios_previos(c.codigo),
   'tat', (select coalesce(jsonb_object_agg(p.linea, jsonb_build_object('contado', p.contado, 'd30', p.d30, 'd60', p.d60, 'd90', p.d90, 'd120', p.d120, 'estado', p.estado)), '{}') from ami360.tatama_precios p where p.codigo = c.codigo),
   'portal', (select jsonb_build_object('contado', t.precio_contado, 'd30', t.precio_30, 'd60', t.precio_60, 'd90', t.precio_90, 'd120', t.precio_120, 'activo', t.activo) from ami360.tat_portafolio t where t.codigo = c.codigo),
   'web', ami360.prod_web(c.codigo, c.descr), 'ml', ami360.prod_ml(c.codigo, c.descr),
   'ref', (select to_jsonb(r) - 'items' from ami360.ml_ref r where r.codigo = c.codigo),
   'regulado', ami360.prod_regulado(c.codigo, c.cum),
   'costo_prev', coalesce((select nullif(costo,0) from ami360.farm_stock where codigo = c.codigo and bodega in ('009','010') and coalesce(costo,0) > 0 order by id desc limit 1),
     (select nullif(ami360.num_(costo),0) from manager.producto where trim(codigo::text) = c.codigo and coalesce(ami360.num_(costo),0) > 0 order by (trim(bodega::text) = '009') desc limit 1)),
   'ficha', (select jsonb_build_object('ref', trim(ref::text), 'linea', trim(linea::text), 'grupo', trim(grupo::text), 'sub_gru', trim(sub_gru::text), 'nombre', trim(nombre::text)) from manager.producto where trim(codigo::text) = c.codigo order by (trim(bodega::text) = '009') desc limit 1)) j
  from (select codigo, max(descripcion) descr, max(cum) cum from ami360.tatama_compra_lineas where compra_id = p_compra and codigo is not null group by codigo) c) z), '{}'::jsonb)
  || jsonb_build_object('_margenes', (select jsonb_object_agg(canal, pct) from ami360.precios_margen_min), '_ok', (select coalesce(jsonb_object_agg(id::text, coalesce(precios_ok, false)), '{}') from ami360.tatama_compra_lineas where compra_id = p_compra));
end $f$;

revoke execute on function ami360.tatama_crear_bodegas_(bigint), ami360.tatama_t_crear_todas(), ami360.tatama_procesado_(bigint, text), ami360.tatama_t_cola_procesado() from public, anon, authenticated;
revoke execute on function ami360.tatama_crear_bodegas(bigint), ami360.tatama_marcar_guardado(bigint, text) from public, anon;
grant execute on function ami360.tatama_crear_bodegas(bigint), ami360.tatama_marcar_guardado(bigint, text) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','Recepción Tatamá (gerencia): productos no creados en 009/010/011 salen «no creado» con precio sugerido en gris; «➕ Crear en las otras bodegas» los crea sin existencias con los datos de la línea, y al confirmar el ingreso se crean solos. «💾 Guardar precios» aplica en cada canal y la línea pasa a «✅ Procesado» cuando no queda nada pendiente; el candado usa Procesado (reemplaza «Precios revisados»). Bodegas: 009 Depósito, 011 Dispensación, 010 Famisalud. ML: precio aunque esté pausada, neto después de comisión y envío, estado con motivo. 29-dic.');
select 'ok v371c';
-- (aplicado aparte) grant execute on function ami360.prod_ml(text, text), ami360.prod_web(text, text), ami360.ml_ref_guardar(jsonb), ami360.precios_cola_marcar(bigint, text, text), ami360.precios_cola_nuevo(bigint, numeric) to service_role;
