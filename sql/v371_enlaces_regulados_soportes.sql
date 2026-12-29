-- v371 · RECEPCIÓN TATAMÁ: ENLACE CON PÁGINA/ML, PRECIOS ANTERIORES, CREAR EN BODEGA AL REMITIR, REGULADOS, MÁRGENES CONFIGURABLES Y SOPORTES (29 dic 2026). Solo agrega.
-- Lecturas del esquema manager: SOLO LECTURA (copia ya cargada; no se corre nada de Manager).

create or replace function ami360.num_(t anyelement) returns numeric language sql immutable as $f$ select case when trim(t::text) ~ '^-?[0-9]+(\.[0-9]+)?$' then trim(t::text)::numeric end $f$;
-- ═════ Márgenes mínimos por canal (configurables; por confirmar con gerencia) ═════
create table if not exists ami360.precios_margen_min(canal text primary key, pct numeric not null, nota text, actualizado timestamptz default now(), por text);
alter table ami360.precios_margen_min enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename='precios_margen_min' and policyname='pmm_ger') then
 create policy pmm_ger on ami360.precios_margen_min for select to authenticated using (ami360.es_gerencia()); end if; end $$;
grant select on ami360.precios_margen_min to authenticated;
insert into ami360.precios_margen_min(canal, pct, nota) values ('contado',15,'Tatamá contado'),('d30',17,'Tatamá 30 días'),('d60',19,'Tatamá 60 días'),('d90',21,'Tatamá 90 días'),('d120',23,'Tatamá 120 días'),
 ('p1',25,'Particular (por confirmar)'),('p2',15,'TTP (por confirmar)'),('p3',15,'Convenio (por confirmar)'),('web',25,'Página (por confirmar)'),('ml',35,'Mercado Libre (por confirmar)') on conflict do nothing;
create or replace function ami360.precios_margen_poner(p_canal text, p_pct numeric) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 update ami360.precios_margen_min set pct = p_pct, actualizado = now(), por = ami360.tatama_yo() where canal = p_canal; if not found then raise exception 'Canal no válido'; end if; end $f$;

-- ═════ Enlace de cada producto con la página y Mercado Libre ═════
create table if not exists ami360.prod_enlace(codigo text primary key, web_id text, ml_id text, por text, en timestamptz default now());
alter table ami360.prod_enlace enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename='prod_enlace' and policyname='prod_enlace_ger') then
 create policy prod_enlace_ger on ami360.prod_enlace for select to authenticated using (ami360.es_gerencia()); end if; end $$;
grant select on ami360.prod_enlace to authenticated;

create or replace function ami360.prod_barras(p_codigo text) returns text language sql stable security definer set search_path = ami360, public as
$f$ select coalesce((select nullif(trim(barras),'') from ami360.farm_stock where codigo = p_codigo and nullif(trim(barras),'') is not null limit 1),
  (select nullif(trim(barras::text),'') from manager.producto where trim(codigo::text) = p_codigo and nullif(trim(barras::text),'') is not null limit 1)) $f$;
create or replace function ami360.prod_nombre(p_codigo text, p_desc text) returns text language sql stable security definer set search_path = ami360, public as
$f$ select coalesce((select trim(nombre::text) from manager.producto where trim(codigo::text) = p_codigo order by (trim(bodega::text) in ('009','010')) desc limit 1),
  (select nombre from ami360.farm_stock where codigo = p_codigo limit 1), p_desc) $f$;

