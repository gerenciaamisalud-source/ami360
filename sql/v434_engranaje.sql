-- v434 · 30 dic 2026 · «ENGRANAJE» de existencias 360 ↔ Mercado Libre ↔ página (orden de Edwin)
-- Regla: la fuente única es el 360. Tras CADA movimiento de kardex (venta mostrador, ING de ML/página, apartado de pedido,
-- ajuste, recepción, consumo interno, remisión Tatamá) se encola «empujar existencia» (precios_cola ML_STOCK y PAGINA_STOCK)
-- para ese código. La edge precios-sync (versión v434) calcula en ese momento la existencia disponible del 360
-- (ami360.stock_online_: ya resta apartados de ML y página), la convierte a la unidad de venta de cada canal y la escribe.
-- Las ventas de ML y de la página YA entran al 360 una sola vez (pagina_pedidos, id = N.º de orden, on conflict do nothing)
-- y el disparador existente zz_ped_reserva_t las aparta; aquí solo se agrega el registro de control (eng_ventas_canal)
-- y el empuje al OTRO canal.
--
-- SOLO AGREGA. No reemplaza ninguna función ni disparador existente. No toca precios (canales ML / PAGINA de precio).
-- Queda APAGADO al instalar (eng_config.activo = false): se prueba con 1 producto (ver v434_LEEME.md) y luego se enciende.
-- Ningún disparador nuevo puede tumbar una venta: todo error se atrapa y queda en ami360.eng_log.

-- ═════ 1. Configuración (una fila) ═════
create table if not exists ami360.eng_config (
  id int primary key default 1 check (id = 1),
  activo boolean not null default false,          -- false = los disparadores no encolan nada
  solo_codigos text[],                              -- prueba: si no es null, solo estos códigos encolan
  ml_bajar_no_catalogo boolean not null default true, -- publicaciones ML que no son de catálogo: se deja BAJAR (nunca subir) la existencia
  convertir boolean not null default true,          -- dividir por unidades de la presentación del canal
  actualizado timestamptz default now(),
  por text
);
insert into ami360.eng_config(id) values (1) on conflict (id) do nothing;
alter table ami360.eng_config enable row level security;
revoke all on ami360.eng_config from anon, authenticated;

-- ═════ 2. Unidades por canal (cuántas unidades del 360 trae 1 unidad que vende el canal) ═════
create table if not exists ami360.canal_unidades (
  codigo text not null,
  canal text not null check (canal in ('ML', 'PAGINA')),
  ux int not null check (ux >= 1),
  por text,
  en timestamptz not null default now(),
  primary key (codigo, canal)
);
alter table ami360.canal_unidades enable row level security;
revoke all on ami360.canal_unidades from anon, authenticated;

-- Lo que la edge usó la última vez (para la auditoría de las 5 p. m.)
create table if not exists ami360.eng_ux_usado (
  codigo text not null, canal text not null, ux int not null, fuente text, titulo text, en timestamptz not null default now(),
  primary key (codigo, canal)
);
alter table ami360.eng_ux_usado enable row level security;
revoke all on ami360.eng_ux_usado from anon, authenticated;

-- ═════ 3. Registro de control de ventas de canal (una sola vez por N.º de orden) ═════
create table if not exists ami360.eng_ventas_canal (
  canal text not null,
  orden text not null,
  recibido timestamptz not null default now(),
  estado text,
  codigos text[],
  primary key (canal, orden)
);
alter table ami360.eng_ventas_canal enable row level security;
revoke all on ami360.eng_ventas_canal from anon, authenticated;

-- ═════ 4. Bitácora de errores del engranaje ═════
create table if not exists ami360.eng_log (
  id bigserial primary key, en timestamptz not null default now(), donde text, codigo text, detalle text
);
alter table ami360.eng_log enable row level security;
revoke all on ami360.eng_log from anon, authenticated;
revoke all on sequence ami360.eng_log_id_seq from anon, authenticated;

