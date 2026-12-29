-- v358 · MÓDULO FARMACIA EN EL CENTRO DE MANDO (29 dic 2026) · solo gerencia
-- Tarjetas: Dispensación (011), Depósito (009), Famisalud (010 Comercial + ventas de la tienda y Mercado Libre),
-- Tatamá (tablas tatama_*: Comercial e Institucional). Lectura en un solo paquete (fg_panel).
-- Edición desde gerencia: precios, costo, ubicación, datos del producto y foto. Las EXISTENCIAS NUNCA se editan a mano
-- (solo cambian por movimientos con kardex). Cada cambio queda en fg_cambios: quién, cuándo, valor antes y después.

create table if not exists ami360.fg_cambios(
 id bigserial primary key, en timestamptz not null default now(), por text, por_auth uuid default auth.uid(),
 tabla text not null, registro text, bodega text, codigo text, lote text, campo text not null, antes text, despues text, alcance text);
alter table ami360.fg_cambios enable row level security;
do $$ begin
 if not exists (select 1 from pg_policies where schemaname='ami360' and tablename='fg_cambios' and policyname='fg_cambios_ger') then
  create policy fg_cambios_ger on ami360.fg_cambios for select to authenticated using (ami360.es_gerencia());
 end if; end $$;
revoke all on ami360.fg_cambios from anon;
grant select on ami360.fg_cambios to authenticated;
create index if not exists fg_cambios_cod on ami360.fg_cambios(codigo, en desc);

-- Todo el panel en un paquete
create or replace function ami360.fg_panel() returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
declare hoy date := (now() at time zone 'America/Bogota')::date; sem date; mes date; desde date; r jsonb; tat jsonb := null;
begin
 if not ami360.es_gerencia() then raise exception 'El módulo de farmacia de gerencia es solo para gerencia'; end if;
 sem := hoy - (extract(isodow from hoy)::int - 1); mes := date_trunc('month', hoy)::date; desde := least(sem, mes);
 r := jsonb_build_object('hoy', hoy, 'sem', sem, 'mes', mes, 'calculado', now(),
  'stock', (select coalesce(jsonb_agg(jsonb_build_array(id, bodega, codigo, nombre, lote, fvence, existen, costo, p1, p2, p3, ubica, laboratorio, barras, cum, invima) order by nombre, fvence), '[]') from ami360.farm_stock),
  'kx', (select coalesce(jsonb_agg(jsonb_build_object('b', bodega, 'p', per, 't', tipo, 'n', n, 'c', cant, 'v', val)), '[]') from (
     select k.bodega, p.per, k.tipo, count(*) n, sum(abs(k.cantidad)) cant, round(sum(abs(k.cantidad) * coalesce(s.costo, c.costo, 0))) val
     from ami360.farm_kardex k
     left join lateral (select s.costo from ami360.farm_stock s where s.bodega = k.bodega and s.codigo = k.codigo and s.lote is not distinct from k.lote and s.costo > 0 limit 1) s on true
     left join lateral (select avg(s2.costo) costo from ami360.farm_stock s2 where s2.codigo = k.codigo and s2.costo > 0) c on true
     cross join lateral (values ('hoy', hoy), ('sem', sem), ('mes', mes)) p(per, d)
     where not coalesce(k.revertido, false) and k.en >= desde::timestamp - interval '1 day' and (k.en at time zone 'America/Bogota')::date >= p.d
     group by 1, 2, 3) z),
  'mov', (select coalesce(jsonb_agg(jsonb_build_array(en, bodega, codigo, nombre, lote, tipo, motivo, cantidad, antes, despues, por, origen, ref, revertido, detalle) order by en desc), '[]') from (
     select k.*, row_number() over (partition by k.bodega order by k.en desc) rn from ami360.farm_kardex k where k.en > now() - interval '60 days') z where rn <= 60),
  'fotos', (select coalesce(jsonb_object_agg(codigo, jsonb_build_array(thumb, img, origen, estado)), '{}') from ami360.med_foto where coalesce(estado, '') <> 'NO' and thumb is not null),
  'ventas', (select coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'p', per, 'n', n, 'v', v)), '[]') from (
     select f.tipo, p.per, count(*) n, sum(f.total) v from ami360.fac_prueba f
     cross join lateral (values ('hoy', hoy), ('sem', sem), ('mes', mes)) p(per, d)
     where f.estado = 'EMITIDA' and f.tipo in ('MERCADO_LIBRE', 'PAGINA') and f.fecha >= desde and f.fecha >= p.d group by 1, 2) z),
  'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('canal', canal, 'estado', estado, 'n', n, 'v', v)), '[]') from (
     select canal, estado, count(*) n, sum(total) v from ami360.pagina_pedidos where (fecha at time zone 'America/Bogota')::date >= mes or estado = 'processing' group by 1, 2) z),
  'cambios', (select coalesce(jsonb_agg(to_jsonb(c) order by c.en desc), '[]') from (select * from ami360.fg_cambios order by en desc limit 80) c),
  'portafolio', (select coalesce(jsonb_object_agg(codigo, jsonb_build_object('contado', precio_contado, 'd30', precio_30, 'd60', precio_60, 'd90', precio_90, 'd120', precio_120, 'activo', activo, 'foto', foto_url)), '{}') from ami360.tat_portafolio));
 -- Tatamá: solo si ya existen sus tablas (las crea el módulo Compras Tatamá)
 if to_regclass('ami360.tatama_stock') is not null and to_regclass('ami360.tatama_kardex') is not null then
  execute $q$ select jsonb_build_object(
    'stock', (select coalesce(jsonb_agg(jsonb_build_array(id, codigo, nombre, lote, fvence, ubic, cant, coalesce(linea, 'INSTITUCIONAL'), costo_und, laboratorio, und_caja, cum, invima) order by nombre, fvence), '[]') from ami360.tatama_stock where cant > 0),
    'precios', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from ami360.tatama_precios p),
    'kx', (select coalesce(jsonb_agg(jsonb_build_object('l', linea, 'p', per, 't', tipo, 'n', n, 'c', cant, 'v', val)), '[]') from (
       select coalesce(s.linea, 'INSTITUCIONAL') linea, p.per, k.tipo, count(*) n, sum(abs(k.cantidad)) cant, round(sum(abs(k.cantidad) * coalesce(s.costo_und, 0))) val
       from ami360.tatama_kardex k
       left join lateral (select s.linea, s.costo_und from ami360.tatama_stock s where s.codigo = k.codigo and s.lote is not distinct from k.lote limit 1) s on true
       cross join lateral (values ('hoy', $1), ('sem', $2), ('mes', $3)) p(per, d)
       where k.tipo in ('ENTRADA', 'SALIDA') and not coalesce(k.repuesto, false) and (k.en at time zone 'America/Bogota')::date >= p.d and k.en >= least($2, $3)::timestamp - interval '1 day'
       group by 1, 2, 3) z),
    'mov', (select coalesce(jsonb_agg(jsonb_build_array(k.en, k.ubic, k.codigo, k.nombre, k.lote, k.tipo, k.ubic_a, k.cantidad, k.total_antes, k.total_despues, k.por, k.origen, k.ref, coalesce(s.linea, 'INSTITUCIONAL'), k.detalle) order by k.en desc), '[]')
       from (select * from ami360.tatama_kardex order by en desc limit 120) k left join lateral (select s.linea from ami360.tatama_stock s where s.codigo = k.codigo and s.lote is not distinct from k.lote limit 1) s on true)) $q$
   into tat using hoy, sem, mes;
 end if;
 return r || jsonb_build_object('tatama', tat);
