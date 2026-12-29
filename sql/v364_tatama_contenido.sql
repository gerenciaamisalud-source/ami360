-- v364 · RECEPCIÓN TATAMÁ: CONTENIDO POR PRESENTACIÓN Y UNIDAD MÍNIMA (29 dic 2026). Solo agrega.
create table if not exists ami360.bk_tatama_lineas_20261229c as select * from ami360.tatama_compra_lineas;
alter table ami360.bk_tatama_lineas_20261229c enable row level security;
alter table ami360.tatama_compra_lineas add column if not exists unidad_min text;

create table if not exists ami360.tatama_unidades_min(nombre text primary key, orden int default 100, creado timestamptz default now(), creado_por text);
alter table ami360.tatama_unidades_min enable row level security;
do $$ begin
 if not exists (select 1 from pg_policies where tablename='tatama_unidades_min' and policyname='tatama_umin_ver') then
  create policy tatama_umin_ver on ami360.tatama_unidades_min for select to authenticated using (ami360.farm_puede_ver());
 end if; end $$;
grant select on ami360.tatama_unidades_min to authenticated;
insert into ami360.tatama_unidades_min(nombre, orden) select x, o from unnest(array['Tableta','Cápsula','Grajea','Sobre','Ampolla','Vial','ml','g','Jeringa','Unidad','Parche','Óvulo','Supositorio']) with ordinality t(x, o) on conflict do nothing;

create or replace function ami360.tatama_unidad_agregar(p_nombre text) returns text language plpgsql security definer set search_path = ami360, public as $f$
declare v text := trim(regexp_replace(coalesce(p_nombre,''), '\s+', ' ', 'g'));
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 if length(v) < 1 or length(v) > 30 then raise exception 'Escriba la unidad (1 a 30 letras)'; end if;
 if v !~ '^(ml|g|mg|mcg|l)$' then v := initcap(v); end if;
 insert into ami360.tatama_unidades_min(nombre, orden, creado_por) values (v, 200, ami360.tatama_yo()) on conflict do nothing;
 return v;
end $f$;

-- Contenido por presentación (und_min_caja) y unidad mínima de una línea en borrador
create or replace function ami360.tatama_linea_contenido(p_id bigint, p_contenido numeric, p_unidad text) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare c text;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 select tc.estado into c from ami360.tatama_compra_lineas l join ami360.tatama_compras tc on tc.id = l.compra_id where l.id = p_id;
 if c is null then raise exception 'Línea no encontrada'; end if;
 if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 if p_contenido is not null and p_contenido <= 0 then raise exception 'El contenido debe ser mayor que cero'; end if;
 update ami360.tatama_compra_lineas set und_min_caja = p_contenido, unidad_min = nullif(trim(p_unidad), '') where id = p_id;
end $f$;

create or replace function ami360.tatama_acta_json(p_id bigint) returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select jsonb_build_object('id', c.id, 'nro', c.nro, 'proveedor', c.proveedor, 'nit', c.nit, 'factura', c.factura, 'fecha', c.fecha, 'recibido_en', c.recibido_en, 'recibido_por', c.recibido_por,
  'reviso', c.reviso, 'observaciones', c.observaciones, 'regente_id', c.regente_id, 'regente_nombre', c.regente_nombre, 'firma_estado', c.firma_estado, 'firma_regente', c.firma_regente,
  'firmado_en', c.firmado_en, 'firma_obs', c.firma_obs, 'firma_cargo', c.firma_cargo,
  'lineas', (select coalesce(jsonb_agg(jsonb_build_object('n', l.n, 'descripcion', l.descripcion, 'codigo', l.codigo, 'cum', l.cum, 'invima', l.invima, 'laboratorio', l.laboratorio, 'lote', l.lote, 'vence', l.vence,
     'presentacion', l.presentacion, 'und_min_caja', l.und_min_caja, 'unidad_min', l.unidad_min, 'recibidas', l.recibidas, 'und_caja', l.und_caja, 'linea', l.linea, 'estado', l.estado, 'novedad', l.novedad, 'verificado', l.verificado) order by l.n, l.id), '[]') from ami360.tatama_compra_lineas l where l.compra_id = c.id))
 from ami360.tatama_compras c where c.id = p_id $f$;
revoke execute on function ami360.tatama_acta_json(bigint) from public, anon, authenticated;
revoke execute on function ami360.tatama_unidad_agregar(text), ami360.tatama_linea_contenido(bigint, numeric, text) from public, anon;
grant execute on function ami360.tatama_unidad_agregar(text), ami360.tatama_linea_contenido(bigint, numeric, text) to authenticated;
select 'ok v364 contenido';
