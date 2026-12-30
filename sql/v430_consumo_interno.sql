-- v430 · SALIDA DE INSUMOS PARA LA CLÍNICA (CONSUMO INTERNO) · 30 dic 2026 · orden de gerencia (Edwin, cm_ordenes 132)
-- Qué hace este archivo:
--   Registra los insumos que salen de la farmacia para el gasto propio de la clínica (algodón, guantes, jeringas, pañitos,
--   insumos de toma de muestras…). NO se factura: queda una salida con producto, lote, cantidad, a qué funcionario se le
--   entregó, para qué servicio, quién lo entregó, fecha y nota. Descuenta el inventario por lote (FEFO) y se valoriza a COSTO.
--   Informes para gerencia: gasto por mes, servicio, funcionario y producto; frecuencia y duración promedio; alertas de consumo
--   fuera de lo normal (mes > 1,5 × el promedio de los 3 meses anteriores).
--
-- Mecanismo de inventario (NO es un kardex nuevo):
--   Se usa el mismo patrón que ya usan las salidas del 360 con kardex: ami360.tat_mov010_ (v356) y ami360.tat_inst_mov_ (v399):
--     1) se bloquea la fila del lote en ami360.farm_stock (for update), 2) se baja farm_stock.existen,
--     3) se inserta el renglón SALIDA en ami360.farm_kardex con origen y ref propios (origen = 'CONSUMO', ref = número CI-xxxxxx).
--   Al insertar en farm_kardex se disparan solos los triggers existentes:
--     · tatama_k_salida (v357): si el lote vino por Tatamá, Tatamá también baja (es una salida real, como una venta).
--   Al anular se hace igual que tat_inst_cancelar_ (v399): renglón ENTRADA de devolución (revertido = true) y el renglón
--   SALIDA original se marca revertido = true → el trigger tatama_k_revierte (v357) repone Tatamá una sola vez.
--   La disponibilidad se valida contra farm_stock y contra ami360.inv_lotes_ (la misma cuenta del inventario del 360, que
--   ya resta apartados de Mercado Libre / página), para no entregar a la clínica lo que ya está vendido.
--   Solo bodegas 009, 010 y 011 (Tatamá 013 no: lo institucional no sale para la clínica desde aquí).
--
-- Seguridad: tablas con RLS y sin acceso directo (REVOKE ALL a anon y authenticated); todo pasa por funciones
-- SECURITY DEFINER con search_path fijo. Registrar/listar/anular: gerencia o farmacia (ami360.es_gerencia() / ami360.farm_puede_ver()).
-- Informe y costos: solo gerencia. Nunca se borra nada: anular = marcar ANULADA con motivo.

-- ═════════ TABLAS ═════════
create sequence if not exists ami360.consumo_salidas_nro_seq;

create table if not exists ami360.consumo_salidas(
  id bigserial primary key,
  nro text unique,                                   -- CI-000001
  fecha date not null default (now() at time zone 'America/Bogota')::date,   -- día en que se entregó
  servicio text not null check (servicio in ('CONSULTA','LABORATORIO','PROCEDIMIENTOS','CITOLOGIAS','ENFERMERIA','ASEO','ADMINISTRACION','OTRO')),
  servicio_detalle text,                             -- obligatorio con OTRO
  funcionario_id bigint,                             -- ami360.personal.id (si se escogió de la lista)
  funcionario text not null,                         -- nombre de quien recibió
  entrego text,                                      -- quien entregó (usuario del 360)
  entrego_id bigint,
  entrego_auth uuid default auth.uid(),
  nota text,
  total_costo numeric not null default 0,
  estado text not null default 'ACTIVA' check (estado in ('ACTIVA','ANULADA')),
  anulada_en timestamptz, anulada_por text, anulada_motivo text,
  cliente_uid text unique,                           -- token del navegador: evita registrar dos veces la misma salida
  creado timestamptz not null default now()
);
create index if not exists consumo_salidas_fecha on ami360.consumo_salidas(fecha desc);
create index if not exists consumo_salidas_serv on ami360.consumo_salidas(servicio, fecha);

