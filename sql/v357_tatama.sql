-- v357 · COMPRAS Y BODEGA TATAMÁ (29 dic 2026)
-- Tatamá (013) = inventario maestro de la empresa por producto y lote (tablas propias tatama_*, NO en farm_stock para no contar doble).
-- Remisión = cambio de ubicación: la existencia física pasa a 009/010 (farm_stock) y Tatamá NO baja.
-- Tatamá baja cuando se vende o dispensa en 009/010/011 (trigger sobre farm_kardex) y se repone si la venta se anula.
create table if not exists ami360.tatama_compras(
 id bigserial primary key, nro text unique, creado timestamptz default now(), creado_por text,
 proveedor text not null, nit text, factura text not null, fecha date, vence date, condicion text,
 subtotal numeric default 0, iva numeric default 0, retefuente numeric default 0, total numeric default 0,
 pagada boolean default false, pago_nota text, oc_id bigint, estado text not null default 'BORRADOR' check (estado in ('BORRADOR','RECIBIDA','ANULADA')),
 observaciones text, condiciones jsonb default '{}'::jsonb, reviso text, recibido_en timestamptz, recibido_por text, anulada_motivo text);
create unique index if not exists tatama_compras_fac on ami360.tatama_compras(coalesce(nit,''), factura) where estado <> 'ANULADA';
alter table ami360.tatama_compras enable row level security;

create table if not exists ami360.tatama_compra_lineas(
 id bigserial primary key, compra_id bigint not null references ami360.tatama_compras(id) on delete cascade, n int,
 cod_prov text, descripcion text, codigo text, cum text, invima text, laboratorio text, lote text, vence date,
 cajas numeric not null default 0, und_caja numeric not null default 1, und_min_caja numeric,
 costo_caja numeric not null default 0, iva_pct numeric not null default 0,
 linea text not null default 'INSTITUCIONAL' check (linea in ('INSTITUCIONAL','COMERCIAL')), dudosa boolean default false, duda text,
 recibidas numeric, verificado boolean default false, estado text not null default 'ACEPTADO' check (estado in ('ACEPTADO','CUARENTENA','RECHAZADO')), novedad text);
alter table ami360.tatama_compra_lineas enable row level security;

create table if not exists ami360.tatama_stock(
 id bigserial primary key, codigo text not null, nombre text, lote text not null, fvence date, ubic text not null default '013',
 cant numeric not null default 0 check (cant >= 0), linea text, und_caja numeric default 1, costo_und numeric,
 cum text, invima text, laboratorio text, compra_id bigint, unique(codigo, lote, ubic));
alter table ami360.tatama_stock enable row level security;

create table if not exists ami360.tatama_kardex(
 id bigserial primary key, en timestamptz default now(), codigo text, nombre text, lote text, ubic text, ubic_a text, tipo text,
 cantidad numeric, total_antes numeric, total_despues numeric, origen text, ref text, detalle text, por text, fk_id bigint, repuesto boolean default false);
alter table ami360.tatama_kardex enable row level security;

create table if not exists ami360.tatama_remisiones(
 id bigserial primary key, nro text unique, en timestamptz default now(), de text, a text, por text, nota text, items jsonb, estado text default 'HECHA');
alter table ami360.tatama_remisiones enable row level security;

create table if not exists ami360.tatama_precios(
 codigo text not null, linea text not null, nombre text, costo_caja numeric, und_caja numeric, contado numeric, d30 numeric, d60 numeric, d90 numeric, d120 numeric,
 precio_edwin numeric, regulado numeric, estado text default 'SUGERIDO – POR APROBAR', nota text, compra_id bigint,
 actualizado timestamptz default now(), aprobado_por text, aprobado_en timestamptz, primary key(codigo, linea));
alter table ami360.tatama_precios enable row level security;

do $$ begin
 if not exists (select 1 from pg_policies where tablename='tatama_compras' and policyname='tatama_compras_ver') then
  create policy tatama_compras_ver on ami360.tatama_compras for select to authenticated using (ami360.farm_puede_ver());
  create policy tatama_lineas_ver on ami360.tatama_compra_lineas for select to authenticated using (ami360.farm_puede_ver());
  create policy tatama_stock_ver on ami360.tatama_stock for select to authenticated using (ami360.farm_puede_ver());
  create policy tatama_kardex_ver on ami360.tatama_kardex for select to authenticated using (ami360.farm_puede_ver());
  create policy tatama_rem_ver on ami360.tatama_remisiones for select to authenticated using (ami360.farm_puede_ver());
  create policy tatama_precios_ver on ami360.tatama_precios for select to authenticated using (ami360.es_rol('GERENCIA'));
 end if; end $$;