-- ═════ 5. Enlace seguro del producto con cada canal (sin parecidos por nombre: solo confirmado, foto, SKU o código de barras) ═════
create or replace function ami360.eng_ref_(p_codigo text, p_canal text) returns text
language plpgsql stable security definer set search_path to 'ami360', 'public' as $f$
declare v text; b text;
begin
  b := ami360.prod_barras(p_codigo);
  if p_canal = 'PAGINA_STOCK' then
    select web_id into v from ami360.prod_enlace where codigo = p_codigo and nullif(web_id, '') is not null;
    if v is null then select web_id::text into v from ami360.med_foto where codigo = p_codigo and web_id is not null limit 1; end if;
    if v is null then select id::text into v from ami360.web_productos where sku in (p_codigo, b) order by en desc nulls last limit 1; end if;
  elsif p_canal = 'ML_STOCK' then
    select ml_id into v from ami360.prod_enlace where codigo = p_codigo and nullif(ml_id, '') is not null;
    if v is null then select ml_id into v from ami360.med_foto where codigo = p_codigo and ml_id is not null limit 1; end if;
    if v is null and b is not null then select id into v from ami360.ml_productos where gtin = b order by (estado = 'active') desc, en desc nulls last limit 1; end if;
    if v is null then select id into v from ami360.ml_productos where sku in (p_codigo, b) order by (estado = 'active') desc, en desc nulls last limit 1; end if;
  end if;
  return nullif(trim(v), '');
end $f$;
revoke all on function ami360.eng_ref_(text, text) from public, anon, authenticated;

-- ═════ 6. Encolar «empujar existencia» de un código a ML y a la página (sin duplicar pendientes) ═════
create or replace function ami360.eng_encolar_(p_codigo text, p_motivo text default null, p_forzar boolean default false) returns int
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
declare cfg ami360.eng_config; k text; r text; n int := 0;
begin
  if coalesce(trim(p_codigo), '') = '' then return 0; end if;
  select * into cfg from ami360.eng_config where id = 1;
  if not p_forzar then
    if not coalesce(cfg.activo, false) then return 0; end if;
    if cfg.solo_codigos is not null and not (p_codigo = any(cfg.solo_codigos)) then return 0; end if;
  end if;
  foreach k in array array['ML_STOCK', 'PAGINA_STOCK'] loop
    r := ami360.eng_ref_(p_codigo, k);
    if r is null then continue; end if;                       -- no enlazado a ese canal: nada que empujar
    perform pg_advisory_xact_lock(hashtext('eng:' || p_codigo || ':' || k));
    -- ya hay uno pendiente: la edge calcula la existencia al aplicar, así que basta con uno
    if exists (select 1 from ami360.precios_cola where codigo = p_codigo and canal = k and estado = 'PENDIENTE') then continue; end if;
    -- error del engranaje sin resolver en las últimas 2 h: no se repite (evita llenar Mensajes de gerencia con el mismo aviso)
    if not p_forzar and exists (select 1 from ami360.precios_cola where codigo = p_codigo and canal = k and estado = 'ERROR' and por = 'ENGRANAJE'
                  and not coalesce(resuelto, false) and en > now() - interval '2 hours') then continue; end if;
    insert into ami360.precios_cola(codigo, canal, ref, por, detalle)
    values (p_codigo, k, r, 'ENGRANAJE', left('Movimiento en el 360: ' || coalesce(p_motivo, '?'), 200));
    n := n + 1;
  end loop;
  return n;
end $f$;
revoke all on function ami360.eng_encolar_(text, text, boolean) from public, anon, authenticated;

create or replace function ami360.eng_log_(p_donde text, p_codigo text, p_detalle text) returns void
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
begin
  insert into ami360.eng_log(donde, codigo, detalle) values (left(p_donde, 60), left(p_codigo, 40), left(p_detalle, 500));
exception when others then null;
end $f$;
revoke all on function ami360.eng_log_(text, text, text) from public, anon, authenticated;

-- ═════ 7. Disparadores de kardex (por sentencia: una recepción de 200 líneas = 1 pasada por código) ═════
create or replace function ami360.eng_t_kardex() returns trigger
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
declare x record;
begin
  for x in select codigo, string_agg(distinct coalesce(origen, '?'), ',') o from nuevas where codigo is not null group by codigo loop
    begin
      perform ami360.eng_encolar_(x.codigo, tg_table_name || ' ' || lower(tg_op) || ' (' || x.o || ')');
    exception when others then perform ami360.eng_log_(tg_table_name, x.codigo, sqlerrm);
    end;
  end loop;
  return null;
exception when others then perform ami360.eng_log_(tg_table_name, null, sqlerrm); return null;
end $f$;
revoke all on function ami360.eng_t_kardex() from public, anon, authenticated;

drop trigger if exists zzz_eng_kardex_ins on ami360.farm_kardex;
create trigger zzz_eng_kardex_ins after insert on ami360.farm_kardex referencing new table as nuevas
  for each statement execute function ami360.eng_t_kardex();
