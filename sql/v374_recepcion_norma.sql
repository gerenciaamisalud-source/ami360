-- v374 · RECEPCIÓN TÉCNICA SEGÚN LA NORMA (Res. 1403/2007, Dec. 2200/2005 compilado en Dec. 780/2016, Res. 3100/2019, Dec. 4725/2005 DM, Res. 1478/2006 control especial). Solo agrega.
alter table ami360.tatama_compra_lineas add column if not exists almacenamiento text, add column if not exists temp_llegada numeric, add column if not exists cadena_frio_ok boolean,
 add column if not exists checklist jsonb default '{}'::jsonb, add column if not exists control_especial boolean default false, add column if not exists ce_datos jsonb default '{}'::jsonb,
 add column if not exists dm_esteril text, add column if not exists dm_fecha_ester date;
alter table ami360.tatama_compras add column if not exists llegada_en timestamptz, add column if not exists transportador text, add column if not exists temp_vehiculo numeric, add column if not exists recibio text;

create table if not exists ami360.tatama_config(clave text primary key, valor text, nota text);
alter table ami360.tatama_config enable row level security;
do $$ begin if not exists (select 1 from pg_policies where tablename='tatama_config' and policyname='tatama_config_ver') then
 create policy tatama_config_ver on ami360.tatama_config for select to authenticated using (ami360.farm_puede_ver()); end if; end $$;
grant select on ami360.tatama_config to authenticated;
insert into ami360.tatama_config(clave, valor, nota) values ('vida_util_min_meses', '6', 'Alerta si el producto vence en menos de estos meses al recibirlo') on conflict do nothing;

create or replace function ami360.tatama_linea_rt(p_id bigint, p jsonb) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare c text; k text;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 select tc.estado into c from ami360.tatama_compra_lineas l join ami360.tatama_compras tc on tc.id = l.compra_id where l.id = p_id;
 if c is null then raise exception 'Línea no encontrada'; end if;
 if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 for k in select jsonb_object_keys(p) loop
  if k not in ('almacenamiento','temp_llegada','cadena_frio_ok','checklist','control_especial','ce_datos','dm_esteril','dm_fecha_ester') then raise exception 'Dato no válido: %', k; end if;
 end loop;
 update ami360.tatama_compra_lineas set
  almacenamiento = case when p ? 'almacenamiento' then nullif(p->>'almacenamiento','') else almacenamiento end,
  temp_llegada = case when p ? 'temp_llegada' then nullif(replace(p->>'temp_llegada', ',', '.'),'')::numeric else temp_llegada end,
  cadena_frio_ok = case when p ? 'cadena_frio_ok' then (p->>'cadena_frio_ok')::boolean else cadena_frio_ok end,
  checklist = case when p ? 'checklist' then coalesce(checklist, '{}'::jsonb) || (p->'checklist') else checklist end,
  control_especial = case when p ? 'control_especial' then coalesce((p->>'control_especial')::boolean, false) else control_especial end,
  ce_datos = case when p ? 'ce_datos' then coalesce(ce_datos, '{}'::jsonb) || (p->'ce_datos') else ce_datos end,
  dm_esteril = case when p ? 'dm_esteril' then nullif(p->>'dm_esteril','') else dm_esteril end,
  dm_fecha_ester = case when p ? 'dm_fecha_ester' then nullif(p->>'dm_fecha_ester','')::date else dm_fecha_ester end
 where id = p_id;
end $f$;

create or replace function ami360.tatama_compra_rt(p_id bigint, p jsonb) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 update ami360.tatama_compras set
  llegada_en = case when p ? 'llegada_en' then nullif(p->>'llegada_en','')::timestamptz else llegada_en end,
  transportador = case when p ? 'transportador' then nullif(trim(p->>'transportador'),'') else transportador end,
  temp_vehiculo = case when p ? 'temp_vehiculo' then nullif(replace(p->>'temp_vehiculo', ',', '.'),'')::numeric else temp_vehiculo end,
  recibio = case when p ? 'recibio' then nullif(trim(p->>'recibio'),'') else recibio end
 where id = p_id and estado = 'BORRADOR';
 if not found then raise exception 'Esa compra ya se cerró'; end if;
end $f$;

