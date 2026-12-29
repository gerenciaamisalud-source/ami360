-- v356b · Portal Tatamá enganchado al módulo Compras y bodega Tatamá (v357, 29-dic-2026)
-- En v357 Tatamá es el inventario maestro (tatama_stock por ubicación); la remisión 013 → 010 es cambio de ubicación y
-- toda SALIDA del kardex de 010 de un lote Tatamá baja también Tatamá (trigger tatama_k_salida), y si se revierte se repone.
-- Por eso:
--  · El portal solo ofrece unidades que son de Tatamá (línea COMERCIAL) y están físicamente en Famisalud (010): mínimo entre
--    la existencia vendible de farm_stock 010 y tatama_stock ubic 010.
--  · El apartado del pedido (SALIDA 010 origen TAT) ya baja las dos existencias. Al facturar, esa salida queda como la venta
--    de Tatamá (no se suelta ni se vuelve a sacar). Cancelar la revierte y Tatamá se repone solo.
create or replace function ami360.tat_lotes_(p_cod text) returns table(lote text, vence date, hay numeric) language sql stable security definer set search_path = ami360 as $f$
  select l.lote, l.vence, least(floor(l.hay), floor(coalesce(t.cant, 0)))
  from ami360.inv_lotes_(p_cod) l
  left join lateral (select sum(s.cant) cant from ami360.tatama_stock s where s.codigo = p_cod and s.ubic = '010' and s.lote = upper(coalesce(l.lote,'')) and coalesce(s.linea,'COMERCIAL') = 'COMERCIAL') t on true
  where l.bodega = '010' and (l.vence is null or l.vence > current_date) and least(floor(l.hay), floor(coalesce(t.cant, 0))) > 0
  order by l.vence nulls last $f$;
revoke all on function ami360.tat_lotes_(text) from public, anon, authenticated;

create or replace function ami360.tat_pedido_facturar(p_id bigint, p_factura text default null)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare pd ami360.tat_pedidos; n numeric;
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  select * into pd from ami360.tat_pedidos where id = p_id for update;
  if pd.estado <> 'APARTADO' then raise exception 'El pedido ya está %', pd.estado; end if;
  select coalesce(sum(cantidad),0) into n from ami360.farm_kardex where origen = 'TAT' and ref = pd.codigo and tipo = 'SALIDA' and not revertido;
  if n <= 0 then raise exception 'El pedido no tiene apartado en el kardex'; end if;
  update ami360.tat_pedidos set estado = 'FACTURADO', factura_electronica = nullif(trim(coalesce(p_factura,'')),''),
    notas = concat_ws(' · ', notas, 'Venta Tatamá: sale de Famisalud (010) y de los libros de Tatamá con el apartado ' || pd.codigo),
    actualizado = now(), actualizado_por = ami360.tat_quien_() where id = p_id;
  return jsonb_build_object('ok', true, 'unidades', n);
end $f$;
revoke all on function ami360.tat_pedido_facturar(bigint, text) from public, anon;
grant execute on function ami360.tat_pedido_facturar(bigint, text) to authenticated;

create or replace function ami360.tat_portafolio_lista()
returns jsonb language plpgsql stable security definer set search_path = ami360 as $f$
begin
  if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'codigo', t.codigo, 'costo', t.costo, 'precio_contado', t.precio_contado, 'precio_30', t.precio_30, 'precio_60', t.precio_60, 'precio_90', t.precio_90, 'precio_120', t.precio_120,
    'activo', t.activo, 'minimo', t.minimo, 'foto_url', t.foto_url, 'descripcion', t.descripcion,
    'min_contado', ami360.tat_minimo_(t.costo, 0), 'min_30', ami360.tat_minimo_(t.costo, 30), 'min_60', ami360.tat_minimo_(t.costo, 60), 'min_90', ami360.tat_minimo_(t.costo, 90), 'min_120', ami360.tat_minimo_(t.costo, 120),
    'nombre', f.nombre, 'cum', f.cum, 'invima', f.invima, 'laboratorio', f.laboratorio, 'pres', (select pres from ami360.med_ficha where codigo = t.codigo limit 1),
    'canal', 'Tatamá comercial', 'ubicacion', 'Famisalud · bodega 010 (Anserma)',
    'lotes_010', (select coalesce(jsonb_agg(jsonb_build_object('lote', l.lote, 'vence', l.vence, 'hay', l.hay)), '[]') from ami360.tat_lotes_(t.codigo) l),
    'hay_portal', (select coalesce(sum(l.hay),0) from ami360.tat_lotes_(t.codigo) l),
    'hay_010_fisico', (select coalesce(sum(existen),0) from ami360.farm_stock s where s.codigo = t.codigo and s.bodega = '010'),
    'tatama_013', (select coalesce(sum(cant),0) from ami360.tatama_stock s where s.codigo = t.codigo and s.ubic = '013'),
    'tatama_010', (select coalesce(sum(cant),0) from ami360.tatama_stock s where s.codigo = t.codigo and s.ubic = '010'),
    'tatama_total', (select coalesce(sum(cant),0) from ami360.tatama_stock s where s.codigo = t.codigo),
    'apartado', (select coalesce(sum(k.cantidad),0) from ami360.farm_kardex k join ami360.tat_pedidos p on p.codigo = k.ref and p.estado = 'APARTADO' where k.origen = 'TAT' and k.codigo = t.codigo and k.tipo = 'SALIDA' and not k.revertido),
    'sugerido', (select jsonb_build_object('costo_caja', pr.costo_caja, 'contado', pr.contado, 'd30', pr.d30, 'd60', pr.d60, 'd90', pr.d90, 'd120', pr.d120, 'estado', pr.estado) from ami360.tatama_precios pr where pr.codigo = t.codigo and pr.linea = 'COMERCIAL'),
    'movimientos', (select coalesce(jsonb_agg(jsonb_build_object('fecha', x.en, 'tipo', x.tipo, 'ubic', x.ubic, 'a', x.ubic_a, 'cant', x.cantidad, 'lote', x.lote, 'origen', x.origen, 'ref', x.ref, 'detalle', x.detalle) order by x.id desc), '[]')
                  from (select * from ami360.tatama_kardex k where k.codigo = t.codigo order by id desc limit 30) x)
  ) order by f.nombre), '[]') from ami360.tat_portafolio t
    left join lateral (select nombre, cum, invima, laboratorio from ami360.farm_stock s where s.codigo = t.codigo order by (bodega = '010') desc, id desc limit 1) f on true);