drop trigger if exists zzz_eng_kardex_upd on ami360.farm_kardex;
create trigger zzz_eng_kardex_upd after update on ami360.farm_kardex referencing new table as nuevas
  for each statement execute function ami360.eng_t_kardex();   -- anulaciones (revertido = true) devuelven existencia

-- Tatamá 013 comercial también cuenta en stock_online_: mismo disparador si tatama_kardex tiene codigo y origen
do $d$
begin
  if to_regclass('ami360.tatama_kardex') is not null
     and exists (select 1 from information_schema.columns where table_schema = 'ami360' and table_name = 'tatama_kardex' and column_name = 'codigo')
     and exists (select 1 from information_schema.columns where table_schema = 'ami360' and table_name = 'tatama_kardex' and column_name = 'origen') then
    execute 'drop trigger if exists zzz_eng_tkardex_ins on ami360.tatama_kardex';
    execute 'create trigger zzz_eng_tkardex_ins after insert on ami360.tatama_kardex referencing new table as nuevas for each statement execute function ami360.eng_t_kardex()';
    execute 'drop trigger if exists zzz_eng_tkardex_upd on ami360.tatama_kardex';
    execute 'create trigger zzz_eng_tkardex_upd after update on ami360.tatama_kardex referencing new table as nuevas for each statement execute function ami360.eng_t_kardex()';
  else
    raise notice 'tatama_kardex sin columnas codigo/origen: no se puso disparador (revisar a mano)';
  end if;
end $d$;

-- ═════ 8. Pedidos de ML y de la página: registro único + empuje al otro canal ═════
-- (corre después de zz_ped_reserva_t por orden alfabético, así el apartado ya está hecho)
create or replace function ami360.eng_codigos_pedido_(p_canal text, p_items jsonb) returns text[]
language sql stable security definer set search_path to 'ami360', 'public' as $f$
  select coalesce(array_agg(distinct c) filter (where c is not null), '{}')
  from (
    select coalesce(
      nullif(split_part(coalesce(it->>'codigo', ''), '#', 1), ''),
      (select pe.codigo from ami360.prod_enlace pe
        where (coalesce(p_canal, 'PAGINA') = 'ML' and pe.ml_id = it->>'sku')
           or (coalesce(p_canal, 'PAGINA') <> 'ML' and pe.web_id = coalesce(it->>'producto', it->>'product_id'))
        limit 1),
      (select s.codigo from ami360.farm_stock s where s.codigo = it->>'sku' limit 1)
    ) c
    from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) it
  ) z
$f$;
revoke all on function ami360.eng_codigos_pedido_(text, jsonb) from public, anon, authenticated;

create or replace function ami360.eng_t_pedido() returns trigger
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
declare cs text[]; c text; can text := case when coalesce(new.canal, 'PAGINA') = 'ML' then 'ML' else 'PAGINA' end;
begin
  cs := ami360.eng_codigos_pedido_(new.canal, new.items);
  insert into ami360.eng_ventas_canal(canal, orden, estado, codigos) values (can, new.id::text, new.estado, cs)
    on conflict (canal, orden) do update set estado = excluded.estado;
  if tg_op = 'INSERT' or old.estado is distinct from new.estado then
    foreach c in array cs loop
      perform ami360.eng_encolar_(c, 'pedido ' || can || ' ' || new.id || ' ' || coalesce(new.estado, ''));
    end loop;
  end if;
  return null;
exception when others then perform ami360.eng_log_('pagina_pedidos', new.id::text, sqlerrm); return null;
end $f$;
revoke all on function ami360.eng_t_pedido() from public, anon, authenticated;
drop trigger if exists zzz_eng_pedido_t on ami360.pagina_pedidos;
create trigger zzz_eng_pedido_t after insert or update of estado on ami360.pagina_pedidos
  for each row execute function ami360.eng_t_pedido();

-- ═════ 9. Para la edge (service role) ═════
create or replace function ami360.eng_ux_(p_codigo text, p_canal text) returns jsonb
language sql stable security definer set search_path to 'ami360', 'public' as $f$
  select jsonb_build_object(
    'cfg', (select ux from ami360.canal_unidades where codigo = p_codigo and canal = p_canal),
    'pres', (select ux from ami360.farm_presentacion where codigo = p_codigo),
    'convertir', (select convertir from ami360.eng_config where id = 1),
    'ml_bajar_no_catalogo', (select ml_bajar_no_catalogo from ami360.eng_config where id = 1))