-- Página: enlace confirmado → foto → SKU/barras → nombre parecido (con confianza)
create or replace function ami360.prod_web(p_codigo text, p_desc text default null) returns jsonb language plpgsql stable security definer set search_path = ami360, public, extensions as $f$
declare v text; c text; b text := ami360.prod_barras(p_codigo); n text := upper(ami360.prod_nombre(p_codigo, p_desc)); s real;
begin
 select web_id into v from ami360.prod_enlace where codigo = p_codigo and web_id is not null; if v is not null then c := 'confirmado'; end if;
 if v is null then select web_id::text into v from ami360.med_foto where codigo = p_codigo and web_id is not null; if v is not null then c := 'alta (foto)'; end if; end if;
 if v is null then select id::text into v from ami360.web_productos where sku in (p_codigo, b) limit 1; if v is not null then c := 'alta (SKU/barras)'; end if; end if;
 if v is null and n is not null then select id::text, extensions.similarity(upper(nombre), n) into v, s from ami360.web_productos order by extensions.similarity(upper(nombre), n) desc limit 1;
  if s >= 0.97 then c := 'alta (nombre igual)'; elsif s >= 0.62 then c := 'media (nombre ' || round(s * 100) || '%)'; elsif s >= 0.42 then c := 'baja (nombre ' || round(s * 100) || '%)'; else v := null; end if; end if;
 if v is null then return null; end if;
 return (select jsonb_build_object('id', w.id, 'precio', w.precio, 'nombre', w.nombre, 'conf', c) from ami360.web_productos w where w.id::text = v);
end $f$;
-- Mercado Libre: enlace confirmado → foto → GTIN/SKU → nombre parecido
create or replace function ami360.prod_ml(p_codigo text, p_desc text default null) returns jsonb language plpgsql stable security definer set search_path = ami360, public, extensions as $f$
declare v text; c text; b text := ami360.prod_barras(p_codigo); n text := upper(ami360.prod_nombre(p_codigo, p_desc)); s real;
begin
 select ml_id into v from ami360.prod_enlace where codigo = p_codigo and ml_id is not null; if v is not null then c := 'confirmado'; end if;
 if v is null then select ml_id into v from ami360.med_foto where codigo = p_codigo and ml_id is not null; if v is not null then c := 'alta (foto)'; end if; end if;
 if v is null and b is not null then select id into v from ami360.ml_productos where gtin = b order by (estado = 'active') desc limit 1; if v is not null then c := 'alta (código de barras)'; end if; end if;
 if v is null then select id into v from ami360.ml_productos where sku in (p_codigo, b) order by (estado = 'active') desc limit 1; if v is not null then c := 'alta (SKU)'; end if; end if;
 if v is null and n is not null then select id, extensions.similarity(upper(titulo), n) into v, s from ami360.ml_productos order by extensions.similarity(upper(titulo), n) desc limit 1;
  if s >= 0.97 then c := 'alta (nombre igual)'; elsif s >= 0.62 then c := 'media (nombre ' || round(s * 100) || '%)'; elsif s >= 0.42 then c := 'baja (nombre ' || round(s * 100) || '%)'; else v := null; end if; end if;
 if v is null then return null; end if;
 return (select jsonb_build_object('id', m.id, 'estado', m.estado, 'gtin', m.gtin, 'nombre', m.titulo, 'conf', c) from ami360.ml_productos m where m.id = v);
end $f$;

create or replace function ami360.prod_enlazar(p_codigo text, p_canal text, p_id text) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare r jsonb;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 p_id := nullif(trim(p_id), '');
 if p_canal = 'web' then
  if p_id is not null and not exists (select 1 from ami360.web_productos where id::text = p_id) then raise exception 'Ese producto no está en la página (id %)', p_id; end if;
  insert into ami360.prod_enlace(codigo, web_id, por) values (p_codigo, p_id, ami360.tatama_yo()) on conflict (codigo) do update set web_id = excluded.web_id, por = excluded.por, en = now();
 elsif p_canal = 'ml' then
  p_id := upper(p_id); if p_id is not null and p_id !~ '^MCO' then p_id := 'MCO' || p_id; end if;
  if p_id is not null and not exists (select 1 from ami360.ml_productos where id = p_id) then raise exception 'Esa publicación no está en la lista de Mercado Libre (%)', p_id; end if;
  insert into ami360.prod_enlace(codigo, ml_id, por) values (p_codigo, p_id, ami360.tatama_yo()) on conflict (codigo) do update set ml_id = excluded.ml_id, por = excluded.por, en = now();
 else raise exception 'Canal no válido'; end if;
 insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), 'prod_enlace', p_codigo, p_codigo, p_canal, null, p_id, 'ENLACE');
 return jsonb_build_object('web', ami360.prod_web(p_codigo), 'ml', ami360.prod_ml(p_codigo));