create table if not exists ami360.consumo_salidas_lineas(
  id bigserial primary key,
  salida_id bigint not null references ami360.consumo_salidas(id),
  bodega text not null,
  codigo text not null,
  nombre text,
  lote text,
  fvence date,
  cantidad numeric not null check (cantidad > 0),
  costo_unit numeric not null default 0,
  costo_total numeric not null default 0,
  kardex_id bigint                                   -- renglón SALIDA en ami360.farm_kardex
);
create index if not exists consumo_lineas_salida on ami360.consumo_salidas_lineas(salida_id);
create index if not exists consumo_lineas_cod on ami360.consumo_salidas_lineas(codigo);

alter table ami360.consumo_salidas enable row level security;
alter table ami360.consumo_salidas_lineas enable row level security;
revoke all on ami360.consumo_salidas from public, anon, authenticated;
revoke all on ami360.consumo_salidas_lineas from public, anon, authenticated;
revoke all on sequence ami360.consumo_salidas_nro_seq from public, anon, authenticated;

-- ═════════ PERMISOS ═════════
create or replace function ami360.consumo_puede_() returns boolean
language sql stable security definer set search_path = ami360, public as $f$
  select coalesce(ami360.es_gerencia(), false) or coalesce(ami360.farm_puede_ver(), false) $f$;
revoke all on function ami360.consumo_puede_() from public, anon, authenticated;

-- ═════════ MOVIMIENTO DE UN LOTE (mismo patrón que tat_mov010_ / tat_inst_mov_, origen 'CONSUMO') ═════════
-- p_delta negativo = salida; positivo = devolución por anulación (va con p_revertido = true, como en tat_inst_cancelar_).
create or replace function ami360.consumo_mov_(p_stock_id bigint, p_delta numeric, p_motivo text, p_detalle text, p_ref text, p_quien text, p_revertido boolean default false)
returns bigint language plpgsql security definer set search_path = ami360, public as $f$
declare s ami360.farm_stock; v_antes numeric; v_id bigint;
begin
  if coalesce(p_delta, 0) = 0 then return null; end if;
  select * into s from ami360.farm_stock where id = p_stock_id for update;
  if not found then raise exception 'No encontré el lote en el inventario'; end if;
  v_antes := coalesce(s.existen, 0);
  if v_antes + p_delta < 0 then raise exception 'Solo hay % de «%» lote % en la bodega %', v_antes, s.nombre, coalesce(s.lote, 'sin lote'), s.bodega; end if;
  update ami360.farm_stock set existen = v_antes + p_delta where id = s.id;
  insert into ami360.farm_kardex (bodega, codigo, nombre, lote, fvence, tipo, motivo, detalle, cantidad, antes, despues, por, por_id, por_auth, origen, ref, revertido)
  values (s.bodega, s.codigo, s.nombre, s.lote, s.fvence, case when p_delta > 0 then 'ENTRADA' else 'SALIDA' end, p_motivo, left(p_detalle, 300), abs(p_delta),
          v_antes, v_antes + p_delta, p_quien, ami360.mi_personal_id(), auth.uid(), 'CONSUMO', p_ref, p_revertido)
  returning id into v_id;
  return v_id;
end $f$;
revoke all on function ami360.consumo_mov_(bigint, numeric, text, text, text, text, boolean) from public, anon, authenticated;

-- Disponible de un lote: lo que hay en farm_stock, sin pasar de lo vendible según inv_lotes_ (que ya resta apartados).
create or replace function ami360.consumo_disp_(s ami360.farm_stock) returns numeric
language plpgsql stable security definer set search_path = ami360, public as $f$
declare v numeric;
begin
  begin
    select sum(l.hay) into v from ami360.inv_lotes_(s.codigo) l
     where ltrim(l.bodega::text, '0') = ltrim(s.bodega, '0') and upper(trim(coalesce(l.lote::text, ''))) = upper(trim(coalesce(s.lote, '')));
  exception when others then v := null;   -- si inv_lotes_ cambia de forma, manda farm_stock
  end;
  return greatest(0, least(coalesce(s.existen, 0), coalesce(v, s.existen, 0)));
end $f$;
revoke all on function ami360.consumo_disp_(ami360.farm_stock) from public, anon, authenticated;

