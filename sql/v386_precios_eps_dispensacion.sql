-- v386 (29 dic 2026) · Órdenes de Edwin 10:44–10:53
-- 1) Bodega 011 · Dispensación = venta a EPS. No usa particular/TTP/convenio (quedan guardados, ya no se muestran ni se usan para la 011).
--    Precio EPS = costo × (1 + % del plazo de pago), redondeo hacia arriba a la centena; plazos configurables (30 d 40 % base; 60/90/120 sugeridos).
--    Cada EPS (cliente) tiene su plazo; puede tener precios NEGOCIADOS propios (prioridad 1); si no, el de la regla (prioridad 2).
-- 2) Política «no peleemos con la norma»: ningún canal supera el precio máximo regulado (PMV); tope = PMV redondeado hacia abajo a la centena.
--    La 011/EPS también usa el PMV como tope (aunque la norma permite PMV × 1,07).
-- 3) Tatamá institucional: escalones 20/23/25/27/30 % sobre costo. Tatamá comercial / portal: drogista gana 40/38/36/34/32 % del PVP, piso costo × 1,30.
-- 4) Corrección: precios_regulados.precio_max es POR PRESENTACIÓN COMERCIAL (desde v384); el panel lo multiplicaba por el contenido (tope inflado).
--    Se corrige el tope del panel y de tatama_panel_guardar, y 3 precios por unidad mal calculados (montelukast 10 y 4 mg, Valcote ER).
-- Respaldos antes de cambiar. Todo con RLS. Solo gerencia ve precios; la venta usa funciones security definer.

-- ═════ Respaldos ═════
create table if not exists ami360.bk_precios_margen_min_20261229b as select * from ami360.precios_margen_min;
create table if not exists ami360.bk_precios_regulados_20261229 as select * from ami360.precios_regulados;
create table if not exists ami360.bk_farm_stock_011_20261229 as select * from ami360.farm_stock where bodega = '011';
alter table ami360.bk_precios_margen_min_20261229b enable row level security;
alter table ami360.bk_precios_regulados_20261229 enable row level security;
alter table ami360.bk_farm_stock_011_20261229 enable row level security;

-- ═════ Corrección de 3 precios por unidad (verificado contra datos.gov.co nauz-qkjw: las 287 presentaciones están bien) ═════
update ami360.precios_regulados set unidades_presentacion = 30, precio_max_unidad = round(precio_max / 30, 2) where cum in ('20089821-1', '20089824-1', '20119257-3');

-- ═════ Márgenes configurables (tabla existente precios_margen_min) ═════
update ami360.precios_margen_min set pct = x.p, nota = 'Tatamá institucional: escalón sobre costo (orden de Edwin 29 dic 2026)', actualizado = now(), por = 'Claude (orden de Edwin)'
 from (values ('contado', 20), ('d30', 23), ('d60', 25), ('d90', 27), ('d120', 30)) x(c, p) where canal = x.c;
insert into ami360.precios_margen_min(canal, pct, nota, actualizado, por)
 select x.c, x.p, x.n, now(), 'Claude (orden de Edwin)' from (values
  ('drog_contado', 40, 'Tatamá comercial/portal: % que gana el drogista sobre el PVP (contado)'),
  ('drog_d30', 38, 'Tatamá comercial/portal: % drogista a 30 días'), ('drog_d60', 36, 'Tatamá comercial/portal: % drogista a 60 días'),
  ('drog_d90', 34, 'Tatamá comercial/portal: % drogista a 90 días'), ('drog_d120', 32, 'Tatamá comercial/portal: % drogista a 120 días'),
  ('com_piso', 30, 'Tatamá comercial/portal: piso = costo × (1 + este %)'),
  ('eps_alerta', 15, 'EPS negociado: alerta amarilla si queda por debajo de costo + este %')) x(c, p, n)
 where not exists (select 1 from ami360.precios_margen_min m where m.canal = x.c);