grant select on ami360.tatama_compras, ami360.tatama_compra_lineas, ami360.tatama_stock, ami360.tatama_kardex, ami360.tatama_remisiones, ami360.tatama_precios to authenticated;

create or replace function ami360.tatama_yo() returns text language sql stable security definer set search_path = ami360, public as
$f$ select coalesce((select nombre from ami360.personal where auth_id = auth.uid() limit 1), 'SISTEMA') $f$;

-- Todo lo de Tatamá en un solo paquete
create or replace function ami360.tatama_datos() returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
declare g boolean := ami360.es_rol('GERENCIA');
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso para Tatamá'; end if;
 return jsonb_build_object(
  'gerencia', g,
  'compras', coalesce((select jsonb_agg(to_jsonb(c) - case when g then '{}'::text[] else array['subtotal','iva','retefuente','total','pago_nota'] end
     || jsonb_build_object('lineas', (select coalesce(jsonb_agg(to_jsonb(l) - case when g then '{}'::text[] else array['costo_caja'] end order by l.n, l.id), '[]') from ami360.tatama_compra_lineas l where l.compra_id = c.id)) order by c.id desc) from ami360.tatama_compras c where c.estado <> 'ANULADA'), '[]'),
  'stock', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'codigo', s.codigo, 'nombre', s.nombre, 'lote', s.lote, 'fvence', s.fvence, 'ubic', s.ubic, 'cant', s.cant, 'linea', s.linea, 'und_caja', s.und_caja, 'cum', s.cum, 'invima', s.invima, 'laboratorio', s.laboratorio) order by s.nombre, s.lote, s.ubic) from ami360.tatama_stock s where s.cant > 0), '[]'),
  'remisiones', coalesce((select jsonb_agg(to_jsonb(r) order by r.id desc) from ami360.tatama_remisiones r), '[]'),
  'precios', case when g then coalesce((select jsonb_agg(to_jsonb(p) order by p.linea, p.nombre) from ami360.tatama_precios p), '[]') else '[]'::jsonb end,
  'actuales', case when g then coalesce((select jsonb_object_agg(codigo, jsonb_build_object('p1', p1, 'p2', p2, 'p3', p3, 'costo', costo)) from (select distinct on (codigo) codigo, p1, p2, p3, costo from ami360.farm_stock where codigo in (select codigo from ami360.tatama_compra_lineas) order by codigo, (bodega = '009') desc, existen desc) z), '{}') else '{}'::jsonb end);
end $f$;