-- ═════════ REGISTRAR ═════════
-- p = { fecha, servicio, servicio_detalle, funcionario_id, funcionario, nota, uid,
--       lineas: [ { bodega, codigo, cantidad, stock_id? , lote? } ] }
-- Con stock_id (o lote) sale de ese lote; sin lote, reparte por FEFO (vence primero) entre los lotes no vencidos de la bodega.
create or replace function ami360.consumo_registrar(p jsonb) returns bigint
language plpgsql security definer set search_path = ami360, public as $f$
declare
  hoy date := (now() at time zone 'America/Bogota')::date;
  v_fecha date; v_serv text; v_fun text; v_fun_id bigint; v_yo text; v_id bigint; v_nro text; v_total numeric := 0;
  li jsonb; v_bod text; v_cod text; v_cant numeric; v_falta numeric; v_q numeric; v_disp numeric; v_kid bigint; v_costo numeric;
  s ami360.farm_stock; v_n int := 0; v_det text;
begin
  if not ami360.consumo_puede_() then raise exception 'Solo farmacia o gerencia registran salidas de insumos para la clínica'; end if;
  if p is null or jsonb_typeof(p->'lineas') <> 'array' or jsonb_array_length(p->'lineas') = 0 then raise exception 'Agregue al menos un producto'; end if;
  if jsonb_array_length(p->'lineas') > 60 then raise exception 'Máximo 60 renglones por salida'; end if;

  -- Ya registrada (doble toque o reintento sin internet): devuelve la misma
  if coalesce(p->>'uid', '') <> '' then
    select id into v_id from ami360.consumo_salidas where cliente_uid = p->>'uid';
    if found then return v_id; end if;
  end if;

  v_fecha := coalesce(nullif(p->>'fecha', '')::date, hoy);
  if v_fecha > hoy then raise exception 'La fecha no puede ser futura'; end if;
  if v_fecha < hoy - 31 then raise exception 'Solo se registran entregas de los últimos 31 días'; end if;

  v_serv := upper(trim(coalesce(p->>'servicio', '')));
  if v_serv not in ('CONSULTA','LABORATORIO','PROCEDIMIENTOS','CITOLOGIAS','ENFERMERIA','ASEO','ADMINISTRACION','OTRO') then raise exception 'Escoja el servicio'; end if;
  if v_serv = 'OTRO' and length(trim(coalesce(p->>'servicio_detalle', ''))) < 3 then raise exception 'Con «Otro» escriba para qué servicio'; end if;

  v_fun_id := nullif(p->>'funcionario_id', '')::bigint;
  if v_fun_id is not null then
    select nombre into v_fun from ami360.personal where id = v_fun_id and activo;
    if not found then raise exception 'El funcionario escogido no está activo'; end if;
  else
    v_fun := upper(trim(coalesce(p->>'funcionario', '')));
    if length(v_fun) < 3 then raise exception 'Escriba a qué funcionario se le entregó'; end if;
  end if;

  v_yo := ami360.tat_quien_();
  v_nro := 'CI-' || lpad(nextval('ami360.consumo_salidas_nro_seq')::text, 6, '0');
  insert into ami360.consumo_salidas(nro, fecha, servicio, servicio_detalle, funcionario_id, funcionario, entrego, entrego_id, nota, cliente_uid)
  values (v_nro, v_fecha, v_serv, nullif(left(trim(coalesce(p->>'servicio_detalle', '')), 120), ''), v_fun_id, left(v_fun, 120), v_yo, ami360.mi_personal_id(),
          nullif(left(trim(coalesce(p->>'nota', '')), 400), ''), nullif(p->>'uid', ''))
  returning id into v_id;
  v_det := 'Para ' || v_serv || coalesce(' (' || nullif(trim(p->>'servicio_detalle'), '') || ')', '') || ' · entregado a ' || v_fun || ' · ' || to_char(v_fecha, 'DD/MM/YYYY');

  for li in select * from jsonb_array_elements(p->'lineas') loop
    v_bod := lpad(ltrim(coalesce(li->>'bodega', ''), '0'), 3, '0');
    v_cod := trim(coalesce(li->>'codigo', ''));
    v_cant := nullif(li->>'cantidad', '')::numeric;
    if v_bod not in ('009','010','011') then raise exception 'Bodega no válida para consumo interno: % (solo 009, 010 u 011)', v_bod; end if;
    if v_cod = '' then raise exception 'Renglón sin código de producto'; end if;
    if v_cant is null or v_cant <= 0 then raise exception 'Cantidad no válida para %', v_cod; end if;
    v_falta := v_cant;

    if coalesce(li->>'stock_id', '') <> '' or coalesce(li->>'lote', '') <> '' then
      -- Lote escogido
      if coalesce(li->>'stock_id', '') <> '' then
        select * into s from ami360.farm_stock where id = (li->>'stock_id')::bigint and codigo = v_cod and ltrim(bodega, '0') = ltrim(v_bod, '0') for update;
      else
        select * into s from ami360.farm_stock where codigo = v_cod and ltrim(bodega, '0') = ltrim(v_bod, '0') and upper(trim(coalesce(lote, ''))) = upper(trim(li->>'lote'))
          order by existen desc, id limit 1 for update;
      end if;
      if not found then raise exception 'No encontré ese lote de % en la bodega %', v_cod, v_bod; end if;
      if s.fvence is not null and s.fvence < hoy then raise exception '«%» lote % está VENCIDO: no se entrega', s.nombre, s.lote; end if;
      v_disp := ami360.consumo_disp_(s);
      if v_disp < v_cant then raise exception 'Solo hay % disponibles de «%» lote % (bodega %)', v_disp, s.nombre, coalesce(s.lote, 'sin lote'), s.bodega; end if;
      v_costo := coalesce(s.costo, 0);
      v_kid := ami360.consumo_mov_(s.id, -v_cant, 'Consumo interno de la clínica', v_det, v_nro, v_yo);
      insert into ami360.consumo_salidas_lineas(salida_id, bodega, codigo, nombre, lote, fvence, cantidad, costo_unit, costo_total, kardex_id)
      values (v_id, s.bodega, s.codigo, s.nombre, s.lote, s.fvence, v_cant, v_costo, round(v_cant * v_costo, 2), v_kid);
      v_total := v_total + round(v_cant * v_costo, 2); v_n := v_n + 1;
    else
      -- FEFO: primero el que vence antes, sin vencidos
      for s in select * from ami360.farm_stock where codigo = v_cod and ltrim(bodega, '0') = ltrim(v_bod, '0') and coalesce(existen, 0) > 0
                 and (fvence is null or fvence >= hoy) order by fvence nulls last, id for update loop
        exit when v_falta <= 0;
        v_disp := ami360.consumo_disp_(s);
        continue when v_disp <= 0;
        v_q := least(v_falta, v_disp);
        v_costo := coalesce(s.costo, 0);
        v_kid := ami360.consumo_mov_(s.id, -v_q, 'Consumo interno de la clínica', v_det, v_nro, v_yo);
        insert into ami360.consumo_salidas_lineas(salida_id, bodega, codigo, nombre, lote, fvence, cantidad, costo_unit, costo_total, kardex_id)
        values (v_id, s.bodega, s.codigo, s.nombre, s.lote, s.fvence, v_q, v_costo, round(v_q * v_costo, 2), v_kid);
        v_total := v_total + round(v_q * v_costo, 2); v_n := v_n + 1;
        v_falta := v_falta - v_q;
      end loop;
      if v_falta > 0 then raise exception 'No alcanza la existencia de % en la bodega %: faltan %', v_cod, v_bod, v_falta; end if;
    end if;
  end loop;

  update ami360.consumo_salidas set total_costo = v_total where id = v_id;
  return v_id;
