-- v368 · PANEL DE PRECIOS EN LA RECEPCIÓN TATAMÁ (SOLO GERENCIA) + COLA DE PRECIOS + REFERENCIA ML + CANDADO (29 dic 2026). Solo agrega.
-- No cambia existencias. Canales internos (depósito p1/p2/p3, tatama_precios, tat_portafolio) se aplican al guardar con registro en fg_cambios.
-- Página (WooCommerce) y Mercado Libre van a precios_cola y los aplica la Edge Function precios-sync (al guardar y cada 15 min).
create table if not exists ami360.bk_tatama_precios_20261229 as select * from ami360.tatama_precios;
alter table ami360.bk_tatama_precios_20261229 enable row level security;
create table if not exists ami360.bk_tat_portafolio_20261229 as select * from ami360.tat_portafolio;
alter table ami360.bk_tat_portafolio_20261229 enable row level security;

create table if not exists ami360.ml_ref(codigo text primary key, consulta text, consultado timestamptz default now(), n int, minimo numeric, mediana numeric, maximo numeric,
 propio numeric, propio_id text, items jsonb, nota text);
alter table ami360.ml_ref enable row level security;
create table if not exists ami360.precios_cola(id bigserial primary key, codigo text not null, canal text not null, ref text, antes numeric, nuevo numeric, por text, en timestamptz default now(),
 estado text not null default 'PENDIENTE' check (estado in ('PENDIENTE','APLICADO','ERROR')), detalle text, compra_id bigint, intentos int default 0, aplicado_en timestamptz);
alter table ami360.precios_cola enable row level security;
create index if not exists precios_cola_pend on ami360.precios_cola(estado) where estado <> 'APLICADO';
do $$ begin
 if not exists (select 1 from pg_policies where tablename='ml_ref' and policyname='ml_ref_ger') then
  create policy ml_ref_ger on ami360.ml_ref for select to authenticated using (ami360.es_gerencia());
 end if;
 if not exists (select 1 from pg_policies where tablename='precios_cola' and policyname='precios_cola_ger') then
  create policy precios_cola_ger on ami360.precios_cola for select to authenticated using (ami360.es_gerencia());
 end if; end $$;
grant select on ami360.ml_ref, ami360.precios_cola to authenticated;

alter table ami360.tatama_compra_lineas add column if not exists precios_ok boolean default false, add column if not exists precios_ok_por text, add column if not exists precios_ok_en timestamptz;

-- Todo lo que el panel necesita por producto de una compra (solo gerencia)
create or replace function ami360.tatama_panel_precios(p_compra bigint) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 return coalesce((select jsonb_object_agg(z.codigo, z.j) from (
  select c.codigo, jsonb_build_object(
   'stock', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'bodega', s.bodega, 'p1', s.p1, 'p2', s.p2, 'p3', s.p3, 'costo', s.costo) order by s.bodega), '[]')
     from (select distinct on (bodega) * from ami360.farm_stock where codigo = c.codigo and bodega in ('009','010') order by bodega, (existen > 0) desc, id desc) s),
   'tat', (select coalesce(jsonb_object_agg(p.linea, jsonb_build_object('contado', p.contado, 'd30', p.d30, 'd60', p.d60, 'd90', p.d90, 'd120', p.d120, 'estado', p.estado)), '{}') from ami360.tatama_precios p where p.codigo = c.codigo),
   'portal', (select jsonb_build_object('contado', t.precio_contado, 'd30', t.precio_30, 'd60', t.precio_60, 'd90', t.precio_90, 'd120', t.precio_120, 'activo', t.activo) from ami360.tat_portafolio t where t.codigo = c.codigo),
   'web', (select jsonb_build_object('id', w.id, 'precio', w.precio) from ami360.web_productos w where w.sku = c.codigo order by w.en desc nulls last limit 1),
   'ml', (select jsonb_build_object('id', m.id, 'estado', m.estado, 'gtin', m.gtin) from ami360.ml_productos m where m.sku = c.codigo order by (m.estado = 'active') desc, m.en desc nulls last limit 1),
   'ref', (select to_jsonb(r) - 'items' from ami360.ml_ref r where r.codigo = c.codigo),
   'regulado', (select max(p.regulado) from ami360.tatama_precios p where p.codigo = c.codigo),
   'cola', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'canal', q.canal, 'nuevo', q.nuevo, 'estado', q.estado, 'detalle', q.detalle, 'en', q.en) order by q.id desc), '[]')
     from (select * from ami360.precios_cola q where q.codigo = c.codigo and (q.estado <> 'APLICADO' or q.en > now() - interval '1 day') order by q.id desc limit 12) q)) j
  from (select distinct codigo from ami360.tatama_compra_lineas where compra_id = p_compra and codigo is not null) c) z), '{}'::jsonb);