-- Guardar encabezado y líneas de una compra en BORRADOR (gerencia)
create or replace function ami360.tatama_compra_guardar(p jsonb) returns bigint language plpgsql security definer set search_path = ami360, public as $f$
declare v_id bigint := nullif(p->>'id','')::bigint; v_est text; l jsonb; k int := 0;
begin
 if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia registra compras'; end if;
 if coalesce(trim(p->>'factura'),'') = '' or coalesce(trim(p->>'proveedor'),'') = '' then raise exception 'Escriba proveedor y número de factura'; end if;
 if v_id is null then select id into v_id from ami360.tatama_compras where coalesce(nit,'') = coalesce(p->>'nit','') and factura = p->>'factura' and estado <> 'ANULADA'; end if;
 if v_id is not null then select estado into v_est from ami360.tatama_compras where id = v_id; if v_est <> 'BORRADOR' then raise exception 'Esa factura ya fue ingresada a Tatamá'; end if; end if;
 if v_id is null then
  insert into ami360.tatama_compras(nro, creado_por, proveedor, nit, factura) values ('TC-' || lpad((coalesce((select count(*) from ami360.tatama_compras), 0) + 1)::text, 4, '0'), ami360.tatama_yo(), p->>'proveedor', p->>'nit', p->>'factura') returning id into v_id;
 end if;
 update ami360.tatama_compras set proveedor = p->>'proveedor', nit = p->>'nit', factura = p->>'factura', fecha = nullif(p->>'fecha','')::date, vence = nullif(p->>'vence','')::date,
  condicion = p->>'condicion', subtotal = coalesce((p->>'subtotal')::numeric, 0), iva = coalesce((p->>'iva')::numeric, 0), retefuente = coalesce((p->>'retefuente')::numeric, 0), total = coalesce((p->>'total')::numeric, 0),
  pagada = coalesce((p->>'pagada')::boolean, false), pago_nota = p->>'pago_nota', oc_id = nullif(p->>'oc_id','')::bigint, observaciones = p->>'observaciones' where id = v_id;
 if p ? 'lineas' then
  delete from ami360.tatama_compra_lineas where compra_id = v_id;
  for l in select * from jsonb_array_elements(p->'lineas') loop k := k + 1;
   insert into ami360.tatama_compra_lineas(compra_id, n, cod_prov, descripcion, codigo, cum, invima, laboratorio, lote, vence, cajas, und_caja, und_min_caja, costo_caja, iva_pct, linea, dudosa, duda, recibidas, verificado, estado, novedad)
   values (v_id, k, l->>'cod_prov', l->>'descripcion', nullif(l->>'codigo',''), l->>'cum', l->>'invima', l->>'laboratorio', upper(trim(l->>'lote')), nullif(l->>'vence','')::date,
    coalesce((l->>'cajas')::numeric, 0), greatest(coalesce((l->>'und_caja')::numeric, 1), 1), nullif(l->>'und_min_caja','')::numeric, coalesce((l->>'costo_caja')::numeric, 0), coalesce((l->>'iva_pct')::numeric, 0),
    coalesce(nullif(l->>'linea',''), 'INSTITUCIONAL'), coalesce((l->>'dudosa')::boolean, false), l->>'duda', coalesce((l->>'recibidas')::numeric, (l->>'cajas')::numeric), coalesce((l->>'verificado')::boolean, false), coalesce(nullif(l->>'estado',''), 'ACEPTADO'), l->>'novedad');
  end loop;
 end if;
 return v_id;
end $f$;

-- Recepción técnica: cambiar una línea (farmacia o gerencia) o el encabezado de revisión
create or replace function ami360.tatama_linea(p jsonb) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare c ami360.tatama_compras; v_l ami360.tatama_compra_lineas;
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 select * into v_l from ami360.tatama_compra_lineas where id = (p->>'id')::bigint; if not found then raise exception 'Línea no encontrada'; end if;
 select * into c from ami360.tatama_compras where id = v_l.compra_id; if c.estado <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 update ami360.tatama_compra_lineas set
  recibidas = case when p ? 'recibidas' then greatest(coalesce((p->>'recibidas')::numeric, 0), 0) else recibidas end,
  lote = case when p ? 'lote' then upper(trim(p->>'lote')) else lote end,
  vence = case when p ? 'vence' then nullif(p->>'vence','')::date else vence end,
  invima = case when p ? 'invima' then upper(trim(p->>'invima')) else invima end,
  verificado = case when p ? 'verificado' then (p->>'verificado')::boolean else verificado end,
  estado = case when p ? 'estado' then p->>'estado' else estado end,
  novedad = case when p ? 'novedad' then p->>'novedad' else novedad end,
  linea = case when p ? 'linea' and ami360.es_rol('GERENCIA') then p->>'linea' else linea end,
  und_caja = case when p ? 'und_caja' and ami360.es_rol('GERENCIA') then greatest((p->>'und_caja')::numeric, 1) else und_caja end,
  dudosa = case when p ? 'dudosa' and ami360.es_rol('GERENCIA') then (p->>'dudosa')::boolean else dudosa end
 where id = v_l.id;
end $f$;

create or replace function ami360.tatama_obs(p_id bigint, p_obs text, p_reviso text) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.farm_puede_ver() then raise exception 'Sin permiso'; end if;
 update ami360.tatama_compras set observaciones = p_obs, reviso = p_reviso where id = p_id and estado = 'BORRADOR';
end $f$;