end $f$;
revoke all on function ami360.consumo_registrar(jsonb) from public, anon;
grant execute on function ami360.consumo_registrar(jsonb) to authenticated;

-- ═════════ ANULAR (devuelve el inventario; nunca borra) ═════════
create or replace function ami360.consumo_anular(p_id bigint, p_motivo text) returns jsonb
language plpgsql security definer set search_path = ami360, public as $f$
declare c ami360.consumo_salidas; k record; v_sid bigint; v_yo text := ami360.tat_quien_(); v_n int := 0;
begin
  if not ami360.consumo_puede_() then raise exception 'Solo farmacia o gerencia anulan salidas de insumos'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escriba el motivo de la anulación'; end if;
  select * into c from ami360.consumo_salidas where id = p_id for update;
  if not found then raise exception 'No encontré esa salida'; end if;
  if c.estado = 'ANULADA' then raise exception 'La salida % ya estaba anulada', c.nro; end if;
  -- Farmacia solo anula las de los últimos 31 días; más viejas, solo gerencia
  if not ami360.es_gerencia() and c.fecha < (now() at time zone 'America/Bogota')::date - 31 then raise exception 'Esa salida es de hace más de un mes: la anula gerencia'; end if;

  -- Igual que tat_inst_cancelar_ (v399): devolución con kardex y el renglón original queda revertido (Tatamá se repone por trigger)
  for k in select fk.*, s.id as stock_id from ami360.farm_kardex fk
             left join lateral (select st.id from ami360.farm_stock st where st.bodega = fk.bodega and st.codigo = fk.codigo
                                  and upper(coalesce(st.lote, '')) = upper(coalesce(fk.lote, '')) and st.fvence is not distinct from fk.fvence
                                order by st.id limit 1) s on true
            where fk.origen = 'CONSUMO' and fk.ref = c.nro and fk.tipo = 'SALIDA' and not fk.revertido order by fk.id for update of fk loop
    v_sid := k.stock_id;
    if v_sid is null then
      -- el vencimiento del lote cambió (inv_lote_editar): se busca solo por bodega + código + lote
      select st.id into v_sid from ami360.farm_stock st where st.bodega = k.bodega and st.codigo = k.codigo and upper(coalesce(st.lote, '')) = upper(coalesce(k.lote, '')) order by st.id limit 1;
      if v_sid is null then raise exception 'No encontré el lote % de % en la bodega % para devolverlo. Avísele a gerencia.', k.lote, k.codigo, k.bodega; end if;
    end if;
    perform ami360.consumo_mov_(v_sid, k.cantidad, 'Anulación de consumo interno', left(p_motivo, 200), c.nro, v_yo, true);
    update ami360.farm_kardex set revertido = true where id = k.id;
    v_n := v_n + 1;
  end loop;

  update ami360.consumo_salidas set estado = 'ANULADA', anulada_en = now(), anulada_por = v_yo, anulada_motivo = left(trim(p_motivo), 300) where id = p_id;
  return jsonb_build_object('ok', true, 'nro', c.nro, 'lotes_devueltos', v_n);
