-- v376 · Recepción Tatamá: autollenado de la ficha desde ami360.med_ficha (INVIMA/SISPRO) con respaldo en med_codigos y la copia de Manager,
-- y lista de chequeo «conforme» por defecto. Solo llena lo que está vacío; no cambia cantidades, lotes, verificación ni precios.
alter table ami360.tatama_compra_lineas add column if not exists ubicacion text, add column if not exists ium1 text, add column if not exists ium2 text, add column if not exists ium3 text;
create table if not exists ami360.bk_tatama_lineas_20261229d as select * from ami360.tatama_compra_lineas;
alter table ami360.bk_tatama_lineas_20261229d enable row level security;

create or replace function ami360.tatama_autollenar(p_compra bigint) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare l ami360.tatama_compra_lineas; fi jsonb; m record; ofi jsonb; v_ven date; v_ub text; v_alm text; v_ck jsonb; k text;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 if (select estado from ami360.tatama_compras where id = p_compra) <> 'BORRADOR' then return '[]'::jsonb; end if;
 for l in select * from ami360.tatama_compra_lineas where compra_id = p_compra order by n loop
  fi := null; m := null; ofi := coalesce(l.ficha_oficial, '{}'::jsonb);
  if l.codigo is not null and to_regprocedure('ami360.med_ficha(text)') is not null then
   begin execute 'select ami360.med_ficha($1)::jsonb' into fi using l.codigo; exception when others then fi := null; end;
  end if;
  select trim(pactivo::text) pactivo, trim(concentra::text) concentra, trim(ubica::text) ubica, trim(claseriesgo::text) clr, trim(almacenamiento::text) alm, trim(manipulacion::text) mani,
   nullif(trim(ium_nivel1::text),'') i1, nullif(trim(ium_nivel2::text),'') i2, nullif(trim(ium_nivel3::text),'') i3 into m
   from manager.producto where trim(codigo::text) = l.codigo order by (trim(bodega::text) = '009') desc limit 1;
  v_ven := case when nullif(fi->>'invima_vence','') is not null and (fi->>'invima_vence') ~ '^\d{4}-' and left(fi->>'invima_vence', 4)::int < 2900 then (fi->>'invima_vence')::date end;
  v_ub := coalesce((select nullif(trim(ubica),'') from ami360.farm_stock where codigo = l.codigo and bodega = '009' and nullif(trim(ubica),'') is not null limit 1), nullif(concat_ws(' · ', nullif(m.ubica,''), nullif(m.mani,'')), ''), 'Bodega 013 Tatamá');
  v_alm := coalesce(nullif(fi->>'almacenamiento',''), case when coalesce((fi->>'cadena_frio')::boolean, false) or coalesce(m.alm,'') ~* 'REFRIG|2 ?- ?8|NEVERA' then 'Refrigerado (2-8 °C)' when coalesce(m.alm,'') ~* 'CONGEL' then 'Congelado' else 'Ambiente (15-30 °C)' end);
  v_ck := case when coalesce(l.checklist, '{}'::jsonb) = '{}'::jsonb then jsonb_build_object('emp_primario','C','emp_secundario','C','rotulado','C','coincide_factura','C','vida_util','C','invima_vigente','C','aspecto','C',
     'certificado', case when exists (select 1 from ami360.tatama_soportes s where s.linea_id = l.id) then 'C' else 'NA' end) else l.checklist end;
  if fi is not null then
   foreach k in array array['principio','concentracion','marca','atc','cum','invima','invima_estado','riesgo'] loop if nullif(fi->>k,'') is not null then ofi := ofi || jsonb_build_object(k, true); end if; end loop;
   if nullif(fi->>'ium','') is not null and fi->>'ium' <> 'No registra' then ofi := ofi || '{"ium":true}'::jsonb; end if;
   if v_ven is not null then ofi := ofi || '{"invima_vence":true}'::jsonb; end if;
  end if;
  if nullif(fi->>'almacenamiento','') is null and l.almacenamiento is null then ofi := ofi || '{"alm_verificar":true}'::jsonb; end if;
  update ami360.tatama_compra_lineas set
   principio = coalesce(principio, nullif(upper(fi->>'principio'),''), nullif(upper(m.pactivo),'')),
   concentracion = coalesce(concentracion, nullif(upper(fi->>'concentracion'),''), nullif(upper(m.concentra),'')),
   marca = coalesce(marca, nullif(upper(fi->>'marca'),'')),
   atc = coalesce(atc, nullif(upper(fi->>'atc'),''), case when m.clr ~ '^[A-Z]\d{2}[A-Z]{2}\d{2}$' then m.clr end),
   cum = coalesce(cum, nullif(fi->>'cum','')),
   ium1 = coalesce(ium1, nullif(fi->>'ium_n1',''), m.i1), ium2 = coalesce(ium2, nullif(fi->>'ium_n2',''), m.i2), ium3 = coalesce(ium3, nullif(fi->>'ium_n3',''), m.i3),
   ium = coalesce(ium, case when nullif(fi->>'ium','') is not null and fi->>'ium' <> 'No registra' then fi->>'ium' end, nullif(concat_ws(' · ', m.i1, m.i2, m.i3),'')),
   invima_vence = coalesce(invima_vence, v_ven),
   invima_estado = coalesce(invima_estado, nullif(fi->>'invima_estado','')),
   invima = coalesce(nullif(invima,''), nullif(replace(fi->>'invima','INVIMA ',''),'')),
   riesgo = coalesce(riesgo, nullif(fi->>'riesgo',''), case when fi is not null then 'No aplica' end),
   almacenamiento = coalesce(almacenamiento, v_alm),
   ubicacion = coalesce(ubicacion, v_ub),
   control_especial = coalesce(control_especial, false) or coalesce((fi->>'control_especial')::boolean, false),
   checklist = v_ck,
   ficha_oficial = ofi
  where id = l.id;
 end loop;
 return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'principio', principio, 'concentracion', concentracion, 'marca', marca, 'atc', atc, 'cum', cum, 'ium', ium, 'ium1', ium1, 'ium2', ium2, 'ium3', ium3,
   'invima', invima, 'invima_vence', invima_vence, 'invima_estado', invima_estado, 'riesgo', riesgo, 'almacenamiento', almacenamiento, 'ubicacion', ubicacion, 'checklist', checklist, 'control_especial', control_especial, 'ficha_oficial', ficha_oficial)), '[]')
  from ami360.tatama_compra_lineas where compra_id = p_compra);