-- ═════ Tope regulado (política: nunca por encima del PMV) ═════
-- Tope por presentación comercial (el CUM exacto ya fija la presentación) redondeado hacia abajo a la centena; y por unidad mínima.
create or replace function ami360.pmv_tope(p_codigo text, p_cum text default null, p_contenido numeric default null) returns jsonb language sql stable security definer set search_path = ami360, public as $f$
 select case when r is null then null else jsonb_build_object(
   'pmv', (r->>'precio_max')::numeric,
   'tope', floor((r->>'precio_max')::numeric / 100) * 100,
   'tope_um', round(coalesce(case when coalesce(p_contenido, 0) > 0 then (r->>'precio_max')::numeric / p_contenido end, nullif(r->>'precio_max_unidad', '')::numeric), 2),
   'circular', r->>'circular', 'vigencia', r->>'vigencia', 'cum', r->>'cum') end
 from (select ami360.prod_regulado(p_codigo, p_cum) r) x $f$;

-- ═════ Tablas EPS ═════
create table if not exists ami360.precios_eps_plazos(
 dias int primary key, margen_pct numeric not null check (margen_pct >= 0), nota text, actualizado timestamptz default now(), por text);
alter table ami360.precios_eps_plazos enable row level security;
insert into ami360.precios_eps_plazos(dias, margen_pct, nota, por) values
 (30, 40, 'Base (orden de Edwin)', 'Claude'), (60, 45, 'Sugerido: Edwin lo confirma o lo cambia', 'Claude'),
 (90, 50, 'Sugerido: Edwin lo confirma o lo cambia', 'Claude'), (120, 55, 'Sugerido: Edwin lo confirma o lo cambia', 'Claude')
on conflict (dias) do nothing;

create table if not exists ami360.precios_eps_clientes(
 id bigserial primary key, nombre text not null, nit text, plazo_dias int not null references ami360.precios_eps_plazos(dias),
 activa boolean not null default true, generica boolean not null default false, nota text, creado timestamptz default now(), por text);
alter table ami360.precios_eps_clientes enable row level security;
insert into ami360.precios_eps_clientes(nombre, plazo_dias, generica, por)
 select 'EPS (30 días)', 30, true, 'Claude' where not exists (select 1 from ami360.precios_eps_clientes);

-- Precio por la regla (uno por producto y plazo); se recalcula; nunca toca los negociados
create table if not exists ami360.precios_eps(
 codigo text not null, plazo_dias int not null references ami360.precios_eps_plazos(dias) on delete cascade,
 nombre text, costo numeric, contenido numeric, margen_pct numeric, precio numeric, precio_um numeric, tope numeric, limitado boolean default false,
 fuente_costo text, calculado timestamptz default now(), por text, primary key (codigo, plazo_dias));
alter table ami360.precios_eps enable row level security;

create table if not exists ami360.precios_eps_negociados(
 id bigserial primary key, eps_id bigint not null references ami360.precios_eps_clientes(id), codigo text not null,
 precio_presentacion numeric not null check (precio_presentacion > 0), precio_unidad numeric,
 vigente_desde date not null default current_date, vigente_hasta date, nota text, actualizado_por text, actualizado timestamptz default now());
alter table ami360.precios_eps_negociados enable row level security;
create index if not exists precios_eps_neg_ix on ami360.precios_eps_negociados(eps_id, codigo, vigente_desde desc);

do $$ begin
 create policy eps_plazos_ger on ami360.precios_eps_plazos for select to authenticated using (ami360.es_gerencia());
 create policy eps_clientes_ger on ami360.precios_eps_clientes for select to authenticated using (ami360.es_gerencia());
 create policy eps_precios_ger on ami360.precios_eps for select to authenticated using (ami360.es_gerencia());
 create policy eps_neg_ger on ami360.precios_eps_negociados for select to authenticated using (ami360.es_gerencia());
exception when duplicate_object then null; end $$;
grant select on ami360.precios_eps_plazos, ami360.precios_eps_clientes, ami360.precios_eps, ami360.precios_eps_negociados to authenticated;

-- Contenido (unidades mínimas por presentación) de un producto
create or replace function ami360.prod_contenido(p_codigo text) returns numeric language sql stable security definer set search_path = ami360, public as $f$
 select coalesce((select nullif(contenido, 0) from ami360.med_unidad where codigo = p_codigo limit 1), (select nullif(unid, 0) from ami360.med_ficha where codigo = p_codigo limit 1)) $f$;