end $f$;
revoke all on function ami360.consumo_anular(bigint, text) from public, anon;
grant execute on function ami360.consumo_anular(bigint, text) to authenticated;

-- ═════════ LISTAR (con renglones; el costo solo lo ve gerencia) ═════════
create or replace function ami360.consumo_listar(p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = ami360, public as $f$
declare g boolean := coalesce(ami360.es_gerencia(), false); d date := coalesce(p_desde, date_trunc('month', (now() at time zone 'America/Bogota'))::date);
        h date := coalesce(p_hasta, (now() at time zone 'America/Bogota')::date);
begin
  if not ami360.consumo_puede_() then raise exception 'Sin permiso'; end if;
  if h - d > 400 then raise exception 'Escoja un rango de máximo 13 meses'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'nro', c.nro, 'fecha', c.fecha, 'servicio', c.servicio, 'servicio_detalle', c.servicio_detalle,
      'funcionario', c.funcionario, 'funcionario_id', c.funcionario_id, 'entrego', c.entrego, 'nota', c.nota, 'creado', c.creado,
      'estado', c.estado, 'anulada_en', c.anulada_en, 'anulada_por', c.anulada_por, 'anulada_motivo', c.anulada_motivo,
      'total_costo', case when g then c.total_costo end,
      'lineas', (select coalesce(jsonb_agg(jsonb_build_object('bodega', l.bodega, 'codigo', l.codigo, 'nombre', l.nombre, 'lote', l.lote, 'fvence', l.fvence,
                  'cantidad', l.cantidad, 'costo_unit', case when g then l.costo_unit end, 'costo_total', case when g then l.costo_total end) order by l.id), '[]'::jsonb)
                 from ami360.consumo_salidas_lineas l where l.salida_id = c.id)
    ) order by c.fecha desc, c.id desc)
    from ami360.consumo_salidas c where c.fecha between d and h), '[]'::jsonb);