end $f$;

-- Editar producto de farm_stock (009/010/011). Alcance: LOTE (ese registro), BODEGA (todos los lotes del código en esa bodega), TODAS (todas las bodegas).
create or replace function ami360.fg_editar(p_id bigint, p_campos jsonb, p_alcance text default 'LOTE') returns int language plpgsql security definer set search_path = ami360, public as $f$
declare s ami360.farm_stock; r ami360.farm_stock; k text; v text; ant text; n int := 0; num boolean; igual boolean;
 ok text[] := array['nombre', 'barras', 'cum', 'invima', 'laboratorio', 'ubica', 'costo', 'p1', 'p2', 'p3'];
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia puede editar productos desde el Centro de mando'; end if;
 if p_alcance not in ('LOTE', 'BODEGA', 'TODAS') then raise exception 'Alcance no válido'; end if;
 if p_campos ? 'existen' then raise exception 'Las existencias no se editan a mano: solo cambian con movimientos (kardex)'; end if;
 select * into s from ami360.farm_stock where id = p_id; if not found then raise exception 'Producto no encontrado'; end if;
 for k in select jsonb_object_keys(p_campos) loop
  if not (k = any(ok)) then raise exception 'Ese dato no se puede editar aquí: %', k; end if;
  v := nullif(trim(p_campos->>k), '');
  if k in ('costo', 'p1', 'p2', 'p3') and v is not null and v !~ '^\d+(\.\d+)?$' then raise exception 'Valor no válido en %', k; end if;
  if k = 'nombre' and v is null then raise exception 'El nombre no puede quedar vacío'; end if;
 end loop;
 for r in select * from ami360.farm_stock where (p_alcance = 'LOTE' and id = p_id) or (p_alcance = 'BODEGA' and codigo = s.codigo and bodega = s.bodega) or (p_alcance = 'TODAS' and codigo = s.codigo) loop
  for k in select jsonb_object_keys(p_campos) loop
   v := nullif(trim(p_campos->>k), ''); num := k in ('costo', 'p1', 'p2', 'p3');
   execute format('select (%I)::text from ami360.farm_stock where id = $1', k) into ant using r.id;
   igual := case when ant is null and v is null then true when ant is null or v is null then false when num then ant::numeric = v::numeric else ant = v end;
   if not igual then
    execute format('update ami360.farm_stock set %I = $1::%s where id = $2', k, case when num then 'numeric' else 'text' end) using v, r.id;
    insert into ami360.fg_cambios(por, tabla, registro, bodega, codigo, lote, campo, antes, despues, alcance)
     values (ami360.mi_nombre_(), 'farm_stock', r.id::text, r.bodega, r.codigo, r.lote, k, ant, v, p_alcance);
    n := n + 1;
   end if;
  end loop;
 end loop;
 return n;