$f$;
revoke all on function ami360.eng_ux_(text, text) from public, anon, authenticated;

create or replace function ami360.eng_ux_guardar_(p_codigo text, p_canal text, p_ux int, p_fuente text, p_titulo text) returns void
language sql security definer set search_path to 'ami360', 'public' as $f$
  insert into ami360.eng_ux_usado(codigo, canal, ux, fuente, titulo, en) values (p_codigo, p_canal, greatest(coalesce(p_ux, 1), 1), left(p_fuente, 120), left(p_titulo, 200), now())
  on conflict (codigo, canal) do update set ux = excluded.ux, fuente = excluded.fuente, titulo = excluded.titulo, en = now()
$f$;
revoke all on function ami360.eng_ux_guardar_(text, text, int, text, text) from public, anon, authenticated;

-- ═════ 10. Gerencia: encender/apagar, unidades por canal, re-encolar todo ═════
create or replace function ami360.eng_activar(p_activo boolean, p_solo text[] default null) returns jsonb
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
begin
  if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
  update ami360.eng_config set activo = coalesce(p_activo, false), solo_codigos = p_solo, actualizado = now(), por = ami360.mi_nombre_() where id = 1;
  return (select to_jsonb(c) from ami360.eng_config c where id = 1);
end $f$;
revoke all on function ami360.eng_activar(boolean, text[]) from public, anon;
grant execute on function ami360.eng_activar(boolean, text[]) to authenticated;

create or replace function ami360.canal_ux_poner(p_codigo text, p_canal text, p_ux int) returns jsonb
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
begin
  if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
  if p_canal not in ('ML', 'PAGINA') then raise exception 'Canal no válido (ML o PAGINA)'; end if;
  if p_ux is null then delete from ami360.canal_unidades where codigo = p_codigo and canal = p_canal;
  else
    if p_ux < 1 then raise exception 'Las unidades deben ser 1 o más'; end if;
    insert into ami360.canal_unidades(codigo, canal, ux, por) values (p_codigo, p_canal, p_ux, ami360.mi_nombre_())
      on conflict (codigo, canal) do update set ux = excluded.ux, por = excluded.por, en = now();
  end if;
  perform ami360.eng_encolar_(p_codigo, 'cambio de unidades del canal', true);
  return jsonb_build_object('codigo', p_codigo, 'canal', p_canal, 'ux', p_ux);
end $f$;
revoke all on function ami360.canal_ux_poner(text, text, int) from public, anon;
grant execute on function ami360.canal_ux_poner(text, text, int) to authenticated;

-- Encola todos los productos enlazados (o los códigos dados). Sirve para la sincronización inicial.
create or replace function ami360.eng_reencolar(p_codigos text[] default null) returns jsonb
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
declare c text; n int := 0; t int := 0;
begin
  if not (ami360.es_gerencia() or coalesce(auth.role(), '') = 'service_role') then raise exception 'Solo gerencia'; end if;
  for c in select distinct x from unnest(coalesce(p_codigos, (select array_agg(codigo) from ami360.prod_enlace where nullif(web_id, '') is not null or nullif(ml_id, '') is not null))) x where x is not null loop
    t := t + 1; n := n + ami360.eng_encolar_(c, 'sincronización completa', true);
  end loop;
  return jsonb_build_object('codigos', t, 'encolados', n);
end $f$;
revoke all on function ami360.eng_reencolar(text[]) from public, anon;
grant execute on function ami360.eng_reencolar(text[]) to authenticated;