end $f$;
revoke all on function ami360.consumo_listar(date, date) from public, anon;
grant execute on function ami360.consumo_listar(date, date) to authenticated;

-- Personal activo para escoger a quién se le entregó
create or replace function ami360.consumo_personal() returns jsonb
language plpgsql stable security definer set search_path = ami360, public as $f$
begin
  if not ami360.consumo_puede_() then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'rol', rol) order by nombre) from ami360.personal where activo), '[]'::jsonb);
end $f$;
revoke all on function ami360.consumo_personal() from public, anon;
grant execute on function ami360.consumo_personal() to authenticated;

-- ═════════ INFORME PARA GERENCIA ═════════
-- Totales por servicio / funcionario / producto / mes en el rango; frecuencia (cada cuántos días pide cada servicio un producto)
-- y duración promedio; alertas: consumo del mes de p_hasta > 1,5 × promedio mensual de los 3 meses anteriores (solo salidas ACTIVAS).
create or replace function ami360.consumo_reporte(p_desde date, p_hasta date) returns jsonb
language plpgsql stable security definer set search_path = ami360, public as $f$
declare
  h date := coalesce(p_hasta, (now() at time zone 'America/Bogota')::date);
  d date := coalesce(p_desde, date_trunc('month', coalesce(p_hasta, (now() at time zone 'America/Bogota')::date))::date - interval '5 months');
  m0 date; r jsonb;