-- Precios sugeridos Tatamá por plazo (por caja, centena hacia arriba). No toca p1/p2/p3.
create or replace function ami360.tatama_precios_sugerir(p_compra bigint) returns int language plpgsql security definer set search_path = ami360, public as $f$
declare r record; n int := 0; up numeric;
begin
 for r in select l.codigo, l.linea, max(l.descripcion) nom, max(l.und_caja) ux, max(l.costo_caja * (1 + l.iva_pct / 100)) cc from ami360.tatama_compra_lineas l
   where l.compra_id = p_compra and l.codigo is not null and l.estado <> 'RECHAZADO' and coalesce(l.recibidas, 0) > 0 group by l.codigo, l.linea loop
  insert into ami360.tatama_precios(codigo, linea, nombre, costo_caja, und_caja, contado, d30, d60, d90, d120, compra_id)
  values (r.codigo, r.linea, r.nom, r.cc, r.ux, ceil(r.cc * 1.15 / 100) * 100, ceil(r.cc * 1.17 / 100) * 100, ceil(r.cc * 1.19 / 100) * 100, ceil(r.cc * 1.21 / 100) * 100, ceil(r.cc * 1.23 / 100) * 100, p_compra)
  on conflict (codigo, linea) do update set nombre = excluded.nombre, costo_caja = excluded.costo_caja, und_caja = excluded.und_caja, contado = excluded.contado, d30 = excluded.d30, d60 = excluded.d60, d90 = excluded.d90, d120 = excluded.d120,
   compra_id = excluded.compra_id, actualizado = now(),
   estado = case when ami360.tatama_precios.costo_caja is distinct from excluded.costo_caja then 'SUGERIDO – POR APROBAR' else ami360.tatama_precios.estado end;
  n := n + 1;
 end loop;
 return n;
end $f$;

create or replace function ami360.tatama_precio_aprobar(p jsonb) returns void language plpgsql security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia aprueba precios'; end if;
 update ami360.tatama_precios set precio_edwin = nullif(p->>'precio_edwin','')::numeric, nota = coalesce(p->>'nota', nota),
  estado = case when coalesce((p->>'aprobar')::boolean, false) then 'APROBADO' else estado end,
  aprobado_por = case when coalesce((p->>'aprobar')::boolean, false) then ami360.tatama_yo() else aprobado_por end,
  aprobado_en = case when coalesce((p->>'aprobar')::boolean, false) then now() else aprobado_en end, actualizado = now()
 where codigo = p->>'codigo' and linea = p->>'linea';
end $f$;

-- Confirmar el ingreso: entra a Tatamá (013), kardex, precios sugeridos, cierra la orden de compra; cuenta por pagar solo si NO está pagada.
create or replace function ami360.tatama_confirmar(p_id bigint) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare c ami360.tatama_compras; l record; v_yo text := ami360.tatama_yo(); v_q numeric; v_tot numeric; n int := 0; v_pre int;
begin
 if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia confirma el ingreso'; end if;
 select * into c from ami360.tatama_compras where id = p_id for update; if not found then raise exception 'Compra no encontrada'; end if;
 if c.estado <> 'BORRADOR' then raise exception 'Esa compra ya fue ingresada'; end if;
 if exists (select 1 from ami360.tatama_compra_lineas where compra_id = p_id and coalesce(recibidas, 0) > 0 and estado = 'ACEPTADO' and not verificado) then raise exception 'Faltan productos por verificar contra lo físico'; end if;
 if exists (select 1 from ami360.tatama_compra_lineas where compra_id = p_id and coalesce(recibidas, 0) > 0 and estado = 'ACEPTADO' and (codigo is null or coalesce(lote,'') = '' or vence is null)) then raise exception 'Hay productos sin código del 360, lote o vencimiento'; end if;
 for l in select * from ami360.tatama_compra_lineas where compra_id = p_id and estado = 'ACEPTADO' and coalesce(recibidas, 0) > 0 order by n loop
  v_q := l.recibidas * l.und_caja;
  select coalesce(sum(cant), 0) into v_tot from ami360.tatama_stock where codigo = l.codigo and lote = l.lote;
  insert into ami360.tatama_stock(codigo, nombre, lote, fvence, ubic, cant, linea, und_caja, costo_und, cum, invima, laboratorio, compra_id)
  values (l.codigo, coalesce((select nombre from ami360.farm_stock where codigo = l.codigo order by (bodega = '009') desc limit 1), l.descripcion), l.lote, l.vence, '013', v_q, l.linea, l.und_caja,
   round(l.costo_caja * (1 + l.iva_pct / 100) / l.und_caja, 2), l.cum, l.invima, l.laboratorio, p_id)
  on conflict (codigo, lote, ubic) do update set cant = ami360.tatama_stock.cant + excluded.cant, fvence = excluded.fvence, costo_und = excluded.costo_und, linea = excluded.linea;
  insert into ami360.tatama_kardex(codigo, nombre, lote, ubic, tipo, cantidad, total_antes, total_despues, origen, ref, detalle, por)
  values (l.codigo, l.descripcion, l.lote, '013', 'ENTRADA', v_q, v_tot, v_tot + v_q, 'COMPRA', c.proveedor || ' ' || c.factura, l.recibidas || ' caja(s) × ' || l.und_caja || ' · ' || l.linea, v_yo);
  n := n + 1;
 end loop;
 update ami360.tatama_compras set estado = 'RECIBIDA', recibido_en = now(), recibido_por = v_yo where id = p_id;
 if c.oc_id is not null then
  update ami360.oc_ordenes set estado = 'RECIBIDA', factura = coalesce(factura, c.factura), recibida_en = now(), recibida_por = v_yo, por_revisar = false,
   nota = coalesce(nota || ' · ', '') || 'Ingresó por Compras Tatamá ' || c.nro || ' a la bodega 013 (no por recepción técnica del depósito).' where id = c.oc_id and estado = 'PEDIDA';
 end if;
 if not c.pagada and c.total > 0 then
  insert into ami360.cxp(acreedor, factura, vence, saldo, nota, actualizado) values (c.proveedor, c.factura, c.vence, c.total, 'Compra Tatamá ' || c.nro, now());
 end if;
 v_pre := ami360.tatama_precios_sugerir(p_id);
 return jsonb_build_object('nro', c.nro, 'lineas', n, 'precios', v_pre);