end $f$;
-- Buscar candidatos para enlazar a mano
create or replace function ami360.prod_buscar_canal(p_canal text, p_q text) returns jsonb language sql stable security definer set search_path = ami360, public, extensions as $f$
 select case when not ami360.es_gerencia() then '[]'::jsonb when p_canal = 'web' then
  (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'precio', precio)), '[]') from (select * from ami360.web_productos where upper(nombre) like '%' || upper(trim(p_q)) || '%' or id::text = trim(p_q) order by extensions.similarity(upper(nombre), upper(p_q)) desc limit 12) w)
 else (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', titulo, 'estado', estado)), '[]') from (select * from ami360.ml_productos where upper(titulo) like '%' || upper(trim(p_q)) || '%' or id = upper(trim(p_q)) or gtin = trim(p_q) order by extensions.similarity(upper(titulo), upper(p_q)) desc limit 12) m) end $f$;

-- ═════ Precios anteriores (propuesta) y precio base para crear en bodega ═════
create table if not exists ami360.precio_base(codigo text not null, bodega text not null, p1 numeric, p2 numeric, p3 numeric, por text, en timestamptz default now(), primary key(codigo, bodega));
alter table ami360.precio_base enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename='precio_base' and policyname='precio_base_ger') then
 create policy precio_base_ger on ami360.precio_base for select to authenticated using (ami360.es_gerencia()); end if; end $$;
grant select on ami360.precio_base to authenticated;

-- Última referencia conocida por bodega: farm_stock → respaldos del 22/23 dic → copia de Manager (precio→p1, precio1→p2, precio2→p3)
create or replace function ami360.prod_precios_previos(p_codigo text) returns jsonb language sql stable security definer set search_path = ami360, public as $f$
 select coalesce(jsonb_agg(x order by x->>'bodega'), '[]') from (
  select distinct on (b) jsonb_build_object('bodega', b, 'p1', p1, 'p2', p2, 'p3', p3, 'fuente', fu, 'barras', ba, 'cum', cu, 'invima', inv, 'laboratorio', lab, 'nombre', nom) x from (
   select bodega b, p1, p2, p3, 'Propuesta guardada en la recepción' fu, null ba, null cu, null inv, null lab, null nom, 1 o from ami360.precio_base where codigo = p_codigo
   union all select bodega, p1, p2, p3, 'Respaldo del 23 dic 2026', barras, cum, invima, laboratorio, nombre, 2 from ami360.respaldo_farm_stock_20261223 where codigo = p_codigo and bodega in ('009','010') and coalesce(p1, 0) > 0
   union all select bodega, p1, p2, p3, 'Respaldo del 22 dic 2026', barras, cum, invima, laboratorio, nombre, 3 from ami360.respaldo_farm_stock_20261222 where codigo = p_codigo and bodega in ('009','010') and coalesce(p1, 0) > 0
   union all select trim(bodega::text), nullif(ami360.num_(precio),0), nullif(ami360.num_(precio1),0), nullif(ami360.num_(precio2),0), 'Última copia de Manager', nullif(trim(barras::text),''), nullif(trim(cum::text),''), nullif(trim(invima::text),''), null, trim(nombre::text), 4 from manager.producto where trim(codigo::text) = p_codigo and trim(bodega::text) in ('009','010') and coalesce(ami360.num_(precio), 0) > 0
  ) z order by b, o) y $f$;