-- Candado completo: precios procesados, colas resueltas, lista de chequeo completa y temperatura de llegada en refrigerados
create or replace function ami360.tatama_t_candado() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare n int; m int; k int; t int;
begin
 if new.estado = 'RECIBIDA' and old.estado = 'BORRADOR' then
  select count(*) into n from ami360.tatama_compra_lineas where compra_id = new.id and estado = 'ACEPTADO' and coalesce(recibidas, 0) > 0 and not coalesce(precios_ok, false);
  if n > 0 then raise exception 'Faltan % producto(s) por procesar en «💲 Precios»', n; end if;
  select count(*) into m from ami360.precios_cola where compra_id = new.id and estado <> 'APLICADO' and not coalesce(resuelto, false);
  if m > 0 then raise exception 'Hay % cambio(s) de página o Mercado Libre subiendo o con novedad sin resolver', m; end if;
  select count(*) into k from ami360.tatama_compra_lineas where compra_id = new.id and estado = 'ACEPTADO' and coalesce(recibidas, 0) > 0
   and (select count(*) from jsonb_each_text(coalesce(checklist, '{}'::jsonb)) x where x.key in ('emp_primario','emp_secundario','rotulado','coincide_factura','vida_util','invima_vigente','aspecto','certificado') and x.value in ('C','NC','NA')) < 8;
  if k > 0 then raise exception 'Falta la lista de chequeo de la norma en % producto(s)', k; end if;
  select count(*) into t from ami360.tatama_compra_lineas where compra_id = new.id and estado = 'ACEPTADO' and coalesce(recibidas, 0) > 0 and almacenamiento = 'Refrigerado (2-8 °C)' and temp_llegada is null;
  if t > 0 then raise exception 'Falta la temperatura de llegada en % producto(s) refrigerado(s)', t; end if;
 end if;
 return new;
end $f$;

-- Acta (sin precios) con los datos de la norma
create or replace function ami360.tatama_acta_json(p_id bigint) returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select jsonb_build_object('id', c.id, 'nro', c.nro, 'proveedor', c.proveedor, 'nit', c.nit, 'factura', c.factura, 'fecha', c.fecha, 'recibido_en', c.recibido_en, 'recibido_por', c.recibido_por,
  'reviso', c.reviso, 'observaciones', c.observaciones, 'regente_id', c.regente_id, 'regente_nombre', c.regente_nombre, 'firma_estado', c.firma_estado, 'firma_regente', c.firma_regente,
  'firmado_en', c.firmado_en, 'firma_obs', c.firma_obs, 'firma_cargo', c.firma_cargo, 'llegada_en', c.llegada_en, 'transportador', c.transportador, 'temp_vehiculo', c.temp_vehiculo, 'recibio', c.recibio,
  'soportes', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'linea_id', s.linea_id, 'path', s.path, 'nombre', s.nombre, 'tipo', s.tipo) order by s.id), '[]') from ami360.tatama_soportes s where s.compra_id = c.id),
  'lineas', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'descripcion', l.descripcion, 'codigo', l.codigo, 'cum', l.cum, 'ium', l.ium, 'atc', l.atc, 'riesgo', l.riesgo,
     'invima', l.invima, 'invima_vence', l.invima_vence, 'invima_estado', l.invima_estado, 'principio', l.principio, 'concentracion', l.concentracion, 'marca', l.marca, 'laboratorio', l.laboratorio, 'lote', l.lote, 'vence', l.vence,
     'presentacion', l.presentacion, 'und_min_caja', l.und_min_caja, 'unidad_min', l.unidad_min, 'recibidas', l.recibidas, 'und_caja', l.und_caja, 'linea', l.linea, 'estado', l.estado, 'novedad', l.novedad, 'verificado', l.verificado,
     'almacenamiento', l.almacenamiento, 'temp_llegada', l.temp_llegada, 'cadena_frio_ok', l.cadena_frio_ok, 'checklist', l.checklist, 'control_especial', l.control_especial, 'ce_datos', l.ce_datos, 'dm_esteril', l.dm_esteril, 'dm_fecha_ester', l.dm_fecha_ester) order by l.n, l.id), '[]') from ami360.tatama_compra_lineas l where l.compra_id = c.id))
 from ami360.tatama_compras c where c.id = p_id $f$;

revoke execute on function ami360.tatama_linea_rt(bigint, jsonb), ami360.tatama_compra_rt(bigint, jsonb) from public, anon;
grant execute on function ami360.tatama_linea_rt(bigint, jsonb), ami360.tatama_compra_rt(bigint, jsonb) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','Recepción técnica completa según norma (Res. 1403/2007; Dec. 2200/2005 compilado en Dec. 780/2016; Res. 3100/2019; Dec. 4725/2005 DM; Res. 1478/2006 control especial): por línea condición de almacenamiento (ambiente/refrigerado/congelado/proteger de luz-humedad), temperatura de llegada y cadena de frío en refrigerados (alerta fuera de 2-8 °C), lista de chequeo de 8 puntos (C/NC/NA: empaque primario, secundario, rotulado, coincide con factura, vida útil ≥6 meses configurable, INVIMA vigente, aspecto, certificado de análisis), datos de dispositivo médico y de control especial; por compra fecha/hora de llegada, transportador, temperatura del vehículo, quién recibió y regente. Candado exige la lista completa y la temperatura en refrigerados. Acta en formato de recepción técnica sin precios. 29-dic.');
select 'ok v374';