end $f$;

-- Remisión Tatamá → bodega (cambio de ubicación). La existencia física entra a farm_stock de la bodega destino; Tatamá NO baja.
create or replace function ami360.tatama_remitir(p jsonb) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare v_a text := p->>'a'; it jsonb; s ami360.tatama_stock; f ami360.farm_stock; m ami360.farm_stock; v_q numeric; v_nro text; v_yo text := ami360.tatama_yo(); v_yo_id bigint; v_items jsonb := '[]'; v_id bigint; v_antes numeric;
begin
 if not ami360.es_rol('GERENCIA') then raise exception 'Solo gerencia hace remisiones de Tatamá'; end if;
 if v_a not in ('009','010','011') then raise exception 'Bodega destino no válida'; end if;
 if jsonb_array_length(coalesce(p->'items','[]')) = 0 then raise exception 'La remisión está vacía'; end if;
 select id into v_yo_id from ami360.personal where auth_id = auth.uid() limit 1;
 v_nro := 'REM-T-' || lpad((coalesce((select count(*) from ami360.tatama_remisiones), 0) + 1)::text, 4, '0');
 insert into ami360.tatama_remisiones(nro, de, a, por, nota) values (v_nro, '013', v_a, v_yo, p->>'nota') returning id into v_id;
 for it in select * from jsonb_array_elements(p->'items') loop
  select * into s from ami360.tatama_stock where id = (it->>'id')::bigint and ubic = '013' for update;
  if not found then raise exception 'Un lote ya no está en Tatamá'; end if;
  v_q := coalesce((it->>'cant')::numeric, s.cant);
  if v_q <= 0 or v_q > s.cant then raise exception 'Cantidad no válida para % lote % (hay %)', s.nombre, s.lote, s.cant; end if;
  update ami360.tatama_stock set cant = cant - v_q where id = s.id;
  insert into ami360.tatama_stock(codigo, nombre, lote, fvence, ubic, cant, linea, und_caja, costo_und, cum, invima, laboratorio, compra_id)
  values (s.codigo, s.nombre, s.lote, s.fvence, v_a, v_q, s.linea, s.und_caja, s.costo_und, s.cum, s.invima, s.laboratorio, s.compra_id)
  on conflict (codigo, lote, ubic) do update set cant = ami360.tatama_stock.cant + excluded.cant;
  -- existencia física en la bodega destino
  select * into f from ami360.farm_stock where bodega = v_a and codigo = s.codigo and upper(coalesce(lote,'')) = s.lote for update;
  if found then
   v_antes := f.existen; update ami360.farm_stock set existen = existen + v_q, fvence = coalesce(fvence, s.fvence) where id = f.id;
  else
   select * into m from ami360.farm_stock where codigo = s.codigo order by (bodega = v_a) desc, (bodega = '009') desc, id desc limit 1;
   v_antes := 0;
   insert into ami360.farm_stock(bodega, codigo, nombre, barras, cum, invima, laboratorio, lote, fvence, existen, costo, p1, p2, p3, contado)
   values (v_a, s.codigo, coalesce(m.nombre, s.nombre), m.barras, coalesce(s.cum, m.cum), coalesce(s.invima, m.invima), coalesce(s.laboratorio, m.laboratorio), s.lote, s.fvence, v_q, s.costo_und, m.p1, m.p2, m.p3, true);
  end if;
  insert into ami360.farm_kardex(en, bodega, codigo, nombre, lote, fvence, tipo, motivo, detalle, cantidad, antes, despues, por, por_id, por_auth, origen, ref, revertido)
  values (now(), v_a, s.codigo, s.nombre, s.lote, s.fvence, 'ENTRADA', 'Remisión desde Tatamá (013)', v_nro || ' · ' || s.linea, v_q, v_antes, v_antes + v_q, v_yo, v_yo_id, auth.uid(), 'REMISION_TATAMA', v_nro, false);
  insert into ami360.tatama_kardex(codigo, nombre, lote, ubic, ubic_a, tipo, cantidad, total_antes, total_despues, origen, ref, detalle, por)
  values (s.codigo, s.nombre, s.lote, '013', v_a, 'UBICACION', v_q, (select sum(cant) from ami360.tatama_stock where codigo = s.codigo and lote = s.lote), (select sum(cant) from ami360.tatama_stock where codigo = s.codigo and lote = s.lote), 'REMISION', v_nro, 'Pasa de 013 a ' || v_a || ' (Tatamá no baja)', v_yo);
  v_items := v_items || jsonb_build_object('codigo', s.codigo, 'nombre', s.nombre, 'cum', s.cum, 'invima', s.invima, 'laboratorio', s.laboratorio, 'lote', s.lote, 'fvence', s.fvence, 'cant', v_q, 'und_caja', s.und_caja, 'linea', s.linea);
 end loop;
 update ami360.tatama_remisiones set items = v_items where id = v_id;
 return jsonb_build_object('nro', v_nro, 'id', v_id, 'lineas', jsonb_array_length(v_items));