-- Al remitir: si el producto se creó en 009/010 sin precios ni datos, se llenan con el precio base o la última referencia (la remisión nunca falla por esto)
create or replace function ami360.tatama_t_crear_bodega() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare f ami360.farm_stock; pb ami360.precio_base; pr jsonb;
begin
 if coalesce(new.origen,'') <> 'REMISION_TATAMA' then return null; end if;
 select * into f from ami360.farm_stock where bodega = new.bodega and codigo = new.codigo and upper(coalesce(lote,'')) = upper(coalesce(new.lote,'')) limit 1;
 if not found or (f.p1 is not null and f.barras is not null) then return null; end if;
 select * into pb from ami360.precio_base where codigo = new.codigo and bodega = new.bodega;
 select x into pr from jsonb_array_elements(ami360.prod_precios_previos(new.codigo)) x where x->>'bodega' = new.bodega limit 1;
 update ami360.farm_stock set p1 = coalesce(p1, pb.p1, (pr->>'p1')::numeric), p2 = coalesce(p2, pb.p2, (pr->>'p2')::numeric), p3 = coalesce(p3, pb.p3, (pr->>'p3')::numeric),
  barras = coalesce(barras, pr->>'barras', ami360.prod_barras(new.codigo)), cum = coalesce(cum, pr->>'cum'), invima = coalesce(invima, pr->>'invima'), laboratorio = coalesce(laboratorio, pr->>'laboratorio')
 where bodega = new.bodega and codigo = new.codigo and (p1 is null or barras is null);
 return null;
exception when others then return null;
end $f$;
drop trigger if exists tatama_t_crear_bodega on ami360.farm_kardex;
create trigger tatama_t_crear_bodega after insert on ami360.farm_kardex for each row execute function ami360.tatama_t_crear_bodega();

-- ═════ Precios regulados (circular vigente MinSalud / SISMED) ═════
create table if not exists ami360.precios_regulados(id bigserial primary key, cum text, principio text, concentracion text, presentacion text, unidad text, precio_max numeric not null,
 circular text, vigencia date, fuente text, cargado timestamptz default now());
create index if not exists precios_regulados_cum on ami360.precios_regulados(cum);
alter table ami360.precios_regulados enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename='precios_regulados' and policyname='preg_ver') then
 create policy preg_ver on ami360.precios_regulados for select to authenticated using (true); end if; end $$;
grant select on ami360.precios_regulados to authenticated;
-- Tope del producto: por CUM (con o sin consecutivo). precio_max es por unidad mínima de dispensación (tableta, ml…)
create or replace function ami360.prod_regulado(p_codigo text, p_cum text default null) returns jsonb language sql stable security definer set search_path = ami360, public as $f$
 select to_jsonb(r) from ami360.precios_regulados r
 where r.cum is not null and (r.cum = coalesce(p_cum, (select cum from ami360.tatama_compra_lineas where codigo = p_codigo and cum is not null order by id desc limit 1), (select cum from ami360.farm_stock where codigo = p_codigo and cum is not null limit 1))
   or split_part(r.cum, '-', 1) = split_part(coalesce(p_cum, (select cum from ami360.tatama_compra_lineas where codigo = p_codigo and cum is not null order by id desc limit 1), ''), '-', 1) and r.cum not like '%-%')
   and (r.vigencia is null or r.vigencia <= current_date)
 order by (r.cum = p_cum) desc, r.vigencia desc nulls last limit 1 $f$;
grant execute on function ami360.prod_regulado(text, text) to authenticated;

-- ═════ Soportes de la recepción (certificados, fotos de novedades). Archivos en farmacia_soportes/tatama/… (privado) ═════
create table if not exists ami360.tatama_soportes(id bigserial primary key, compra_id bigint not null references ami360.tatama_compras(id) on delete cascade, linea_id bigint, path text not null,
 nombre text, tipo text default 'SOPORTE', por text, en timestamptz default now());
alter table ami360.tatama_soportes enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename='tatama_soportes' and policyname='tatama_sop_ver') then
 create policy tatama_sop_ver on ami360.tatama_soportes for select to authenticated using (ami360.farm_puede_ver() or ami360.es_rol('CALIDAD')); end if; end $$;
