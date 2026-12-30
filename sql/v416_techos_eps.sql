-- v416 (30 dic 2026) · Proceso 114 · Techos SISPRO (Circular 22 de 2026, CNPMDM) en los precios EPS de la bodega 011.
-- Norma (ver /techos/sispro/NORMA.md del trabajo de Claude): el PMV se fija por unidad de regulación ($/mg, $/mcg, $/UI, $/tableta);
-- el precio por PRESENTACIÓN COMERCIAL = PMV unidad × cantidad total de principio activo de la presentación (art. 4).
-- ami360.med_topes ya trae ese precio por presentación: tope_inst = máximo de TODA la presentación del CUM («… x N»; cantidad = total de principio activo).
--   Ej.: CELEBREX 200 mg x 10 → cantidad 2000 mg, tope_inst 14920 ($7,46/mg) ⇒ por tableta 14920/10 = 1492.
-- Política de AMI (v386): no se usa el margen de IPS del parágrafo del art. 4; tope = PMV.
-- Este archivo NO cambia precios: crea funciones de consulta. El UPDATE que lleva los precios al techo va COMENTADO (sección C): solo con orden de Edwin.
-- Pendiente normativo: proyecto modificatorio de la Circular 22 (fluticasona nasal 1954b → $4,31/mcg; se elimina el duplicado de dapagliflozina MR 1641 y queda 1795b $289,60/mg).
-- Al 30-dic-2026 no se encontró expedido; la función marca esos productos con «aviso».

-- ═════ A) Normalización del CUM e índice ═════
-- '019929516-05' → '19929516-5' (sin ceros a la izquierda en expediente y consecutivo; sin espacios).
create or replace function ami360.cum_norm_(p text) returns text language sql immutable parallel safe as $f$
 select case when coalesce(trim(p), '') = '' or position('-' in p) = 0 then null else
  coalesce(nullif(ltrim(split_part(replace(trim(p), ' ', ''), '-', 1), '0'), ''), '0') || '-' ||
  coalesce(nullif(ltrim(split_part(replace(trim(p), ' ', ''), '-', 2), '0'), ''), '0') end $f$;
revoke execute on function ami360.cum_norm_(text) from public, anon;
grant execute on function ami360.cum_norm_(text) to authenticated;
create index if not exists med_topes_cumn_ix on ami360.med_topes (ami360.cum_norm_(cum));