-- ═════ Recalcular los precios por regla ═════
-- Sin p_codigo: todos los productos de la 011 con costo. Con p_codigo y p_costo: un producto (p. ej. desde la recepción Tatamá, antes de que exista en la 011).
create or replace function ami360.eps_recalcular(p_codigo text default null, p_costo numeric default null, p_contenido numeric default null) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare r record; pl record; n int := 0; lim int := 0; sin int := 0; v_p numeric; v_t jsonb; v_tope numeric; v_lim boolean; v_cont numeric; v_yo text := coalesce(ami360.mi_nombre_(), 'sistema');
begin
 if not ami360.es_gerencia() and current_user not in ('postgres', 'supabase_admin') then raise exception 'Solo gerencia'; end if;
 for r in
  select c.codigo, c.nombre, c.costo, c.cum, c.fuente from (
   select s.codigo, max(s.nombre) nombre, max(s.cum) cum,
    coalesce(sum(s.costo * s.existen) filter (where s.existen > 0 and s.costo > 0) / nullif(sum(s.existen) filter (where s.existen > 0 and s.costo > 0), 0),
             (array_agg(s.costo order by s.id desc) filter (where s.costo > 0))[1]) costo, 'bodega 011' fuente
   from ami360.farm_stock s where s.bodega = '011' and (p_codigo is null or s.codigo = p_codigo) and p_costo is null group by s.codigo
   union all select p_codigo, (select max(descripcion) from ami360.tatama_compra_lineas where codigo = p_codigo),
    (select cum from ami360.tatama_compra_lineas where codigo = p_codigo and cum is not null order by id desc limit 1), p_costo, 'recepción Tatamá'
   where p_codigo is not null and p_costo is not null) c
 loop
  if coalesce(r.costo, 0) <= 0 then sin := sin + 1; continue; end if;
  v_cont := coalesce(p_contenido, ami360.prod_contenido(r.codigo)); v_t := ami360.pmv_tope(r.codigo, r.cum, v_cont); v_tope := (v_t->>'tope')::numeric;
  for pl in select * from ami360.precios_eps_plazos loop
   v_p := ceil(r.costo * (1 + pl.margen_pct / 100) / 100) * 100; v_lim := v_tope is not null and v_p > v_tope; if v_lim then v_p := v_tope; end if;
   insert into ami360.precios_eps(codigo, plazo_dias, nombre, costo, contenido, margen_pct, precio, precio_um, tope, limitado, fuente_costo, calculado, por)
   values (r.codigo, pl.dias, r.nombre, round(r.costo, 2), v_cont, pl.margen_pct, v_p, case when v_cont > 0 then ceil(v_p / v_cont) end, v_tope, v_lim, r.fuente, now(), v_yo)
   on conflict (codigo, plazo_dias) do update set nombre = excluded.nombre, costo = excluded.costo, contenido = excluded.contenido, margen_pct = excluded.margen_pct, precio = excluded.precio,
    precio_um = excluded.precio_um, tope = excluded.tope, limitado = excluded.limitado, fuente_costo = excluded.fuente_costo, calculado = now(), por = excluded.por;
  end loop;
  n := n + 1; if v_tope is not null and exists (select 1 from ami360.precios_eps where codigo = r.codigo and limitado) then lim := lim + 1; end if;
 end loop;
 return jsonb_build_object('productos', n, 'limitados', lim, 'sin_costo', sin);
end $f$;

