-- v373 · Recepción Tatamá: ficha regulatoria por línea (CUM, IUM, ATC, riesgo, vencimiento y estado del registro INVIMA). Solo agrega.
-- Si existe ami360.med_ficha(text) (listado oficial CUM INVIMA / SISPRO, la monta otro agente) se usa como fuente oficial.
alter table ami360.tatama_compra_lineas add column if not exists ium text, add column if not exists atc text, add column if not exists riesgo text,
 add column if not exists invima_vence date, add column if not exists invima_estado text, add column if not exists principio text, add column if not exists concentracion text,
 add column if not exists marca text, add column if not exists ficha_oficial jsonb default '{}'::jsonb;

create or replace function ami360.tatama_linea_ficha(p_id bigint, p jsonb) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare c text; k text;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 select tc.estado into c from ami360.tatama_compra_lineas l join ami360.tatama_compras tc on tc.id = l.compra_id where l.id = p_id;
 if c is null then raise exception 'Línea no encontrada'; end if;
 if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 for k in select jsonb_object_keys(p) loop
  if k not in ('cum','ium','atc','riesgo','invima_vence','invima_estado','principio','concentracion','marca','ficha_oficial') then raise exception 'Dato no válido: %', k; end if;
 end loop;
 update ami360.tatama_compra_lineas set
  cum = case when p ? 'cum' then nullif(upper(trim(p->>'cum')),'') else cum end,
  ium = case when p ? 'ium' then nullif(upper(trim(p->>'ium')),'') else ium end,
  atc = case when p ? 'atc' then nullif(upper(trim(p->>'atc')),'') else atc end,
  riesgo = case when p ? 'riesgo' then nullif(trim(p->>'riesgo'),'') else riesgo end,
  invima_vence = case when p ? 'invima_vence' then nullif(p->>'invima_vence','')::date else invima_vence end,
  invima_estado = case when p ? 'invima_estado' then nullif(trim(p->>'invima_estado'),'') else invima_estado end,
  principio = case when p ? 'principio' then nullif(upper(trim(p->>'principio')),'') else principio end,
  concentracion = case when p ? 'concentracion' then nullif(upper(trim(p->>'concentracion')),'') else concentracion end,
  marca = case when p ? 'marca' then nullif(upper(trim(p->>'marca')),'') else marca end,
  ficha_oficial = case when p ? 'ficha_oficial' then coalesce(ficha_oficial, '{}'::jsonb) || (p->'ficha_oficial') else ficha_oficial end
 where id = p_id;
end $f$;

-- Fichas oficiales de los productos de una compra (si la función med_ficha ya existe)
create or replace function ami360.tatama_fichas(p_compra bigint) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
declare r record; o jsonb := '{}'::jsonb; f jsonb;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 if to_regprocedure('ami360.med_ficha(text)') is null then return o; end if;
 for r in select distinct codigo from ami360.tatama_compra_lineas where compra_id = p_compra and codigo is not null loop
  begin execute 'select to_jsonb(ami360.med_ficha($1))' into f using r.codigo; exception when others then f := null; end;
  if f is not null then o := o || jsonb_build_object(r.codigo, f); end if;
 end loop;
 return o;
end $f$;

-- El acta (sin precios) con la ficha regulatoria
create or replace function ami360.tatama_acta_json(p_id bigint) returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select jsonb_build_object('id', c.id, 'nro', c.nro, 'proveedor', c.proveedor, 'nit', c.nit, 'factura', c.factura, 'fecha', c.fecha, 'recibido_en', c.recibido_en, 'recibido_por', c.recibido_por,
  'reviso', c.reviso, 'observaciones', c.observaciones, 'regente_id', c.regente_id, 'regente_nombre', c.regente_nombre, 'firma_estado', c.firma_estado, 'firma_regente', c.firma_regente,
  'firmado_en', c.firmado_en, 'firma_obs', c.firma_obs, 'firma_cargo', c.firma_cargo,
  'soportes', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'linea_id', s.linea_id, 'path', s.path, 'nombre', s.nombre, 'tipo', s.tipo) order by s.id), '[]') from ami360.tatama_soportes s where s.compra_id = c.id),
  'lineas', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'n', l.n, 'descripcion', l.descripcion, 'codigo', l.codigo, 'cum', l.cum, 'ium', l.ium, 'atc', l.atc, 'riesgo', l.riesgo,
     'invima', l.invima, 'invima_vence', l.invima_vence, 'invima_estado', l.invima_estado, 'principio', l.principio, 'concentracion', l.concentracion, 'marca', l.marca, 'laboratorio', l.laboratorio, 'lote', l.lote, 'vence', l.vence,
     'presentacion', l.presentacion, 'und_min_caja', l.und_min_caja, 'unidad_min', l.unidad_min, 'recibidas', l.recibidas, 'und_caja', l.und_caja, 'linea', l.linea, 'estado', l.estado, 'novedad', l.novedad, 'verificado', l.verificado) order by l.n, l.id), '[]') from ami360.tatama_compra_lineas l where l.compra_id = c.id))
 from ami360.tatama_compras c where c.id = p_id $f$;

revoke execute on function ami360.tatama_linea_ficha(bigint, jsonb), ami360.tatama_fichas(bigint) from public, anon;
grant execute on function ami360.tatama_linea_ficha(bigint, jsonb), ami360.tatama_fichas(bigint) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','Recepción Tatamá: cada línea lleva encabezado «principio + concentración · presentación · marca · laboratorio» y la ficha regulatoria: CUM, IUM («No registra» si no tiene), ATC, clasificación de riesgo (solo dispositivos; resto «No aplica»), registro INVIMA con su vencimiento y estado (rojo si vencido/cancelado, amarillo si vence en <90 días). Fuente oficial med_ficha (INVIMA/SISPRO) con ✔; si no, editable. También en el acta. ATC/CUM/IUM van en facturas de Tatamá institucional y Dispensación (lo hace el agente de facturación). 29-dic.');
select 'ok v373';