-- ═════ A) Techo institucional por UNIDAD DE VENTA ═════
-- Cómo se decide la unidad de venta (farm_stock.p1/p2/p3/costo y precios_eps están POR UNIDAD DE VENTA):
--  1) Recepción Tatamá (tatama_compra_lineas.und_caja de la línea más reciente del código): «Und. de venta» = cuántas unidades de venta trae la caja
--     (1 = se vende la caja completa; N = por tableta; si es por blíster, cuántos blísteres). Es la misma base del costo del panel (cv = costo_caja / und_caja).
--     Techo = tope_inst / und_caja, solo si und_caja = 1 o divide exacto a N; si no, no es confiable → null.
--  2) farm_presentacion (v414, ux ≥ 2): se maneja por caja pero se guarda por unidad ⇒ unidad de venta = 1 unidad. Techo = tope_inst / N solo si ux = N.
--  3) N = 1 (la presentación es una sola unidad: frasco, tubo, ampolla, sobre): techo = tope_inst.
--  4) Sin nada de lo anterior: se ESTIMA con el costo (farm_stock.costo por unidad de venta) y queda en 'techo_estimado' (no en 'techo'):
--     costo ≤ 1,5 × (tope/N) y N ≥ 5 ⇒ parece por unidad (una caja entera no cuesta menos que 1,5 tabletas del techo);
--     costo ≥ 0,25 × tope y costo > 3 × (tope/N) ⇒ parece por caja. En otro caso null.
--  Si el CUM no está en med_topes o el texto no trae «x N», todo null.
create or replace function ami360.techo_inst_info_(p_codigo text) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
declare v_cum text; v_n text; t record; n int; uc int; px int; c numeric; v_techo numeric; v_est numeric; v_f text; v_av text;
begin
 select s.cum into v_cum from ami360.farm_stock s where s.codigo = p_codigo and ami360.cum_norm_(s.cum) is not null order by (s.bodega = '011') desc, s.id desc limit 1;
 if v_cum is null then select l.cum into v_cum from ami360.tatama_compra_lineas l where l.codigo = p_codigo and ami360.cum_norm_(l.cum) is not null order by l.id desc limit 1; end if;
 v_n := ami360.cum_norm_(v_cum); if v_n is null then return null; end if;
 select m.* into t from ami360.med_topes m where ami360.cum_norm_(m.cum) = v_n and coalesce(m.tope_inst, 0) > 0 order by m.desde desc nulls last limit 1;
 if not found then return null; end if;
 n := nullif(substring(t.medicamento from ' [xX] ?([0-9]+) - [^-]*$'), '')::int;
 c := (select coalesce(sum(s.costo * s.existen) filter (where s.existen > 0 and s.costo > 0) / nullif(sum(s.existen) filter (where s.existen > 0 and s.costo > 0), 0),
               (array_agg(s.costo order by s.id desc) filter (where s.costo > 0))[1])
       from ami360.farm_stock s where s.codigo = p_codigo and s.bodega = (select b from (values ('011', 1), ('009', 2), ('010', 3)) v(b, o)
         where exists (select 1 from ami360.farm_stock x where x.codigo = p_codigo and x.bodega = v.b and x.costo > 0) order by o limit 1));
 if t.medicamento ~* 'fluticasona' and t.medicamento ~* 'nasal' then v_av := 'Proyecto modificatorio Circular 22: fluticasona nasal (1954b) bajaría a $4,31/mcg';
 elsif t.medicamento ~* 'dapagliflozina' then v_av := 'Proyecto modificatorio Circular 22: dapagliflozina queda en 1795b ($289,60/mg); se elimina el duplicado 1641'; end if;
 if n is not null and n > 0 then
  select l.und_caja::int into uc from ami360.tatama_compra_lineas l where l.codigo = p_codigo and coalesce(l.und_caja, 0) > 0 order by l.id desc limit 1;
  select p.ux into px from ami360.farm_presentacion p where p.codigo = p_codigo and p.ux >= 2;
  if uc is not null and (uc = 1 or n % uc = 0) then v_techo := t.tope_inst / uc; v_f := 'recepción Tatamá: ' || uc || ' und. de venta por caja';
  elsif px is not null and px = n then v_techo := t.tope_inst / n; v_f := 'presentación x' || px || ' (se vende por unidad)';
  elsif n = 1 then v_techo := t.tope_inst; v_f := 'presentación de 1 unidad';
  elsif c > 0 and n >= 5 and c <= 1.5 * t.tope_inst / n then v_est := t.tope_inst / n; v_f := 'estimado por costo: parece por unidad';
  elsif c > 0 and c >= 0.25 * t.tope_inst and c > 3 * t.tope_inst / n then v_est := t.tope_inst; v_f := 'estimado por costo: parece por caja';
  else v_f := case when uc is not null then 'und. de venta (' || uc || ') no cuadra con x' || n else 'sin unidad de venta confiable' end; end if;
 else v_f := 'el texto SISPRO no trae «x N»'; end if;
 return jsonb_build_object('cum', v_cum, 'cum_sispro', t.cum, 'medicamento', t.medicamento, 'n', n, 'cantidad', t.cantidad, 'unidad', t.unidad,
  'tope_presentacion', t.tope_inst, 'tope_final', t.tope_final, 'circular', t.circular, 'desde', t.desde,
  'und_caja', uc, 'ux', px, 'techo', round(v_techo, 2), 'techo_estimado', round(v_est, 2), 'fuente', v_f, 'costo', round(c, 2),
  'margen_pct', case when c > 0 and coalesce(v_techo, v_est) > 0 then round((coalesce(v_techo, v_est) / c - 1) * 100, 1) end, 'aviso', v_av);
end $f$;
revoke execute on function ami360.techo_inst_info_(text) from public, anon, authenticated;

-- Solo el techo confiable (null si no es confiable)
create or replace function ami360.techo_inst_und_(p_codigo text) returns numeric language sql stable security definer set search_path = ami360, public as $f$
 select (ami360.techo_inst_info_(p_codigo)->>'techo')::numeric $f$;
revoke execute on function ami360.techo_inst_und_(text) from public, anon, authenticated;