-- ═════ Precio efectivo de una EPS: 1) negociado vigente, 2) regla por plazo ═════
create or replace function ami360.eps_precio_(p_codigo text, p_eps bigint) returns jsonb language sql stable security definer set search_path = ami360, public as $f$
 with c as (select * from ami360.precios_eps_clientes where id = p_eps),
 n as (select g.* from ami360.precios_eps_negociados g where g.eps_id = p_eps and g.codigo = p_codigo and g.vigente_desde <= current_date and (g.vigente_hasta is null or g.vigente_hasta >= current_date) order by g.vigente_desde desc, g.id desc limit 1),
 r as (select e.* from ami360.precios_eps e, c where e.codigo = p_codigo and e.plazo_dias = c.plazo_dias)
 select case when exists (select 1 from n) then (select jsonb_build_object('fuente', 'NEGOCIADO', 'precio', n.precio_presentacion, 'precio_um', coalesce(n.precio_unidad, case when r.contenido > 0 then ceil(n.precio_presentacion / r.contenido) end), 'plazo', (select plazo_dias from c), 'regla', r.precio, 'margen', r.margen_pct, 'costo', r.costo, 'tope', r.tope, 'nota', n.nota, 'desde', n.vigente_desde) from n left join r on true)
  when exists (select 1 from r) then (select jsonb_build_object('fuente', 'REGLA', 'precio', r.precio, 'precio_um', r.precio_um, 'plazo', r.plazo_dias, 'regla', r.precio, 'margen', r.margen_pct, 'costo', r.costo, 'tope', r.tope, 'limitado', r.limitado) from r)
  else null end $f$;
revoke execute on function ami360.eps_precio_(text, bigint) from public, anon, authenticated;

-- Panel (solo gerencia): configuración + precios de los productos pedidos
create or replace function ami360.eps_panel(p_codigos text[] default null) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 return jsonb_build_object(
  'plazos', (select coalesce(jsonb_agg(to_jsonb(p) order by p.dias), '[]') from ami360.precios_eps_plazos p),
  'clientes', (select coalesce(jsonb_agg(to_jsonb(c) order by c.generica, c.nombre), '[]') from ami360.precios_eps_clientes c),
  'alerta', (select pct from ami360.precios_margen_min where canal = 'eps_alerta'),
  'productos', (select coalesce(jsonb_object_agg(x.codigo, jsonb_build_object(
     'nombre', x.nombre, 'costo', x.costo, 'contenido', x.contenido, 'tope', x.tope, 'existen', (select sum(existen) from ami360.farm_stock where bodega = '011' and codigo = x.codigo),
     'regla', (select jsonb_object_agg(e.plazo_dias, jsonb_build_object('precio', e.precio, 'precio_um', e.precio_um, 'margen', e.margen_pct, 'limitado', e.limitado)) from ami360.precios_eps e where e.codigo = x.codigo),
     'eps', (select jsonb_object_agg(c.id, ami360.eps_precio_(x.codigo, c.id)) from ami360.precios_eps_clientes c where c.activa),
     'regulado', ami360.pmv_tope(x.codigo, null, x.contenido))), '{}')
   from (select distinct on (codigo) codigo, nombre, costo, contenido, tope from ami360.precios_eps where p_codigos is null or codigo = any(p_codigos) order by codigo, plazo_dias) x),
  'sin_costo', (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'nombre', nombre, 'existen', ex)), '[]') from (select codigo, max(nombre) nombre, sum(existen) ex from ami360.farm_stock where bodega = '011' group by codigo having coalesce(max(costo), 0) <= 0) s where p_codigos is null or codigo = any(p_codigos)));
end $f$;