end $f$;

-- Guardar precios desde el panel. p = {codigo, nombre, compra_id, costo_caja, und_caja, tat:{INSTITUCIONAL:{contado..d120}, COMERCIAL:{...}}, portal:{contado..d120}, stock:[{id,p1,p2,p3}], web:n, ml:n}
create or replace function ami360.tatama_panel_guardar(p jsonb) returns jsonb language plpgsql security definer set search_path = ami360, public as $f$
declare v_cod text := p->>'codigo'; t jsonb; s jsonb; k text; n int := 0; v_l text; c jsonb; v_yo text := ami360.tatama_yo(); v_comp bigint := nullif(p->>'compra_id','')::bigint; a numeric; v numeric; f ami360.farm_stock; pend int := 0; r record;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 if coalesce(v_cod,'') = '' then raise exception 'Falta el producto'; end if;
 -- Tatamá institucional / comercial (tatama_precios), aprobados por gerencia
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
 -- Portal de droguerías (tat_portafolio)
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
 -- Depósito y Famisalud (p1 particular, p2 TTP, p3 convenio) por bodega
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
 -- Página y Mercado Libre: a la cola (los aplica precios-sync)
 for k in select x from unnest(array['web','ml']) x loop
  if p ? k and nullif(p->>k,'') is not null then
   v := round((p->>k)::numeric);
   if k = 'web' then select w.precio, w.id::text into a, v_l from ami360.web_productos w where w.sku = v_cod order by w.en desc nulls last limit 1;
   else select null::numeric, m.id::text into a, v_l from ami360.ml_productos m where m.sku = v_cod order by (m.estado = 'active') desc, m.en desc nulls last limit 1; select propio into a from ami360.ml_ref where codigo = v_cod; end if;
   if v_l is null then raise exception 'Ese producto no está publicado en %', case k when 'web' then 'la página' else 'Mercado Libre' end; end if;
   if a is distinct from v then
    update ami360.precios_cola set estado = 'ERROR', detalle = 'Reemplazado por un precio más nuevo' where codigo = v_cod and canal = case k when 'web' then 'PAGINA' else 'ML' end and estado = 'PENDIENTE';
    insert into ami360.precios_cola(codigo, canal, ref, antes, nuevo, por, compra_id) values (v_cod, case k when 'web' then 'PAGINA' else 'ML' end, v_l, a, v, v_yo, v_comp);
    insert into ami360.fg_cambios(por, tabla, registro, codigo, campo, antes, despues, alcance) values (ami360.mi_nombre_(), case k when 'web' then 'web_productos' else 'ml_productos' end, v_l, v_cod, 'precio (en cola)', a::text, v::text, upper(k));
    pend := pend + 1;
   end if;
  end if;
 end loop;
 return jsonb_build_object('cambios', n, 'en_cola', pend);
end $f$;

-- «💲 Precios revisados» por línea (gerencia)
create or replace function ami360.tatama_linea_precios_ok(p_id bigint, p_ok boolean) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare c text;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia revisa precios'; end if;
 select tc.estado into c from ami360.tatama_compra_lineas l join ami360.tatama_compras tc on tc.id = l.compra_id where l.id = p_id;
 if c is null then raise exception 'Línea no encontrada'; end if;
 if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 update ami360.tatama_compra_lineas set precios_ok = coalesce(p_ok, false), precios_ok_por = ami360.tatama_yo(), precios_ok_en = now() where id = p_id;
