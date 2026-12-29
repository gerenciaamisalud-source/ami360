-- v371b · Panel: bodega 011 Dispensación, datos de la publicación propia de ML (precio aunque esté pausada, estado, comisión, envío y neto). Solo agrega.
alter table ami360.ml_ref add column if not exists propio_estado text, add column if not exists propio_sub text, add column if not exists comision numeric, add column if not exists envio numeric, add column if not exists cargo_fijo numeric, add column if not exists neto numeric, add column if not exists neto_estimado boolean, add column if not exists listing_type text;
create or replace function ami360.prod_precios_previos(p_codigo text) returns jsonb language sql stable security definer set search_path = ami360, public as $f$
 select coalesce(jsonb_agg(x order by x->>'bodega'), '[]') from (
  select distinct on (b) jsonb_build_object('bodega', b, 'p1', p1, 'p2', p2, 'p3', p3, 'fuente', fu, 'barras', ba, 'cum', cu, 'invima', inv, 'laboratorio', lab, 'nombre', nom) x from (
   select bodega b, p1, p2, p3, 'Propuesta guardada en la recepción' fu, null ba, null cu, null inv, null lab, null nom, 1 o from ami360.precio_base where codigo = p_codigo
   union all select bodega, p1, p2, p3, 'Respaldo del 23 dic 2026', barras, cum, invima, laboratorio, nombre, 2 from ami360.respaldo_farm_stock_20261223 where codigo = p_codigo and bodega in ('009','010','011') and coalesce(p1, 0) > 0
   union all select bodega, p1, p2, p3, 'Respaldo del 22 dic 2026', barras, cum, invima, laboratorio, nombre, 3 from ami360.respaldo_farm_stock_20261222 where codigo = p_codigo and bodega in ('009','010','011') and coalesce(p1, 0) > 0
   union all select trim(bodega::text), nullif(ami360.num_(precio),0), nullif(ami360.num_(precio1),0), nullif(ami360.num_(precio2),0), 'Última copia de Manager', nullif(trim(barras::text),''), nullif(trim(cum::text),''), nullif(trim(invima::text),''), null, trim(nombre::text), 4 from manager.producto where trim(codigo::text) = p_codigo and trim(bodega::text) in ('009','010','011') and coalesce(ami360.num_(precio), 0) > 0
  ) z order by b, o) y $f$;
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
  || jsonb_build_object('_margenes', (select jsonb_object_agg(canal, pct) from ami360.precios_margen_min));
end $f$;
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
  if s->>'bodega' not in ('009','010','011') then continue; end if;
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
select 'ok v371b';