-- Configuración: plazos (% por días) y EPS (nombre, NIT, plazo, activa)
create or replace function ami360.eps_config_guardar(p jsonb) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare x jsonb; v_yo text := ami360.mi_nombre_(); n int := 0; v_id bigint;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 for x in select value from jsonb_array_elements(coalesce(p->'plazos', '[]')) loop
  if (x->>'dias')::int not between 1 and 365 or (x->>'margen_pct')::numeric not between 0 and 300 then raise exception 'Plazo o porcentaje no válido'; end if;
  insert into ami360.precios_eps_plazos(dias, margen_pct, nota, actualizado, por) values ((x->>'dias')::int, (x->>'margen_pct')::numeric, coalesce(x->>'nota', 'Definido por gerencia'), now(), v_yo)
  on conflict (dias) do update set margen_pct = excluded.margen_pct, nota = case when ami360.precios_eps_plazos.margen_pct is distinct from excluded.margen_pct then 'Definido por gerencia' else ami360.precios_eps_plazos.nota end, actualizado = now(), por = v_yo;
  insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (v_yo, 'precios_eps_plazos', x->>'dias', '-', 'margen_pct', null, x->>'margen_pct', 'EPS'); n := n + 1;
 end loop;
 for x in select value from jsonb_array_elements(coalesce(p->'clientes', '[]')) loop
  if coalesce(trim(x->>'nombre'), '') = '' then raise exception 'Falta el nombre de la EPS'; end if;
  if not exists (select 1 from ami360.precios_eps_plazos where dias = (x->>'plazo_dias')::int) then raise exception 'Ese plazo no existe: créelo primero en la tabla de plazos'; end if;
  v_id := nullif(x->>'id', '')::bigint;
  if v_id is null then insert into ami360.precios_eps_clientes(nombre, nit, plazo_dias, activa, por) values (upper(trim(x->>'nombre')), nullif(trim(x->>'nit'), ''), (x->>'plazo_dias')::int, coalesce((x->>'activa')::boolean, true), v_yo);
  else update ami360.precios_eps_clientes set nombre = upper(trim(x->>'nombre')), nit = nullif(trim(x->>'nit'), ''), plazo_dias = (x->>'plazo_dias')::int, activa = coalesce((x->>'activa')::boolean, activa), generica = false where id = v_id; end if;
  insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (v_yo, 'precios_eps_clientes', coalesce(v_id::text, 'nueva'), '-', 'eps', null, x::text, 'EPS'); n := n + 1;
 end loop;
 if jsonb_array_length(coalesce(p->'plazos', '[]')) > 0 and coalesce((p->>'recalcular')::boolean, true) then perform ami360.eps_recalcular(); end if;
 return jsonb_build_object('cambios', n);
end $f$;

-- Precio negociado de una EPS (uno a uno). p_precio null = quitar el negociado (vuelve a la regla). Bloquea si pasa del PMV.
create or replace function ami360.eps_negociado_guardar(p_eps bigint, p_codigo text, p_precio numeric, p_precio_um numeric default null, p_nota text default null) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare v_yo text := ami360.mi_nombre_(); t jsonb; c numeric; a numeric; al text := 'ok'; v_cont numeric := ami360.prod_contenido(p_codigo);
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if not exists (select 1 from ami360.precios_eps_clientes where id = p_eps) then raise exception 'EPS no válida'; end if;
 select costo into c from ami360.precios_eps where codigo = p_codigo order by plazo_dias limit 1;
 select pct into a from ami360.precios_margen_min where canal = 'eps_alerta';
 update ami360.precios_eps_negociados set vigente_hasta = current_date - 1, actualizado = now(), actualizado_por = v_yo
  where eps_id = p_eps and codigo = p_codigo and (vigente_hasta is null or vigente_hasta >= current_date) and vigente_desde < current_date;
 delete from ami360.precios_eps_negociados where eps_id = p_eps and codigo = p_codigo and vigente_desde = current_date;
 if p_precio is null then
  insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (v_yo, 'precios_eps_negociados', p_eps::text, p_codigo, 'negociado', null, 'quitado (vuelve a la regla)', 'EPS');
  return jsonb_build_object('alerta', 'quitado');
 end if;
 t := ami360.pmv_tope(p_codigo, null, v_cont);
 if t is not null and round(p_precio) > (t->>'tope')::numeric then raise exception 'Precio regulado: no puede pasar de $% por presentación (PMV $%)', (t->>'tope')::numeric, round((t->>'pmv')::numeric); end if;
 if c is not null then al := case when p_precio < c then 'rojo' when p_precio < c * (1 + coalesce(a, 15) / 100) then 'amarillo' else 'ok' end; end if;
 insert into ami360.precios_eps_negociados(eps_id, codigo, precio_presentacion, precio_unidad, nota, actualizado_por)
 values (p_eps, p_codigo, round(p_precio), coalesce(round(p_precio_um), case when v_cont > 0 then ceil(round(p_precio) / v_cont) end), p_nota, v_yo);
 insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (v_yo, 'precios_eps_negociados', p_eps::text, p_codigo, 'negociado', null, round(p_precio)::text, 'EPS');
 return jsonb_build_object('alerta', al, 'costo', c);
end $f$;