-- ═════ B) RPC para el panel (un producto) ═════
create or replace function ami360.eps_techo(p_codigo text) returns jsonb language plpgsql stable security definer set search_path = ami360, public as $f$
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 return ami360.techo_inst_info_(p_codigo);
end $f$;
revoke execute on function ami360.eps_techo(text) from public, anon;
grant execute on function ami360.eps_techo(text) to authenticated;

-- ═════ B) RPC de revisión: todos los productos de 009/010/011 con CUM en la Circular 22 ═════
create or replace function ami360.eps_techos(p_limite int default 2000)
 returns table(codigo text, nombre text, cum text, medicamento_sispro text, n int, tope_presentacion numeric, techo_und numeric, techo_estimado numeric, fuente_und text,
  costo_und numeric, margen_techo_pct numeric, existen_011 numeric, precio_eps_max numeric, precios_regla jsonb, precios_eps jsonb, sobre_techo boolean, costo_sobre_techo boolean, aviso text)
 language plpgsql stable security definer set search_path = ami360, public as $f$
#variable_conflict use_column
begin
 if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
 return query
 with p as (select s.codigo, max(s.nombre) nombre from ami360.farm_stock s where s.bodega in ('009', '010', '011') and ami360.cum_norm_(s.cum) is not null
             and exists (select 1 from ami360.med_topes m where ami360.cum_norm_(m.cum) = ami360.cum_norm_(s.cum)) group by s.codigo),
 i as (select p.codigo, p.nombre, ami360.techo_inst_info_(p.codigo) j from p),
 r as (select i.*, coalesce((i.j->>'techo')::numeric, (i.j->>'techo_estimado')::numeric) tt,
   (select jsonb_object_agg(e.plazo_dias, e.precio) from ami360.precios_eps e where e.codigo = i.codigo) rg,
   (select jsonb_object_agg(c.nombre, jsonb_build_object('precio', (x->>'precio')::numeric, 'fuente', x->>'fuente'))
      from ami360.precios_eps_clientes c cross join lateral (select ami360.eps_precio_(i.codigo, c.id) x) z where c.activa and z.x is not null) ep,
   greatest((select max(e.precio) from ami360.precios_eps e where e.codigo = i.codigo),
            (select max(g.precio_presentacion) from ami360.precios_eps_negociados g where g.codigo = i.codigo and g.vigente_desde <= current_date and (g.vigente_hasta is null or g.vigente_hasta >= current_date))) mx
  from i where i.j is not null)
 select r.codigo, r.nombre, r.j->>'cum', r.j->>'medicamento', (r.j->>'n')::int, (r.j->>'tope_presentacion')::numeric, (r.j->>'techo')::numeric, (r.j->>'techo_estimado')::numeric, r.j->>'fuente',
  (r.j->>'costo')::numeric, (r.j->>'margen_pct')::numeric, (select sum(s.existen) from ami360.farm_stock s where s.bodega = '011' and s.codigo = r.codigo), r.mx, r.rg, r.ep,
  coalesce(r.tt is not null and r.mx > r.tt, false), coalesce(r.tt is not null and (r.j->>'costo')::numeric > r.tt, false), r.j->>'aviso'
 from r order by coalesce(r.tt is not null and r.mx > r.tt, false) desc, (r.j->>'techo') is null, r.nombre limit greatest(coalesce(p_limite, 2000), 1);
end $f$;
revoke execute on function ami360.eps_techos(int) from public, anon;
grant execute on function ami360.eps_techos(int) to authenticated;

-- Resumen para Claude al correrlo (solo lectura)
-- select count(*) productos, count(techo_und) con_techo_confiable, count(techo_estimado) estimados, count(*) filter (where sobre_techo) sobre_techo,
--        count(*) filter (where costo_sobre_techo) costo_sobre_techo from ami360.eps_techos(5000);   -- (correr como gerencia o desde el editor con set role)