begin
  if not ami360.es_gerencia() then raise exception 'El informe de consumo de la clínica es solo para gerencia'; end if;
  if d > h then raise exception 'La fecha inicial es mayor que la final'; end if;
  if h - d > 800 then raise exception 'Escoja un rango de máximo 2 años'; end if;
  m0 := date_trunc('month', h)::date;   -- mes que se evalúa en las alertas

  with L as (
    select c.id, c.fecha, c.servicio, c.funcionario, l.codigo, l.nombre, l.cantidad, l.costo_total
      from ami360.consumo_salidas c join ami360.consumo_salidas_lineas l on l.salida_id = c.id
     where c.estado = 'ACTIVA' and c.fecha between d and h
  ),
  -- Entregas por servicio+producto agrupadas por día (varias en el mismo día cuentan como una entrega)
  E as (
    select servicio, codigo, max(nombre) nombre, fecha, sum(cantidad) cant from L group by servicio, codigo, fecha
  ),
  EG as (
    select servicio, codigo, nombre, fecha, cant, fecha - lag(fecha) over (partition by servicio, codigo order by fecha) gap,
           row_number() over (partition by servicio, codigo order by fecha desc) rn from E
  ),
  F as (
    select servicio, codigo, max(nombre) nombre, count(*) entregas, min(fecha) primera, max(fecha) ultima, sum(cant) cantidad,
           round(avg(gap)::numeric, 1) dias_entre,
           round((sum(cant) / count(*))::numeric, 2) cant_por_entrega,
           -- consumo por día: lo entregado antes de la última entrega, repartido entre la primera y la última
           case when max(fecha) > min(fecha) then round((sum(cant) filter (where rn > 1) / (max(fecha) - min(fecha)))::numeric, 3) end por_dia
      from EG group by servicio, codigo
  ),
  -- Alertas: mes de h contra los 3 meses anteriores (independiente de p_desde)
  A0 as (
    select c.servicio, l.codigo, max(l.nombre) nombre,
           sum(l.cantidad) filter (where c.fecha >= m0 and c.fecha <= h) mes_cant,
           sum(l.costo_total) filter (where c.fecha >= m0 and c.fecha <= h) mes_costo,
           coalesce(sum(l.cantidad) filter (where c.fecha >= (m0 - interval '3 months')::date and c.fecha < m0), 0) / 3.0 prom3_cant,
           coalesce(sum(l.costo_total) filter (where c.fecha >= (m0 - interval '3 months')::date and c.fecha < m0), 0) / 3.0 prom3_costo
      from ami360.consumo_salidas c join ami360.consumo_salidas_lineas l on l.salida_id = c.id
     where c.estado = 'ACTIVA' and c.fecha >= (m0 - interval '3 months')::date and c.fecha <= h
     group by grouping sets ((c.servicio, l.codigo), (l.codigo))
  )
  select jsonb_build_object(
    'desde', d, 'hasta', h, 'mes_alerta', m0, 'calculado', now(),
    'totales', (select jsonb_build_object('costo', coalesce(sum(costo_total), 0), 'salidas', count(distinct id), 'renglones', count(*), 'productos', count(distinct codigo)) from L),
    'por_mes', (select coalesce(jsonb_agg(jsonb_build_object('mes', mes, 'costo', costo, 'salidas', n) order by mes), '[]'::jsonb)
                  from (select to_char(fecha, 'YYYY-MM') mes, sum(costo_total) costo, count(distinct id) n from L group by 1) x),
    'por_servicio', (select coalesce(jsonb_agg(jsonb_build_object('servicio', servicio, 'costo', costo, 'salidas', n) order by costo desc), '[]'::jsonb)
                  from (select servicio, sum(costo_total) costo, count(distinct id) n from L group by 1) x),
    'por_funcionario', (select coalesce(jsonb_agg(jsonb_build_object('funcionario', funcionario, 'costo', costo, 'salidas', n) order by costo desc), '[]'::jsonb)
                  from (select funcionario, sum(costo_total) costo, count(distinct id) n from L group by 1) x),
    'por_producto', (select coalesce(jsonb_agg(jsonb_build_object('codigo', codigo, 'nombre', nombre, 'cantidad', cant, 'costo', costo, 'salidas', n) order by costo desc), '[]'::jsonb)
                  from (select codigo, max(nombre) nombre, sum(cantidad) cant, sum(costo_total) costo, count(distinct id) n from L group by 1) x),
    'servicio_mes', (select coalesce(jsonb_agg(jsonb_build_object('servicio', servicio, 'mes', mes, 'costo', costo) order by servicio, mes), '[]'::jsonb)
                  from (select servicio, to_char(fecha, 'YYYY-MM') mes, sum(costo_total) costo from L group by 1, 2) x),
    'frecuencia', (select coalesce(jsonb_agg(to_jsonb(F) order by servicio, entregas desc, nombre), '[]'::jsonb) from F),
    'alertas', (select coalesce(jsonb_agg(jsonb_build_object('servicio', coalesce(servicio, 'TODOS'), 'codigo', codigo, 'nombre', nombre,
                     'mes_cant', mes_cant, 'mes_costo', mes_costo, 'prom3_cant', round(prom3_cant::numeric, 2), 'prom3_costo', round(prom3_costo::numeric, 0),
                     'veces', case when prom3_cant > 0 then round((mes_cant / prom3_cant)::numeric, 2) end, 'nuevo', prom3_cant = 0)
                   order by (servicio is null) desc, coalesce(mes_cant / nullif(prom3_cant, 0), 999) desc), '[]'::jsonb)
                  from A0 where coalesce(mes_cant, 0) > 0 and (prom3_cant = 0 or mes_cant > 1.5 * prom3_cant))
  ) into r;
  return r;
end $f$;
revoke all on function ami360.consumo_reporte(date, date) from public, anon;
grant execute on function ami360.consumo_reporte(date, date) to authenticated;

-- ═════════ PRUEBAS SUGERIDAS (no se ejecutan solas) ═════════
-- select ami360.consumo_personal();
-- select ami360.consumo_registrar('{"servicio":"LABORATORIO","funcionario":"PRUEBA","nota":"prueba v430","uid":"t1",
--          "lineas":[{"bodega":"010","codigo":"<código de algodón>","cantidad":1}]}'::jsonb);
-- select * from ami360.farm_kardex where origen = 'CONSUMO' order by id desc limit 5;
-- select ami360.consumo_anular(<id>, 'prueba de anulación v430');
-- select ami360.consumo_reporte(null, null);