-- Pegar una lista desde Excel/CSV: [{q: código o nombre, precio}] → busca el producto y guarda el negociado de esa EPS
create or replace function ami360.eps_negociados_pegar(p_eps bigint, p_lineas jsonb) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare x jsonb; v_cod text; k int; ok int := 0; no jsonb := '[]'; al jsonb := '[]'; r jsonb; v_q text;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 for x in select value from jsonb_array_elements(coalesce(p_lineas, '[]')) loop
  v_q := trim(x->>'q'); v_cod := null;
  if v_q = '' or nullif(x->>'precio', '') is null then continue; end if;
  select codigo into v_cod from (select codigo from ami360.farm_stock where codigo = v_q or barras = v_q or cum = v_q union select codigo from ami360.precios_eps where codigo = v_q) z limit 1;
  if v_cod is null then
   select count(distinct codigo), min(codigo) into k, v_cod from ami360.farm_stock where bodega = '011' and nombre ilike '%' || v_q || '%';
   if k <> 1 then select count(distinct codigo), min(codigo) into k, v_cod from ami360.farm_stock where nombre ilike '%' || v_q || '%'; end if;
   if k <> 1 then no := no || jsonb_build_object('q', v_q, 'motivo', case when k = 0 then 'no encontrado' else k || ' productos parecidos: escriba el código' end); continue; end if;
  end if;
  begin
   r := ami360.eps_negociado_guardar(p_eps, v_cod, (x->>'precio')::numeric, null, 'Pegado de lista');
   ok := ok + 1; if r->>'alerta' in ('rojo', 'amarillo') then al := al || jsonb_build_object('codigo', v_cod, 'alerta', r->>'alerta', 'precio', x->>'precio', 'costo', r->>'costo'); end if;
  exception when others then no := no || jsonb_build_object('q', v_q, 'motivo', sqlerrm);
  end;
 end loop;
 return jsonb_build_object('guardados', ok, 'no', no, 'alertas', al);
end $f$;

-- ═════ Venta de la 011 (personal de farmacia y gerencia) ═════
create or replace function ami360.eps_clientes_venta() returns jsonb language sql stable security definer set search_path = ami360, public as $f$
 select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'nit', nit, 'plazo_dias', plazo_dias, 'generica', generica) order by generica, nombre), '[]') from ami360.precios_eps_clientes where activa $f$;
