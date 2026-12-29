-- v368b · Cola de canales externos con novedades y «Resuelto»; la existencia se encola al decir «Sí» (antes de confirmar). Solo gerencia.
alter table ami360.precios_cola add column if not exists resuelto boolean default false, add column if not exists resuelto_nota text, add column if not exists resuelto_por text, add column if not exists resuelto_en timestamptz;
drop trigger if exists tatama_t_online on ami360.tatama_compras;

create or replace function ami360.tatama_linea_online(p_id bigint, p_si boolean) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare l ami360.tatama_compra_lineas; c text; v_ml text; v_web text; v_yo text := ami360.tatama_yo();
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 select * into l from ami360.tatama_compra_lineas where id = p_id; if not found then raise exception 'Línea no encontrada'; end if;
 select estado into c from ami360.tatama_compras where id = l.compra_id; if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 update ami360.tatama_compra_lineas set subir_online = p_si where id = p_id;
 -- lo que estaba en cola de existencia para este producto en esta compra se cancela
 update ami360.precios_cola set estado = 'ERROR', resuelto = true, resuelto_nota = 'Cancelado: gerencia cambió la decisión', resuelto_por = v_yo, resuelto_en = now()
  where compra_id = l.compra_id and codigo = l.codigo and canal in ('ML_STOCK','PAGINA_STOCK') and estado <> 'APLICADO' and not resuelto;
 if p_si and l.codigo is not null then
  select m.id::text into v_ml from ami360.ml_productos m where m.sku = l.codigo order by (m.estado = 'active') desc, m.en desc nulls last limit 1;
  select w.id::text into v_web from ami360.web_productos w where w.sku = l.codigo order by w.en desc nulls last limit 1;
  insert into ami360.precios_cola(codigo, canal, ref, por, compra_id, estado, detalle) values
   (l.codigo, 'ML_STOCK', v_ml, v_yo, l.compra_id, case when v_ml is null then 'ERROR' else 'PENDIENTE' end, case when v_ml is null then 'No existe en Mercado Libre: hay que crear la publicación (necesita el OK de Edwin)' else 'Existencia desde Famisalud (010)' end),
   (l.codigo, 'PAGINA_STOCK', v_web, v_yo, l.compra_id, case when v_web is null then 'ERROR' else 'PENDIENTE' end, case when v_web is null then 'No existe en la página: hay que crear el producto' else 'Existencia desde Famisalud (010)' end);
 end if;
end $f$;

create or replace function ami360.precios_cola_resolver(p_id bigint, p_nota text) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if length(trim(coalesce(p_nota,''))) < 3 then raise exception 'Escriba qué se hizo'; end if;
 update ami360.precios_cola set resuelto = true, resuelto_nota = left(trim(p_nota), 500), resuelto_por = ami360.tatama_yo(), resuelto_en = now() where id = p_id and estado <> 'APLICADO';
 if not found then raise exception 'Esa novedad ya no está pendiente'; end if;
end $f$;

-- Candado del servidor: líneas con precios revisados y colas de la compra sin pendientes ni novedades sin resolver
create or replace function ami360.tatama_t_candado() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare n int; m int;
begin
 if new.estado = 'RECIBIDA' and old.estado = 'BORRADOR' then
  select count(*) into n from ami360.tatama_compra_lineas where compra_id = new.id and estado = 'ACEPTADO' and coalesce(recibidas, 0) > 0 and not coalesce(precios_ok, false);
  if n > 0 then raise exception 'Faltan % producto(s) con «💲 Precios revisados»', n; end if;
  select count(*) into m from ami360.precios_cola where compra_id = new.id and estado <> 'APLICADO' and not coalesce(resuelto, false);
  if m > 0 then raise exception 'Hay % cambio(s) de página o Mercado Libre subiendo o con novedad sin resolver', m; end if;
 end if;
 return new;
end $f$;

-- Guardar precio de página / ML sin publicación: queda como novedad (no error de pantalla)
create or replace function ami360.tatama_panel_guardar(p jsonb) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare v_cod text := p->>'codigo'; t jsonb; s jsonb; k text; n int := 0; v_l text; c jsonb; v_yo text := ami360.tatama_yo(); v_comp bigint := nullif(p->>'compra_id','')::bigint; a numeric; v numeric; f ami360.farm_stock; pend int := 0;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if coalesce(v_cod,'') = '' then raise exception 'Falta el producto'; end if;
 for v_l, t in select * from jsonb_each(coalesce(p->'tat', '{}'::jsonb)) loop
  if v_l not in ('INSTITUCIONAL','COMERCIAL') then continue; end if;
  if not exists (select 1 from ami360.tatama_precios where codigo = v_cod and linea = v_l) then
   insert into ami360.tatama_precios(codigo, linea, nombre, costo_caja, und_caja, estado, compra_id)
   values (v_cod, v_l, coalesce(p->>'nombre', v_cod), nullif(p->>'costo_caja','')::numeric, nullif(p->>'und_caja','')::numeric, 'SUGERIDO – POR APROBAR', v_comp);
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
  update ami360.tatama_precios set estado = 'APROBADO', aprobado_por = v_yo, aprobado_en = now(), actualizado = now() where codigo = v_cod and linea = v_l and estado is distinct from 'APROBADO';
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
 for k in select x from unnest(array['web','ml']) x loop
  if p ? k and nullif(p->>k,'') is not null then
   v := round((p->>k)::numeric); v_l := null; a := null;
   if k = 'web' then select w.precio, w.id::text into a, v_l from ami360.web_productos w where w.sku = v_cod order by w.en desc nulls last limit 1;
   else select m.id::text into v_l from ami360.ml_productos m where m.sku = v_cod order by (m.estado = 'active') desc, m.en desc nulls last limit 1; select propio into a from ami360.ml_ref where codigo = v_cod; end if;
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

-- La cola de la compra (para el resumen y el candado de la pantalla)
create or replace function ami360.tatama_cola_compra(p_compra bigint) returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select case when ami360.es_gerencia() then coalesce(jsonb_agg(to_jsonb(q) order by q.id desc), '[]') else '[]' end from ami360.precios_cola q where q.compra_id = p_compra and q.canal in ('PAGINA','ML','ML_STOCK','PAGINA_STOCK') $f$;

revoke execute on function ami360.precios_cola_resolver(bigint, text), ami360.tatama_cola_compra(bigint) from public, anon;
grant execute on function ami360.precios_cola_resolver(bigint, text), ami360.tatama_cola_compra(bigint) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','Recepción Tatamá (solo gerencia): cada envío a página/ML (precio o existencia) muestra ⏳ Subiendo / ✅ Subido / ⚠️ Novedad; las novedades (no existe, inactiva, error) se cierran escribiendo qué se hizo y «Resuelto». Si no existe en ML solo queda «crear publicación» pendiente: nunca publicar sin el OK de Edwin. Candado: no se confirma ni va a firma mientras haya líneas sin verificar, precios sin revisar o colas sin resolver. Danelly solo firma el acta técnica de la norma, sin precios ni canales. 29-dic.');
select 'ok v368b';