-- ═════ 11. Auditoría (para el agente auditor de las 5 p. m.): 360 vs lo último escrito en cada canal ═════
-- Diferencias = existencia disponible del 360 convertida (stock_online_.hay / ux usado) distinta de lo último aplicado.
-- «Pedidos sin apartado»: pedidos vivos de ML/página sin kardex PED ni ING. SUPUESTO por verificar: el apartado se guarda
-- en farm_kardex con origen = 'PED' y ref = id del pedido (así lo describe v372; revisar pg_get_functiondef de ped_reserva_t_).
create or replace function ami360.eng_auditoria(p_max int default 400) returns jsonb
language plpgsql security definer set search_path to 'ami360', 'public' as $f$
declare r jsonb := '[]'; x record; so jsonb; hay numeric; uxm int; uxw int; em numeric; ew numeric; um numeric; uw numeric; sin jsonb;
begin
  if not (ami360.es_gerencia() or coalesce(auth.role(), '') = 'service_role') then raise exception 'Solo gerencia'; end if;
  for x in select pe.codigo, nullif(pe.ml_id, '') ml, nullif(pe.web_id, '') web from ami360.prod_enlace pe
           where nullif(pe.ml_id, '') is not null or nullif(pe.web_id, '') is not null order by pe.codigo limit greatest(coalesce(p_max, 400), 1) loop
    begin so := ami360.stock_online_(x.codigo); exception when others then so := null; end;
    hay := greatest(0, floor(coalesce((so->>'hay')::numeric, 0)));
    uxm := coalesce((select ux from ami360.eng_ux_usado where codigo = x.codigo and canal = 'ML'), 1);
    uxw := coalesce((select ux from ami360.eng_ux_usado where codigo = x.codigo and canal = 'PAGINA'), 1);
    em := floor(hay / uxm); ew := floor(hay / uxw);
    select propio_stock, web_stock into um, uw from ami360.ml_ref where codigo = x.codigo;
    if so is null or (x.ml is not null and um is distinct from em) or (x.web is not null and uw is distinct from ew)
       or exists (select 1 from ami360.precios_cola q where q.codigo = x.codigo and q.canal in ('ML_STOCK', 'PAGINA_STOCK') and (q.estado = 'PENDIENTE' and q.en < now() - interval '30 minutes' or q.estado = 'ERROR' and not coalesce(q.resuelto, false))) then
      r := r || jsonb_build_array(jsonb_build_object('codigo', x.codigo, 'nombre', ami360.prod_nombre(x.codigo, null), 'hay_360', hay,
        'ml', x.ml, 'ml_debe', case when x.ml is not null then em end, 'ml_ultimo', um, 'ux_ml', uxm,
        'web', x.web, 'web_debe', case when x.web is not null then ew end, 'web_ultimo', uw, 'ux_web', uxw,
        'cola', (select jsonb_agg(jsonb_build_object('id', q.id, 'canal', q.canal, 'estado', q.estado, 'detalle', left(q.detalle, 160), 'en', q.en) order by q.id desc)
                 from (select * from ami360.precios_cola q where q.codigo = x.codigo and q.canal in ('ML_STOCK', 'PAGINA_STOCK') and q.estado <> 'APLICADO' and not coalesce(q.resuelto, false) order by q.id desc limit 4) q)));
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'canal', coalesce(p.canal, 'PAGINA'), 'estado', p.estado, 'fecha', p.fecha,
           'codigos', ami360.eng_codigos_pedido_(p.canal, p.items)) order by p.fecha), '[]') into sin
    from ami360.pagina_pedidos p
   where p.estado in ('processing', 'on-hold', 'pending') and p.fecha > now() - interval '10 days'
     and not exists (select 1 from ami360.farm_kardex k where k.origen = 'PED' and k.ref = p.id::text and not k.revertido)
     and not exists (select 1 from ami360.fac_prueba f where f.ref_ext = p.id::text and f.estado = 'EMITIDA');
  return jsonb_build_object('en', now(), 'activo', (select activo from ami360.eng_config where id = 1),
    'diferencias', r, 'n_diferencias', jsonb_array_length(r), 'pedidos_sin_apartado', sin,
    'errores_engranaje_24h', (select count(*) from ami360.eng_log where en > now() - interval '24 hours'));
end $f$;
revoke all on function ami360.eng_auditoria(int) from public, anon;
grant execute on function ami360.eng_auditoria(int) to authenticated;

-- Orden permanente (Órdenes y procesos)
insert into ami360.cm_ordenes(area, orden) values ('FARMACIA',
 'ENGRANAJE de existencias (v434, 30-dic-2026): fuente única el 360. Toda venta o movimiento (mostrador, ING, pedido ML o página, ajuste, recepción, consumo interno) encola el empuje de existencia a Mercado Libre y a la página (precios_cola ML_STOCK / PAGINA_STOCK, por = ENGRANAJE), convertida a la unidad de venta de cada canal (canal_unidades → título → farm_presentacion). Las ventas de ML y la página se registran una sola vez por N.º de orden (pagina_pedidos / eng_ventas_canal). Lo que Edwin pone a mano en precios no se toca. Auditoría diaria: ami360.eng_auditoria().');

select 'ok v434 (instalado APAGADO: eng_config.activo = false)';