grant select on ami360.tatama_soportes to authenticated;
create or replace function ami360.tatama_soporte_poner(p_compra bigint, p_linea bigint, p_path text, p_nombre text, p_tipo text) returns bigint language plpgsql security definer set search_path = ami360, public as $f$
declare v bigint;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 if p_path !~ ('^tatama/' || p_compra || '/') or p_path ~* 'factura' then raise exception 'Ruta no válida'; end if;
 if not exists (select 1 from storage.objects where bucket_id = 'farmacia_soportes' and name = p_path) then raise exception 'El archivo no llegó'; end if;
 insert into ami360.tatama_soportes(compra_id, linea_id, path, nombre, tipo, por) values (p_compra, p_linea, p_path, left(p_nombre, 150), coalesce(nullif(p_tipo,''),'SOPORTE'), ami360.tatama_yo()) returning id into v;
 return v;
end $f$;
create or replace function ami360.tatama_soportes_ver(p_compra bigint) returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select case when ami360.farm_puede_ver() or ami360.es_rol('CALIDAD') then coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'linea_id', s.linea_id, 'path', s.path, 'nombre', s.nombre, 'tipo', s.tipo, 'por', s.por, 'en', s.en) order by s.id), '[]') else '[]' end
 from ami360.tatama_soportes s where s.compra_id = p_compra $f$;

-- El acta para la regente (sin precios) ahora con soportes
create or replace function ami360.tatama_acta_json(p_id bigint) returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select jsonb_build_object('id', c.id, 'nro', c.nro, 'proveedor', c.proveedor, 'nit', c.nit, 'factura', c.factura, 'fecha', c.fecha, 'recibido_en', c.recibido_en, 'recibido_por', c.recibido_por,
  'reviso', c.reviso, 'observaciones', c.observaciones, 'regente_id', c.regente_id, 'regente_nombre', c.regente_nombre, 'firma_estado', c.firma_estado, 'firma_regente', c.firma_regente,
  'firmado_en', c.firmado_en, 'firma_obs', c.firma_obs, 'firma_cargo', c.firma_cargo,
  'soportes', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'linea_id', s.linea_id, 'path', s.path, 'nombre', s.nombre, 'tipo', s.tipo) order by s.id), '[]') from ami360.tatama_soportes s where s.compra_id = c.id),
  'lineas', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'descripcion', l.descripcion, 'codigo', l.codigo, 'cum', l.cum, 'invima', l.invima, 'laboratorio', l.laboratorio, 'lote', l.lote, 'vence', l.vence,
     'presentacion', l.presentacion, 'und_min_caja', l.und_min_caja, 'unidad_min', l.unidad_min, 'recibidas', l.recibidas, 'und_caja', l.und_caja, 'linea', l.linea, 'estado', l.estado, 'novedad', l.novedad, 'verificado', l.verificado) order by l.n, l.id), '[]') from ami360.tatama_compra_lineas l where l.compra_id = c.id))
 from ami360.tatama_compras c where c.id = p_id $f$;

-- ═════ Panel de precios (solo gerencia): enlaces, precios previos, regulado y márgenes ═════
create or replace function ami360.tatama_panel_precios(p_compra bigint) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 return coalesce((select jsonb_object_agg(z.codigo, z.j) from (
  select c.codigo, jsonb_build_object(
   'stock', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'bodega', s.bodega, 'p1', s.p1, 'p2', s.p2, 'p3', s.p3, 'costo', s.costo) order by s.bodega), '[]')
     from (select distinct on (bodega) * from ami360.farm_stock where codigo = c.codigo and bodega in ('009','010') order by bodega, (existen > 0) desc, id desc) s),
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
  || jsonb_build_object('_margenes', (select jsonb_object_agg(canal, pct) from ami360.precios_margen_min));
end $f$;