end $f$;

create or replace function ami360.tatama_linea_ubicacion(p_id bigint, p_ub text) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 update ami360.tatama_compra_lineas l set ubicacion = nullif(trim(p_ub), '') where l.id = p_id and (select estado from ami360.tatama_compras c where c.id = l.compra_id) = 'BORRADOR';
 if not found then raise exception 'Esa compra ya se cerró'; end if;
end $f$;
revoke execute on function ami360.tatama_autollenar(bigint), ami360.tatama_linea_ubicacion(bigint, text) from public, anon;
grant execute on function ami360.tatama_autollenar(bigint), ami360.tatama_linea_ubicacion(bigint, text) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','Recepción Tatamá: todo viene prellenado. Lista de chequeo de la norma «conforme» por defecto (certificado N/A si no vino); solo se cambia si algo llegó mal y se escribe la novedad. Ficha (principio, concentración, marca, ATC, CUM, IUM con niveles, registro INVIMA, vencimiento y estado, riesgo, almacenamiento, ubicación) se llena sola desde med_ficha (INVIMA/SISPRO), med_codigos y la copia de Manager; lo que falte sale en amarillo «por completar/verificar» sin bloquear; vencimiento 31/12/3000 = «sin dato». Edwin solo revisa precios y decide si publica. 29-dic.');
select 'ok v376';