end $f$;

-- Candado: no se confirma el ingreso (ni va a firma) sin precios revisados en todas las líneas aceptadas
create or replace function ami360.tatama_t_candado() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare n int;
begin
 if new.estado = 'RECIBIDA' and old.estado = 'BORRADOR' then
  select count(*) into n from ami360.tatama_compra_lineas where compra_id = new.id and estado = 'ACEPTADO' and coalesce(recibidas, 0) > 0 and not coalesce(precios_ok, false);
  if n > 0 then raise exception 'Faltan % producto(s) con «💲 Precios revisados»', n; end if;
 end if;
 return new;
end $f$;
drop trigger if exists tatama_t_candado on ami360.tatama_compras;
create trigger tatama_t_candado before update of estado on ami360.tatama_compras for each row execute function ami360.tatama_t_candado();

-- Para la Edge Function precios-sync (service role)
create or replace function ami360.ml_ref_guardar(p jsonb) returns void language sql security definer set search_path = ami360, public as $f$
 insert into ami360.ml_ref(codigo, consulta, consultado, n, minimo, mediana, maximo, propio, propio_id, items, nota)
 values (p->>'codigo', p->>'consulta', now(), (p->>'n')::int, nullif(p->>'minimo','')::numeric, nullif(p->>'mediana','')::numeric, nullif(p->>'maximo','')::numeric, nullif(p->>'propio','')::numeric, p->>'propio_id', p->'items', p->>'nota')
 on conflict (codigo) do update set consulta = excluded.consulta, consultado = now(), n = excluded.n, minimo = excluded.minimo, mediana = excluded.mediana, maximo = excluded.maximo,
  propio = coalesce(excluded.propio, ami360.ml_ref.propio), propio_id = coalesce(excluded.propio_id, ami360.ml_ref.propio_id), items = excluded.items, nota = excluded.nota $f$;
create or replace function ami360.precios_cola_marcar(p_id bigint, p_estado text, p_detalle text) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare q ami360.precios_cola;
begin
 update ami360.precios_cola set estado = p_estado, detalle = left(p_detalle, 500), intentos = intentos + 1, aplicado_en = case when p_estado = 'APLICADO' then now() else aplicado_en end where id = p_id returning * into q;
 if p_estado = 'APLICADO' and q.canal = 'PAGINA' then update ami360.web_productos set precio = q.nuevo where id::text = q.ref; end if;
 if p_estado = 'APLICADO' and q.canal = 'ML' then update ami360.ml_ref set propio = q.nuevo, propio_id = q.ref where codigo = q.codigo; end if;
 if p_estado = 'APLICADO' and q.canal = 'ML_STOCK' then update ami360.ml_ref set propio_stock = q.nuevo where codigo = q.codigo; end if;
 if p_estado = 'APLICADO' and q.canal = 'PAGINA_STOCK' then update ami360.ml_ref set web_stock = q.nuevo where codigo = q.codigo; end if;
 if p_estado = 'ERROR' and coalesce(q.intentos, 0) <= 1 then
  insert into ami360.msg_mensajes(canal, para, de, de_nombre, texto) values ('CLAUDE', 1, 1, 'Claude 🤖', '⚠️ No se pudo actualizar ' || case q.canal when 'ML' then 'el precio en Mercado Libre' when 'PAGINA' then 'el precio en la página' when 'ML_STOCK' then 'la existencia en Mercado Libre' else 'la existencia en la página' end || ' de ' || q.codigo || coalesce(' a ' || q.nuevo, '') || ': ' || left(coalesce(p_detalle,''), 200));
 end if;
end $f$;