-- Guardar: igual que antes + página/ML por el enlace + precio base para bodegas sin producto + tope regulado (bloquea)
create or replace function ami360.tatama_panel_guardar(p jsonb) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare v_cod text := p->>'codigo'; t jsonb; s jsonb; k text; n int := 0; v_l text; c jsonb; v_yo text := ami360.tatama_yo(); v_comp bigint := nullif(p->>'compra_id','')::bigint; a numeric; v numeric; f ami360.farm_stock; pend int := 0;
 rg jsonb := ami360.prod_regulado(p->>'codigo', nullif(p->>'cum','')); v_cont numeric := nullif(p->>'contenido','')::numeric; v_ux numeric := coalesce(nullif(p->>'und_caja','')::numeric, 1); tope numeric; tope_v numeric; j jsonb;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if coalesce(v_cod,'') = '' then raise exception 'Falta el producto'; end if;
 if rg is not null and v_cont is not null then
  tope := (rg->>'precio_max')::numeric * v_cont; tope_v := tope / v_ux;
  for j in select value from jsonb_each(coalesce(p->'tat','{}'::jsonb)) union all select coalesce(p->'portal','{}'::jsonb) loop
   for k in select x from unnest(array['contado','d30','d60','d90','d120']) x loop
    if nullif(j->>k,'') is not null and (j->>k)::numeric > tope then raise exception 'Precio regulado: no puede pasar de $% por presentación ($% por %)', round(tope), round((rg->>'precio_max')::numeric), coalesce(rg->>'unidad','unidad'); end if;
   end loop;
  end loop;
  for j in select value from jsonb_array_elements(coalesce(p->'stock','[]'::jsonb)) union all select value from jsonb_array_elements(coalesce(p->'previos','[]'::jsonb)) loop
   foreach k in array array['p1','p2','p3'] loop if nullif(j->>k,'') is not null and (j->>k)::numeric > tope_v then raise exception 'Precio regulado: % no puede pasar de $% por unidad de venta', k, round(tope_v); end if; end loop;
  end loop;
  if (nullif(p->>'web','')::numeric > tope) or (nullif(p->>'ml','')::numeric > tope) then raise exception 'Precio regulado: página o Mercado Libre no pueden pasar de $%', round(tope); end if;
 end if;
 for v_l, t in select * from jsonb_each(coalesce(p->'tat', '{}'::jsonb)) loop
  if v_l not in ('INSTITUCIONAL','COMERCIAL') then continue; end if;
  if not exists (select 1 from ami360.tatama_precios where codigo = v_cod and linea = v_l) then
   insert into ami360.tatama_precios(codigo, linea, nombre, costo_caja, und_caja, estado, compra_id, regulado)
   values (v_cod, v_l, coalesce(p->>'nombre', v_cod), nullif(p->>'costo_caja','')::numeric, nullif(p->>'und_caja','')::numeric, 'SUGERIDO – POR APROBAR', v_comp, tope);
   insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), 'tatama_precios', v_l, v_cod, 'crear', null, 'lista nueva desde la recepción', v_l);
  end if;
  c := '{}'::jsonb;
  foreach k in array array['contado','d30','d60','d90','d120'] loop
   if t ? k and nullif(t->>k,'') is not null then
    v := round((t->>k)::numeric); execute format('select %I from ami360.tatama_precios where codigo = $1 and linea = $2', k) into a using v_cod, v_l;
    if a is distinct from v then c := c || jsonb_build_object(k, v::text); insert into ami360.precios_cola(codigo, canal, ref, antes, nuevo, por, estado, detalle, compra_id, aplicado_en) values (v_cod, 'TATAMA_' || v_l, k, a, v, v_yo, 'APLICADO', 'tatama_precios', v_comp, now()); end if;
   end if;
  end loop;
  if c <> '{}'::jsonb then n := n + ami360.fg_tat_precio(v_cod, v_l, c); end if;
  update ami360.tatama_precios set estado = 'APROBADO', aprobado_por = v_yo, aprobado_en = now(), actualizado = now(), regulado = coalesce(tope, regulado) where codigo = v_cod and linea = v_l;
 end loop;
 if p ? 'portal' and jsonb_typeof(p->'portal') = 'object' then
  if not exists (select 1 from ami360.tat_portafolio where codigo = v_cod) then
   insert into ami360.tat_portafolio(codigo, costo, activo, descripcion, actualizado_por) values (v_cod, nullif(p->>'costo_und','')::numeric, false, p->>'nombre', v_yo);
  end if;
  for k, v_l in select * from (values ('contado','precio_contado'),('d30','precio_30'),('d60','precio_60'),('d90','precio_90'),('d120','precio_120')) x(a, b) loop
   if (p->'portal') ? k and nullif(p->'portal'->>k,'') is not null then
    v := round((p->'portal'->>k)::numeric); execute format('select %I from ami360.tat_portafolio where codigo = $1', v_l) into a using v_cod;
    if a is distinct from v then
     execute format('update ami360.tat_portafolio set %I = $1, actualizado = now(), actualizado_por = $2 where codigo = $3', v_l) using v, v_yo, v_cod;
     insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), 'tat_portafolio', v_cod, v_cod, v_l, a::text, v::text, 'PORTAL');
     insert into ami360.precios_cola(codigo, canal, ref, antes, nuevo, por, estado, detalle, compra_id, aplicado_en) values (v_cod, 'PORTAL', v_l, a, v, v_yo, 'APLICADO', 'tat_portafolio', v_comp, now());
     n := n + 1;
    end if;
   end if;
  end loop;
 end if;
 for s in select * from jsonb_array_elements(coalesce(p->'stock', '[]'::jsonb)) loop
  select * into f from ami360.farm_stock where id = (s->>'id')::bigint and codigo = v_cod; if not found then raise exception 'Producto de bodega no válido'; end if;
  c := '{}'::jsonb;
  foreach k in array array['p1','p2','p3'] loop
   if s ? k and nullif(s->>k,'') is not null then
    v := round((s->>k)::numeric); a := case k when 'p1' then f.p1 when 'p2' then f.p2 else f.p3 end;
    if a is distinct from v then c := c || jsonb_build_object(k, v::text); insert into ami360.precios_cola(codigo, canal, ref, antes, nuevo, por, estado, detalle, compra_id, aplicado_en) values (v_cod, 'BODEGA_' || f.bodega, k, a, v, v_yo, 'APLICADO', 'farm_stock (toda la bodega)', v_comp, now()); end if;
   end if;
  end loop;
  if c <> '{}'::jsonb then n := n + ami360.fg_editar(f.id, c, 'BODEGA'); end if;
 end loop;
 -- Bodegas donde el producto todavía no existe: precio base (se usa al remitir)
 for s in select * from jsonb_array_elements(coalesce(p->'previos', '[]'::jsonb)) loop
  if s->>'bodega' not in ('009','010') then continue; end if;
  insert into ami360.precio_base(codigo, bodega, p1, p2, p3, por) values (v_cod, s->>'bodega', round(nullif(s->>'p1','')::numeric), round(nullif(s->>'p2','')::numeric), round(nullif(s->>'p3','')::numeric), v_yo)
  on conflict (codigo, bodega) do update set p1 = excluded.p1, p2 = excluded.p2, p3 = excluded.p3, por = excluded.por, en = now();
  insert into ami360.fg_cambios(por, tabla, registro, bodega, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), 'precio_base', v_cod, s->>'bodega', v_cod, 'p1/p2/p3', null, concat_ws('/', s->>'p1', s->>'p2', s->>'p3'), 'AL REMITIR');
  n := n + 1;
 end loop;
 for k in select x from unnest(array['web','ml']) x loop
  if p ? k and nullif(p->>k,'') is not null then
   v := round((p->>k)::numeric); v_l := null; a := null;
   if k = 'web' then j := ami360.prod_web(v_cod, p->>'nombre'); v_l := j->>'id'; a := nullif(j->>'precio','')::numeric;
   else j := ami360.prod_ml(v_cod, p->>'nombre'); v_l := j->>'id'; select propio into a from ami360.ml_ref where codigo = v_cod; end if;
   if a is distinct from v then
    update ami360.precios_cola set estado = 'ERROR', resuelto = true, resuelto_nota = 'Reemplazado por un precio más nuevo', resuelto_por = v_yo, resuelto_en = now()
     where codigo = v_cod and canal = case k when 'web' then 'PAGINA' else 'ML' end and estado <> 'APLICADO' and not resuelto;
    insert into ami360.precios_cola(codigo, canal, ref, antes, nuevo, por, compra_id, estado, detalle) values (v_cod, case k when 'web' then 'PAGINA' else 'ML' end, v_l, a, v, v_yo, v_comp,
     case when v_l is null then 'ERROR' else 'PENDIENTE' end, case when v_l is null then case k when 'web' then 'No existe en la página: hay que crear el producto' else 'No existe en Mercado Libre: hay que crear la publicación (necesita el OK de Edwin)' end else null end);
    insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), case k when 'web' then 'web_productos' else 'ml_productos' end, coalesce(v_l, '-'), v_cod, 'precio (en cola)', a::text, v::text, upper(k));
    pend := pend + 1;
   end if;
  end if;
 end loop;
 return jsonb_build_object('cambios', n, 'en_cola', pend);