end $f$;

-- Descuento doble: una salida real (venta, dispensación, apartado, baja) en 009/010/011 de un lote que vino por Tatamá baja también Tatamá.
create or replace function ami360.tatama_k_salida() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare s ami360.tatama_stock; v_q numeric; v_tot numeric;
begin
 if new.tipo <> 'SALIDA' or new.bodega not in ('009','010','011') or coalesce(new.cantidad, 0) <= 0 or coalesce(new.origen,'') in ('REMISION_TATAMA') or coalesce(new.motivo,'') ilike 'Traslado%' then return new; end if;
 select * into s from ami360.tatama_stock where codigo = new.codigo and lote = upper(coalesce(new.lote,'')) and ubic = new.bodega and cant > 0 for update;
 if not found then return new; end if;
 v_q := least(new.cantidad, s.cant);
 select sum(cant) into v_tot from ami360.tatama_stock where codigo = s.codigo and lote = s.lote;
 update ami360.tatama_stock set cant = cant - v_q where id = s.id;
 insert into ami360.tatama_kardex(codigo, nombre, lote, ubic, tipo, cantidad, total_antes, total_despues, origen, ref, detalle, por, fk_id)
 values (s.codigo, s.nombre, s.lote, new.bodega, 'SALIDA', v_q, v_tot, v_tot - v_q, coalesce(new.origen, 'AJUSTE'), coalesce(new.ref, ''), coalesce(new.motivo, '') || ' en ' || new.bodega, new.por, new.id);
 return new;
end $f$;
drop trigger if exists tatama_k_salida on ami360.farm_kardex;
create trigger tatama_k_salida after insert on ami360.farm_kardex for each row execute function ami360.tatama_k_salida();

-- Si la venta se anula (revertido), Tatamá se repone una sola vez
create or replace function ami360.tatama_k_revierte() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare k ami360.tatama_kardex; v_tot numeric;
begin
 if not (new.revertido and not coalesce(old.revertido, false) and new.tipo = 'SALIDA') then return new; end if;
 select * into k from ami360.tatama_kardex where fk_id = new.id and tipo = 'SALIDA' and not repuesto for update; if not found then return new; end if;
 select sum(cant) into v_tot from ami360.tatama_stock where codigo = k.codigo and lote = k.lote;
 update ami360.tatama_stock set cant = cant + k.cantidad where codigo = k.codigo and lote = k.lote and ubic = k.ubic;
 update ami360.tatama_kardex set repuesto = true where id = k.id;
 insert into ami360.tatama_kardex(codigo, nombre, lote, ubic, tipo, cantidad, total_antes, total_despues, origen, ref, detalle, por, fk_id)
 values (k.codigo, k.nombre, k.lote, k.ubic, 'ENTRADA', k.cantidad, v_tot, v_tot + k.cantidad, 'ANULACION', k.ref, 'Se anuló la venta', new.por, new.id);
 return new;