end $f$;
revoke all on function ami360.tat_portafolio_lista() from public, anon;
grant execute on function ami360.tat_portafolio_lista() to authenticated;

-- Vigilante: además revisa el cuadre de Tatamá (lo ubicado en 010 nunca por encima de lo físico) para los productos del portafolio
create or replace function ami360.tat_vigilante(p_avisar boolean default false)
returns jsonb language plpgsql security definer set search_path = ami360 as $f$
declare h jsonb := '[]'; r record; v_txt text;
begin
  if auth.uid() is not null and not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia'; end if;
  for r in select s.codigo, s.nombre, s.bodega, s.lote, s.fvence, s.existen from ami360.farm_stock s join ami360.tat_portafolio t on t.codigo = s.codigo
           where s.bodega = '010' and (s.existen < 0 or (s.existen > 0 and s.fvence is not null and s.fvence <= current_date)) loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', case when r.existen < 0 then 'NEGATIVO' else 'VENCIDO_CON_UNIDADES' end, 'codigo', r.codigo, 'nombre', r.nombre, 'bodega', r.bodega, 'lote', r.lote, 'vence', r.fvence, 'cant', r.existen));
  end loop;
  for r in select t.codigo, l.lote, l.hay, (select coalesce(sum(existen),0) from ami360.farm_stock s where s.codigo = t.codigo and s.bodega = '010' and upper(coalesce(s.lote,'')) = upper(coalesce(l.lote,''))) fis
           from ami360.tat_portafolio t, ami360.tat_lotes_(t.codigo) l where t.activo loop
    if r.hay > r.fis then h := h || jsonb_build_array(jsonb_build_object('tipo', 'PORTAL_MAYOR_QUE_FISICO', 'codigo', r.codigo, 'lote', r.lote, 'portal', r.hay, 'fisico', r.fis)); end if;
  end loop;
  for r in select c.codigo, c.nombre, c.lote, c.en_010 from ami360.tatama_cuadre c join ami360.tat_portafolio t on t.codigo = c.codigo where c.descuadre loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'TATAMA_UBICADO_MAYOR_QUE_FISICO', 'codigo', r.codigo, 'nombre', r.nombre, 'lote', r.lote, 'tatama_010', r.en_010));
  end loop;
  for r in select p.codigo, (select coalesce(sum((i->>'cant')::numeric),0) from jsonb_array_elements(p.items) i) pedido,
                  (select coalesce(sum(k.cantidad),0) from ami360.farm_kardex k where k.origen = 'TAT' and k.ref = p.codigo and k.tipo = 'SALIDA' and not k.revertido) apartado
           from ami360.tat_pedidos p where p.estado in ('APARTADO','FACTURADO','DESPACHADO') loop
    if r.pedido <> r.apartado then h := h || jsonb_build_array(jsonb_build_object('tipo', 'PEDIDO_DESCUADRADO', 'pedido', r.codigo, 'pedido_cant', r.pedido, 'kardex', r.apartado)); end if;
  end loop;
  for r in select k.codigo, k.nombre, k.cantidad, k.origen, k.ref, k.en from ami360.farm_kardex k join ami360.tat_portafolio t on t.codigo = k.codigo
           where k.bodega = 'SIN' and not k.revertido and k.en > now() - interval '24 hours' loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'VENDIDO_SIN_EXISTENCIA', 'codigo', r.codigo, 'nombre', r.nombre, 'cant', r.cantidad, 'origen', r.origen, 'ref', r.ref, 'en', r.en));
  end loop;
  for r in select codigo, costo, precio_contado from ami360.tat_portafolio where activo and precio_contado < ami360.tat_minimo_(costo, 0) loop
    h := h || jsonb_build_array(jsonb_build_object('tipo', 'PRECIO_BAJO_MINIMO', 'codigo', r.codigo, 'costo', r.costo, 'precio', r.precio_contado));
  end loop;
  if p_avisar and jsonb_array_length(h) > 0 then
    select string_agg((x->>'tipo') || ' ' || coalesce(x->>'nombre', x->>'codigo', x->>'pedido', ''), ' · ') into v_txt from jsonb_array_elements(h) x;
    perform ami360.tat_aviso_('👀 Vigilante Tatamá: ' || jsonb_array_length(h) || ' cosa(s) por revisar: ' || left(v_txt, 800));
  end if;
  return jsonb_build_object('ok', jsonb_array_length(h) = 0, 'revisado', now(), 'hallazgos', h);
end $f$;
revoke all on function ami360.tat_vigilante(boolean) from public, anon;
grant execute on function ami360.tat_vigilante(boolean) to authenticated, service_role;
select 'ok v356b';