end $f$;

-- ¿Subir inventario?: usa el mismo enlace
create or replace function ami360.tatama_linea_online(p_id bigint, p_si boolean) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare l ami360.tatama_compra_lineas; c text; v_ml text; v_web text; v_yo text := ami360.tatama_yo();
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 select * into l from ami360.tatama_compra_lineas where id = p_id; if not found then raise exception 'Línea no encontrada'; end if;
 select estado into c from ami360.tatama_compras where id = l.compra_id; if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 update ami360.tatama_compra_lineas set subir_online = p_si where id = p_id;
 update ami360.precios_cola set estado = 'ERROR', resuelto = true, resuelto_nota = 'Cancelado: gerencia cambió la decisión', resuelto_por = v_yo, resuelto_en = now()
  where compra_id = l.compra_id and codigo = l.codigo and canal in ('ML_STOCK','PAGINA_STOCK') and estado <> 'APLICADO' and not resuelto;
 if p_si and l.codigo is not null then
  v_ml := ami360.prod_ml(l.codigo, l.descripcion)->>'id'; v_web := ami360.prod_web(l.codigo, l.descripcion)->>'id';
  insert into ami360.precios_cola(codigo, canal, ref, por, compra_id, estado, detalle) values
   (l.codigo, 'ML_STOCK', v_ml, v_yo, l.compra_id, case when v_ml is null then 'ERROR' else 'PENDIENTE' end, case when v_ml is null then 'No existe en Mercado Libre: hay que crear la publicación (necesita el OK de Edwin)' else 'Existencia desde Famisalud (010)' end),
   (l.codigo, 'PAGINA_STOCK', v_web, v_yo, l.compra_id, case when v_web is null then 'ERROR' else 'PENDIENTE' end, case when v_web is null then 'No existe en la página: hay que crear el producto' else 'Existencia desde Famisalud (010)' end);
 end if;