end $f$;
drop trigger if exists tatama_k_revierte on ami360.farm_kardex;
create trigger tatama_k_revierte after update of revertido on ami360.farm_kardex for each row execute function ami360.tatama_k_revierte();

-- Traslado entre 009/010/011 (inv_trasladar): la ubicación Tatamá se mueve con el producto
create or replace function ami360.tatama_k_traslado() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare s ami360.tatama_stock; v_q numeric;
begin
 select * into s from ami360.tatama_stock where codigo = new.codigo and lote = upper(coalesce(new.lote,'')) and ubic = new.de and cant > 0 for update;
 if not found then return new; end if;
 v_q := least(new.cant, s.cant);
 update ami360.tatama_stock set cant = cant - v_q where id = s.id;
 insert into ami360.tatama_stock(codigo, nombre, lote, fvence, ubic, cant, linea, und_caja, costo_und, cum, invima, laboratorio, compra_id)
 values (s.codigo, s.nombre, s.lote, s.fvence, new.a, v_q, s.linea, s.und_caja, s.costo_und, s.cum, s.invima, s.laboratorio, s.compra_id)
 on conflict (codigo, lote, ubic) do update set cant = ami360.tatama_stock.cant + excluded.cant;
 insert into ami360.tatama_kardex(codigo, nombre, lote, ubic, ubic_a, tipo, cantidad, origen, ref, detalle, por, fk_id)
 values (s.codigo, s.nombre, s.lote, new.de, new.a, 'UBICACION', v_q, 'TRASLADO', new.id::text, 'Traslado entre bodegas', new.por, new.id);
 return new;
end $f$;
drop trigger if exists tatama_k_traslado on ami360.inv_traslados;
create trigger tatama_k_traslado after insert on ami360.inv_traslados for each row execute function ami360.tatama_k_traslado();

-- Cuadre: Tatamá total = 013 + ubicaciones; lo ubicado nunca debe superar lo físico de la bodega
create or replace view ami360.tatama_cuadre with (security_invoker = true) as
select t.codigo, max(t.nombre) nombre, t.lote, sum(t.cant) total_tatama,
 sum(t.cant) filter (where t.ubic = '013') en_013, sum(t.cant) filter (where t.ubic = '009') en_009, sum(t.cant) filter (where t.ubic = '010') en_010, sum(t.cant) filter (where t.ubic = '011') en_011,
 bool_or(t.ubic <> '013' and t.cant > coalesce((select f.existen from ami360.farm_stock f where f.bodega = t.ubic and f.codigo = t.codigo and upper(coalesce(f.lote,'')) = t.lote), 0)) descuadre
from ami360.tatama_stock t group by t.codigo, t.lote;
grant select on ami360.tatama_cuadre to authenticated;

create or replace function ami360.tatama_cuadre_ver() returns jsonb language sql stable security definer set search_path = ami360, public as
$f$ select case when ami360.farm_puede_ver() then coalesce(jsonb_agg(to_jsonb(c) order by c.nombre, c.lote), '[]') else '[]' end from ami360.tatama_cuadre c $f$;

grant execute on function ami360.tatama_datos(), ami360.tatama_compra_guardar(jsonb), ami360.tatama_linea(jsonb), ami360.tatama_obs(bigint, text, text), ami360.tatama_confirmar(bigint), ami360.tatama_remitir(jsonb), ami360.tatama_precio_aprobar(jsonb), ami360.tatama_cuadre_ver() to authenticated;
revoke execute on function ami360.tatama_precios_sugerir(bigint), ami360.tatama_k_salida(), ami360.tatama_k_revierte(), ami360.tatama_k_traslado() from public, anon, authenticated;
create table if not exists ami360.bk_oc_ordenes_20261229 as select * from ami360.oc_ordenes where nro = 'OC-0001';
alter table ami360.bk_oc_ordenes_20261229 enable row level security;
select 'ok v357 tatama';