create or replace function ami360.eps_buscar(p_texto text, p_eps bigint) returns table(codigo text, nombre text, laboratorio text, existen numeric, precio numeric, precio_um numeric, contenido numeric, fuente text, bodega text) language sql stable security definer set search_path = ami360, public as $f$
 with q as (select array(select w from regexp_split_to_table(translate(lower(coalesce(p_texto, '')), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]+') w where length(w) > 0) p, trim(p_texto) o)
 select s.codigo, max(s.nombre), max(s.laboratorio), sum(greatest(s.existen, 0)) filter (where s.fvence is null or s.fvence >= current_date),
  (ami360.eps_precio_(s.codigo, p_eps)->>'precio')::numeric, (ami360.eps_precio_(s.codigo, p_eps)->>'precio_um')::numeric, ami360.prod_contenido(s.codigo), ami360.eps_precio_(s.codigo, p_eps)->>'fuente', '011'
 from ami360.farm_stock s, q where s.bodega = '011' and (s.codigo = q.o or s.barras = q.o or s.cum = q.o or
  (select bool_and(translate(lower(s.nombre || ' ' || coalesce(s.laboratorio, '')), 'áéíóúüñ', 'aeiouun') like '%' || w || '%') from unnest(q.p) w))
 group by s.codigo order by 2 limit 30 $f$;
-- Marca la factura de una venta de la 011 como dispensación (para la descripción larga de afacturar) y deja la EPS y el plazo
create or replace function ami360.eps_marcar_venta(p_atencion bigint, p_eps bigint) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare c ami360.precios_eps_clientes; n int;
begin
 select * into c from ami360.precios_eps_clientes where id = p_eps; if not found then raise exception 'EPS no válida'; end if;
 update ami360.fac_prueba set datos = coalesce(datos, '{}') || jsonb_build_object('bodega', '011', 'dispensacion', true, 'eps_id', c.id, 'eps', c.nombre, 'eps_nit', c.nit, 'plazo_dias', c.plazo_dias),
  nota = coalesce(nota || ' · ', '') || 'Dispensación EPS: ' || c.nombre || ' (' || c.plazo_dias || ' días)'
  where p_atencion = any(atenciones) and not (coalesce(datos, '{}') ? 'eps_id');
 get diagnostics n = row_count; return jsonb_build_object('facturas', n);
end $f$;

-- ═════ Panel de recepción Tatamá: tope = PMV por presentación (antes multiplicaba por el contenido) ═════
do $$ declare d text := pg_get_functiondef('ami360.tatama_panel_guardar(jsonb)'::regprocedure); d2 text;
begin
 d2 := replace(d, 'if rg is not null and v_cont is not null then', 'if rg is not null then');
 d2 := replace(d2, 'tope := (rg->>''precio_max'')::numeric * v_cont;', 'tope := floor((rg->>''precio_max'')::numeric / 100) * 100; /* v386: PMV por presentación, hacia abajo a la centena */');
 d2 := replace(d2, 'round((rg->>''precio_max'')::numeric), coalesce(rg->>''unidad'',''unidad'')', 'round(coalesce((rg->>''precio_max_unidad'')::numeric, 0)), ''unidad mínima''');
 if d2 = d or position('v386' in d2) = 0 then raise exception 'No se pudo ajustar tatama_panel_guardar (texto distinto)'; end if;
 execute d2;
end $$;

grant execute on function ami360.pmv_tope(text, text, numeric), ami360.prod_contenido(text), ami360.eps_recalcular(text, numeric, numeric), ami360.eps_panel(text[]), ami360.eps_config_guardar(jsonb),
 ami360.eps_negociado_guardar(bigint, text, numeric, numeric, text), ami360.eps_negociados_pegar(bigint, jsonb), ami360.eps_clientes_venta(), ami360.eps_buscar(text, bigint), ami360.eps_marcar_venta(bigint, bigint) to authenticated;
revoke execute on function ami360.pmv_tope(text, text, numeric), ami360.prod_contenido(text), ami360.eps_recalcular(text, numeric, numeric), ami360.eps_panel(text[]), ami360.eps_config_guardar(jsonb),
 ami360.eps_negociado_guardar(bigint, text, numeric, numeric, text), ami360.eps_negociados_pegar(bigint, jsonb), ami360.eps_clientes_venta(), ami360.eps_buscar(text, bigint), ami360.eps_marcar_venta(bigint, bigint) from public, anon;

-- ═════ Lista para Edwin: precios que hoy pasan del PMV en cualquier canal (no se cambian en masa) ═════
create or replace function ami360.precios_sobre_pmv() returns table(codigo text, nombre text, cum text, pmv numeric, tope numeric, canal text, precio numeric) language plpgsql stable security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() and current_user not in ('postgres', 'supabase_admin') then raise exception 'Solo gerencia'; end if;
 return query
 with p as (select s.codigo, max(s.nombre) nombre, max(s.cum) cum from ami360.farm_stock s group by s.codigo),
 rr as (select p.*, ami360.pmv_tope(p.codigo, p.cum, null) t from p),
 r as (select * from rr where t is not null),
 c as (
  select r.codigo, r.nombre, r.t->>'cum' cum, (r.t->>'pmv')::numeric pmv, (r.t->>'tope')::numeric tope, 'Bodega ' || s.bodega || ' · ' || x.k canal, max(x.v) v
   from r join ami360.farm_stock s on s.codigo = r.codigo cross join lateral (values ('particular', s.p1), ('TTP', s.p2), ('convenio', s.p3)) x(k, v) group by 1,2,3,4,5,6
  union all select r.codigo, r.nombre, r.t->>'cum', (r.t->>'pmv')::numeric, (r.t->>'tope')::numeric, 'Página', (ami360.prod_web(r.codigo, r.nombre)->>'precio')::numeric from r
  union all select r.codigo, r.nombre, r.t->>'cum', (r.t->>'pmv')::numeric, (r.t->>'tope')::numeric, 'Mercado Libre', m.propio from r join ami360.ml_ref m on m.codigo = r.codigo
  union all select r.codigo, r.nombre, r.t->>'cum', (r.t->>'pmv')::numeric, (r.t->>'tope')::numeric, 'Tatamá ' || lower(tp.linea), greatest(tp.contado, tp.d30, tp.d60, tp.d90, tp.d120) from r join ami360.tatama_precios tp on tp.codigo = r.codigo
  union all select r.codigo, r.nombre, r.t->>'cum', (r.t->>'pmv')::numeric, (r.t->>'tope')::numeric, 'Portal droguerías', greatest(pf.precio_contado, pf.precio_30, pf.precio_60, pf.precio_90, pf.precio_120) from r join ami360.tat_portafolio pf on pf.codigo = r.codigo
  union all select e.codigo, r.nombre, r.t->>'cum', (r.t->>'pmv')::numeric, (r.t->>'tope')::numeric, 'EPS ' || e.plazo_dias || ' d', e.precio from r join ami360.precios_eps e on e.codigo = r.codigo)
 select c.codigo, c.nombre, c.cum, c.pmv, c.tope, c.canal, round(c.v) from c where c.v > c.tope order by c.nombre, c.canal;
end $f$;
revoke execute on function ami360.precios_sobre_pmv() from public, anon; grant execute on function ami360.precios_sobre_pmv() to authenticated;

-- ═════ Cálculo inicial (todos los productos de la 011 con costo, 4 plazos) ═════
select ami360.eps_recalcular();

-- ═════ Órdenes y proceso ═════
insert into ami360.cm_ordenes(area, orden, dada_en, fuente, activa) values
 ('Farmacia · precios', 'Bodega 011 · Dispensación es para venderle a las EPS: no usa particular/TTP/convenio. Un precio por EPS = costo × (1 + % del plazo de pago): 30 d 40 % (base); 60/90/120 d 45/50/55 % sugeridos por confirmar (tabla precios_eps_plazos). EPS en precios_eps_clientes (nombre, NIT, plazo). Prioridad: 1) precio negociado vigente de esa EPS (precios_eps_negociados; alerta amarilla < costo+15 %, roja < costo; no deja pasar del PMV), 2) regla por plazo. Redondeo hacia arriba a la centena; precio por presentación y por unidad mínima. La venta de la 011 pide la EPS, toma su precio y su plazo (crédito, vence = fecha + plazo) y marca la factura como dispensación (datos.bodega 011).', current_date, 'Edwin (chat 29 dic 2026 10:44–10:49)', true),
 ('Farmacia · precios', 'Política «no peleemos con la norma»: ningún canal (particular, TTP, convenio, página, Mercado Libre, Tatamá institucional/comercial, portal, 011/EPS) supera el precio máximo regulado (PMV); tope = PMV redondeado hacia abajo a la centena. Aunque a IPS la norma permite PMV × 1,07, AMI usa el PMV. Si un precio se pasa: rojo y no deja guardar. Los precios actuales por encima se ajustan uno a uno con Edwin (no en masa).', current_date, 'Edwin (chat 29 dic 2026 10:53)', true),
 ('Tatamá · precios', 'Tatamá institucional: escalones sobre costo 20 / 23 / 25 / 27 / 30 % (contado / 30 / 60 / 90 / 120 d), nunca por encima del PMV. Tatamá comercial y portal droguerías: el drogista gana 40 / 38 / 36 / 34 / 32 % sobre el PVP; PVP = menor entre el particular de la 010 y el PMV; piso costo × 1,30 (amarillo si deja al drogista con menos del 40 %, rojo si pasa el PVP); sin PVP: costo × 1,30 y aviso. Porcentajes en precios_margen_min (canales contado..d120, drog_*, com_piso).', current_date, 'Edwin (chat 29 dic 2026 10:47)', true);
insert into ami360.cm_procesos(area, proceso, estado, siguiente_paso, responsable, nota) values
 ('Farmacia · precios', 'Precios EPS de la bodega 011 (dispensación) y tope regulado en todos los canales', 'EN CURSO',
  'Edwin revisa los precios EPS (Centro de mando › Farmacia › Dispensación), confirma los % de 60/90/120 días, crea las EPS reales con su plazo y ajusta uno a uno los precios que hoy pasan del PMV.', 'Edwin',
  'v386 · SQL sql/v386_precios_eps_dispensacion.sql. Acetazolamida 01800030 NO es regulada (el 37.188 era de duloxetina): queda con sus precios.');