create or replace function ami360.precios_cola_nuevo(p_id bigint, p_nuevo numeric) returns void language sql security definer set search_path = ami360, public as $f$ update ami360.precios_cola set nuevo = p_nuevo where id = p_id $f$;
revoke execute on function ami360.precios_cola_nuevo(bigint, numeric) from public, anon, authenticated;
revoke execute on function ami360.ml_ref_guardar(jsonb), ami360.precios_cola_marcar(bigint, text, text), ami360.tatama_t_candado() from public, anon, authenticated;
revoke execute on function ami360.tatama_panel_precios(bigint), ami360.tatama_panel_guardar(jsonb), ami360.tatama_linea_precios_ok(bigint, boolean) from public, anon;
grant execute on function ami360.tatama_panel_precios(bigint), ami360.tatama_panel_guardar(jsonb), ami360.tatama_linea_precios_ok(bigint, boolean) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','Recepción técnica Tatamá: gerencia revisa y actualiza precios en TODOS los canales (Tatamá institucional/comercial, portal droguerías, depósito y Famisalud p1/p2/p3, página y Mercado Libre) en el panel «💲 Precios (solo gerencia)» de cada línea ANTES de confirmar y enviar a firma de la regente. Candado: sin «💲 Precios revisados» en todas las líneas aceptadas no se confirma. Página y ML se aplican por la cola precios_cola (Edge Function precios-sync, cada 15 min). 29-dic.');
-- ¿Subir también este inventario a Mercado Libre y a la página? (por línea; null = sin marcar, false = solo bodegas físicas)
alter table ami360.tatama_compra_lineas add column if not exists subir_online boolean;
alter table ami360.ml_ref add column if not exists propio_stock numeric, add column if not exists web_precio numeric, add column if not exists web_stock numeric;
create or replace function ami360.tatama_linea_online(p_id bigint, p_si boolean) returns void language plpgsql security definer set search_path = ami360, public as $f$
declare c text;
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 select tc.estado into c from ami360.tatama_compra_lineas l join ami360.tatama_compras tc on tc.id = l.compra_id where l.id = p_id;
 if c is null then raise exception 'Línea no encontrada'; end if;
 if c <> 'BORRADOR' then raise exception 'Esa compra ya se cerró'; end if;
 update ami360.tatama_compra_lineas set subir_online = p_si where id = p_id;
end $f$;
-- Al confirmar: las líneas con «Sí» encolan la existencia para ML y la página (la calcula precios-sync con lo físico de 010)
create or replace function ami360.tatama_t_online() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
begin
 if new.estado = 'RECIBIDA' and old.estado = 'BORRADOR' then
  insert into ami360.precios_cola(codigo, canal, ref, por, compra_id, detalle)
  select distinct l.codigo, x.canal, x.ref, coalesce(new.recibido_por, ami360.tatama_yo()), new.id, 'Existencia desde Famisalud (010)'
  from ami360.tatama_compra_lineas l
  cross join lateral (select 'ML_STOCK' canal, (select m.id::text from ami360.ml_productos m where m.sku = l.codigo order by (m.estado = 'active') desc, m.en desc nulls last limit 1) ref
                      union all select 'PAGINA_STOCK', (select w.id::text from ami360.web_productos w where w.sku = l.codigo order by w.en desc nulls last limit 1)) x
  where l.compra_id = new.id and l.subir_online and l.codigo is not null and l.estado = 'ACEPTADO' and x.ref is not null;
 end if;
 return null;
exception when others then return null;
end $f$;
drop trigger if exists tatama_t_online on ami360.tatama_compras;
create trigger tatama_t_online after update of estado on ami360.tatama_compras for each row execute function ami360.tatama_t_online();
revoke execute on function ami360.tatama_t_online() from public, anon, authenticated;
revoke execute on function ami360.tatama_linea_online(bigint, boolean) from public, anon;
grant execute on function ami360.tatama_linea_online(bigint, boolean) to authenticated;
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA','En la recepción, por cada producto gerencia decide «¿Subir también este inventario a Mercado Libre y a la página?» (Sí / No = solo bodegas físicas). Comercial: sin marcar; Institucional: No por defecto (regla: cajas de uso institucional no se venden en farmacia ni ML; si Edwin confirma Sí, se respeta). Con Sí, al confirmar se encola la existencia en precios_cola (ML_STOCK / PAGINA_STOCK) y la sube precios-sync con lo físico de Famisalud 010, sin pasar de lo que hay y sin tocar precios ni promociones. Precios solo los maneja gerencia. 29-dic.');
select 'ok v368';