-- ═════ C) SOLO CON ORDEN DE EDWIN · llevar los precios EPS de la 011 AL TECHO (comentado) ═════
-- Qué hace: para cada producto con techo CONFIABLE (techo_inst_und_) y techo ≥ costo, pone el precio por regla de TODOS los plazos en el techo
-- redondeado hacia abajo (centena si ≥ $5.000; decena si ≥ $500; peso si menos). Nunca sube por encima del techo.
-- Los negociados por encima del techo se bajan al techo. Productos con techo < costo: no se tocan (salen en eps_techos con costo_sobre_techo).
-- No borra nada (tampoco productos sin existencia). Deja respaldo. OJO: el trigger eps_precios_* recalcula costo × (1 + %) cuando cambia el costo;
-- para que no se devuelvan, la parte C2 agrega un tope permanente en precios_eps (antes de insertar/actualizar).
/*
create table if not exists ami360.bk_precios_eps_20261230 as select * from ami360.precios_eps;
create table if not exists ami360.bk_precios_eps_neg_20261230 as select * from ami360.precios_eps_negociados;
alter table ami360.bk_precios_eps_20261230 enable row level security;
alter table ami360.bk_precios_eps_neg_20261230 enable row level security;
revoke all on ami360.bk_precios_eps_20261230, ami360.bk_precios_eps_neg_20261230 from anon, authenticated;

create or replace function ami360.techo_redondeo_(v numeric) returns numeric language sql immutable as $f$
 select case when v is null then null when v >= 5000 then floor(v / 100) * 100 when v >= 500 then floor(v / 10) * 10 else floor(v) end $f$;
revoke execute on function ami360.techo_redondeo_(numeric) from public, anon, authenticated;

-- C1) Al techo (solo productos de la 011, con o sin existencia)
with t as (select k.codigo, ami360.techo_redondeo_(ami360.techo_inst_und_(k.codigo)) techo
            from (select distinct codigo from ami360.farm_stock where bodega = '011') k)
update ami360.precios_eps e set precio = t.techo, precio_um = case when e.contenido > 0 then floor(t.techo / e.contenido) end,
  tope = t.techo, limitado = false, calculado = now(), por = 'Techo SISPRO C22/2026 (orden de Edwin)'
 from t where e.codigo = t.codigo and t.techo is not null and t.techo >= coalesce(e.costo, 0) and e.precio is distinct from t.techo;

with t as (select distinct g.codigo, ami360.techo_redondeo_(ami360.techo_inst_und_(g.codigo)) techo from ami360.precios_eps_negociados g)
update ami360.precios_eps_negociados g set precio_presentacion = t.techo, nota = coalesce(g.nota || ' · ', '') || 'bajado al techo SISPRO', actualizado = now(), actualizado_por = 'Techo SISPRO (orden de Edwin)'
 from t where g.codigo = t.codigo and t.techo is not null and g.precio_presentacion > t.techo and (g.vigente_hasta is null or g.vigente_hasta >= current_date);

-- C2) Tope permanente: ningún precio por regla queda por encima del techo SISPRO (aunque cambie el costo)
create or replace function ami360.eps_techo_t_() returns trigger language plpgsql security definer set search_path = ami360, public as $f$
declare v numeric;
begin
 begin v := ami360.techo_redondeo_(ami360.techo_inst_und_(new.codigo)); exception when others then v := null; end;
 if v is not null and new.precio > v then new.precio := v; new.precio_um := case when new.contenido > 0 then floor(v / new.contenido) end; new.tope := v; new.limitado := true; end if;
 return new;
end $f$;
revoke execute on function ami360.eps_techo_t_() from public, anon, authenticated;
drop trigger if exists eps_techo_tope on ami360.precios_eps;
create trigger eps_techo_tope before insert or update of precio on ami360.precios_eps for each row execute function ami360.eps_techo_t_();

insert into ami360.cm_ordenes(area, orden, dada_en, fuente, activa) values ('Farmacia · precios',
 'Precios EPS (bodega 011) llevados al techo institucional SISPRO (Circular 22 de 2026) por unidad de venta cuando el techo ≥ costo; ningún precio EPS (regla o negociado) queda por encima del techo (trigger eps_techo_tope). Revisión: rpc eps_techos.',
 current_date, 'Edwin (proceso 114)', true);
*/

-- v417 · 30-dic 12:20 · CORRIDO por Claude con orden de Edwin: los 14 productos con precio EPS sobre el techo quedaron en el techo
-- (techo_redondeo_, todos los plazos), tabla eps_revisar (marca roja «REVISAR AL ACTUALIZAR» en el panel), trigger eps_techo_tope
-- (usa eps_revisar.techo o el techo confiable) y eps_techo devuelve revisar/revisar_techo. Respaldos: bk_precios_eps_20261230, bk_precios_eps_neg_20261230.