end $f$;

revoke execute on function ami360.tatama_t_crear_bodega(), ami360.prod_barras(text), ami360.prod_nombre(text, text), ami360.prod_web(text, text), ami360.prod_ml(text, text), ami360.prod_precios_previos(text) from public, anon, authenticated;
revoke execute on function ami360.precios_margen_poner(text, numeric), ami360.prod_enlazar(text, text, text), ami360.prod_buscar_canal(text, text), ami360.tatama_soporte_poner(bigint, bigint, text, text, text), ami360.tatama_soportes_ver(bigint) from public, anon;
grant execute on function ami360.precios_margen_poner(text, numeric), ami360.prod_enlazar(text, text, text), ami360.prod_buscar_canal(text, text), ami360.tatama_soporte_poner(bigint, bigint, text, text, text), ami360.tatama_soportes_ver(bigint) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','Recepción Tatamá (gerencia): cada producto se enlaza con la página y ML (barras/GTIN/SKU → CUM/foto → nombre, con confianza; «🔗 Enlazar» confirma); si no está en 009/010 se proponen los últimos precios (respaldos 22-23 dic y copia de Manager: precio→particular, precio1→TTP, precio2→convenio) y al remitir se crea con esos datos; referencia de mercado prioritaria (si ML falla, precios propios de página/ML); precios regulados: tope visible y bloqueante, y marca para la factura. Márgenes mínimos en la tabla precios_margen_min (por confirmar). Soportes 📎 por compra y por línea, visibles para la regente sin precios. 29-dic.');
select 'ok v371';