end $f$;

-- Foto del producto (bucket público «productos»), con registro del cambio
create or replace function ami360.fg_foto(p_codigo text, p_ruta text) returns text language plpgsql security definer set search_path = ami360, public as $f$
declare u text; ant text;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if coalesce(trim(p_codigo), '') = '' then raise exception 'Falta el producto'; end if;
 if not exists (select 1 from storage.objects where bucket_id = 'productos' and name = p_ruta) then raise exception 'La foto no llegó'; end if;
 u := 'https://mxhhkiwnybbdwnabmkbu.supabase.co/storage/v1/object/public/productos/' || p_ruta;
 select img into ant from ami360.med_foto where codigo = p_codigo;
 insert into ami360.med_foto (codigo, thumb, img, origen, estado, por) values (p_codigo, u, u, 'SUBIDA', 'OK', ami360.mi_nombre_())
 on conflict (codigo) do update set thumb = u, img = u, web_id = null, origen = 'SUBIDA', estado = 'OK', por = ami360.mi_nombre_(), en = now();
 insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), 'med_foto', p_codigo, p_codigo, 'foto', ant, u, 'TODAS');
 return u;
end $f$;

-- Lista de precios Tatamá (por código y línea COMERCIAL / INSTITUCIONAL), con registro del cambio
create or replace function ami360.fg_tat_precio(p_codigo text, p_linea text, p_campos jsonb) returns int language plpgsql security definer set search_path = ami360, public as $f$
declare k text; v text; ant text; n int := 0; igual boolean; ok text[] := array['contado', 'd30', 'd60', 'd90', 'd120', 'precio_edwin', 'nota'];
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if to_regclass('ami360.tatama_precios') is null then raise exception 'La lista de precios de Tatamá todavía no existe'; end if;
 execute 'select 1 from ami360.tatama_precios where codigo = $1 and linea = $2' using p_codigo, p_linea; get diagnostics n = row_count;
 if n = 0 then raise exception 'Ese producto no tiene lista de precios Tatamá en la línea %', p_linea; end if; n := 0;
 for k in select jsonb_object_keys(p_campos) loop
  if not (k = any(ok)) then raise exception 'Ese dato no se puede editar aquí: %', k; end if;
  v := nullif(trim(p_campos->>k), '');
  if k <> 'nota' and v is not null and v !~ '^\d+(\.\d+)?$' then raise exception 'Valor no válido en %', k; end if;
  execute format('select (%I)::text from ami360.tatama_precios where codigo = $1 and linea = $2', k) into ant using p_codigo, p_linea;
  igual := case when ant is null and v is null then true when ant is null or v is null then false when k <> 'nota' then ant::numeric = v::numeric else ant = v end;
  if not igual then
   execute format('update ami360.tatama_precios set %I = $1::%s, actualizado = now() where codigo = $2 and linea = $3', k, case when k = 'nota' then 'text' else 'numeric' end) using v, p_codigo, p_linea;
   insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), 'tatama_precios', p_linea, p_codigo, k, ant, v, p_linea);
   n := n + 1;
  end if;
 end loop;
 return n;
end $f$;

revoke all on function ami360.fg_panel(), ami360.fg_editar(bigint, jsonb, text), ami360.fg_foto(text, text), ami360.fg_tat_precio(text, text, jsonb) from public, anon;
grant execute on function ami360.fg_panel(), ami360.fg_editar(bigint, jsonb, text), ami360.fg_foto(text, text), ami360.fg_tat_precio(text, text, jsonb) to authenticated;
