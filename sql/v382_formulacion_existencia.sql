-- v378→v382 (29 dic 2026, orden de Edwin «esto hay que mirarlo con lupa»)
-- Formulación con existencia real de TODAS las bodegas vendibles (009 Depósito, 010 Comercial, 011 Dispensación; sin 013 Tatamá ni vencidos),
-- con el detalle por bodega; si está en 0, alternativas que SÍ hay (misma molécula → misma molécula otra dosis/forma → mismo grupo ATC);
-- si no hay nada, fórmula externa diferenciada. Indicador para compras: lo que piden los médicos y no tenemos.
-- No toca med_para_formula ni med_buscar (siguen iguales para quien los use). Funciones nuevas, solo lectura.

-- Existencia por código sumando bodegas, con el texto por bodega
create or replace function ami360.med_stock_bod_()
returns table(codigo text, nombre text, laboratorio text, barras text, existen numeric, vence date, pronto numeric)
language sql stable security definer set search_path to 'ami360' as $f$
  with b as (
    select s.codigo, ltrim(s.bodega, '0') bod, max(s.nombre) nombre, max(s.laboratorio) lab, max(s.barras) barras,
           coalesce(sum(greatest(s.existen, 0)) filter (where s.fvence is null or s.fvence > ttp_hoy()), 0) hay,
           min(s.fvence) filter (where s.existen > 0 and (s.fvence is null or s.fvence > ttp_hoy())) vence,
           coalesce(sum(greatest(s.existen, 0)) filter (where s.existen > 0 and s.fvence > ttp_hoy() and s.fvence < ttp_hoy() + 90), 0) pronto
    from farm_stock s where ltrim(s.bodega, '0') in ('9', '10', '11') and coalesce(s.codigo, '') <> ''
    group by 1, 2)
  select b.codigo,
         coalesce(max(b.nombre) filter (where b.bod = '10'), max(b.nombre)),
         max(b.lab), max(b.barras), sum(b.hay), min(b.vence), sum(b.pronto)
  from b group by b.codigo
$f$;
-- (el texto por bodega va aparte para no recalcular)
create or replace function ami360.med_stock_bod_txt_(p_codigo text)
returns text language sql stable security definer set search_path to 'ami360' as $f$
  select string_agg(n || ': ' || to_char(floor(h), 'FM9999990'), ' · ' order by o)
  from (select case ltrim(bodega, '0') when '9' then 'Depósito' when '10' then 'Comercial' else 'Dispensación' end n,
               case ltrim(bodega, '0') when '10' then 1 when '11' then 2 else 3 end o,
               sum(greatest(existen, 0)) h
        from farm_stock where codigo = p_codigo and ltrim(bodega, '0') in ('9', '10', '11') and existen > 0 and (fvence is null or fvence > ttp_hoy())
        group by 1, 2) z where h >= 1
$f$;

-- Clase de forma farmacéutica (tableta y cápsula cuentan como la misma forma: sólido oral)
create or replace function ami360.med_forma_clase_(t text)
returns text language sql immutable as $f$
  select case
    when x ~ '(spray|aerosol|inhalador|nebuliz)' then 'SPRAY'
    when x ~ '(ampolla|inyectable|\mvial|\mamp\M|jeringa prellenada)' then 'INY'
    when x ~ '(oftalm|colirio|otic|gotas)' then 'GOTAS'
    when x ~ '(jarabe|suspension|elixir|solucion oral|polvo para|emulsion oral)' then 'LIQ_ORAL'
    when x ~ '(tableta|\mtab|capsula|\mcap\M|\mcaps\M|comprimido|gragea)' then 'SOL_ORAL'
    when x ~ '(crema|gel|unguento|locion|pomada|emulsion topica)' then 'TOPICO'
    when x ~ '(ovulo|vaginal)' then 'OVULO'
    when x ~ '(sobre|granulado|polvo)' then 'SOBRE'
    when x ~ 'supositorio' then 'SUPO'
    when x ~ 'parche' then 'PARCHE'
    else '' end
  from (select translate(lower(coalesce(t, '')), 'áéíóúüñ', 'aeiouun') x) z
$f$;

-- Buscador de la historia clínica: todo lo que manejamos (también lo que está en 0) con la existencia real y el detalle por bodega
create or replace function ami360.med_formula_hc(p_texto text)
returns table(codigo text, nombre text, laboratorio text, existen numeric, bodegas text, vence date, dias integer, pronto numeric,
              principio text, concentracion text, forma text, atc text)
language sql stable security definer set search_path to 'ami360' as $f$
  with q as (select array(select w from regexp_split_to_table(translate(lower(coalesce(p_texto, '')), 'áéíóúüñ', 'aeiouun'), '\s+') w where w <> '') p),
  t as (select s.*, m.principio, m.concentracion, m.forma, m.atc,
               translate(lower(s.nombre || ' ' || coalesce(m.principio, '') || ' ' || coalesce(m.producto, '') || ' ' || s.codigo || ' ' || coalesce(s.barras, '')), 'áéíóúüñ', 'aeiouun') tx
        from med_stock_bod_() s left join med_codigos m on m.codigo = s.codigo),
  r as (select t.* from t, q
        where es_personal() and cardinality(q.p) > 0 and length(array_to_string(q.p, '')) > 2
          and not exists (select 1 from unnest(q.p) w where position(w in t.tx) = 0)
        order by (t.existen >= 1) desc, coalesce(t.vence < ttp_hoy() + 90, false) desc, case when t.vence < ttp_hoy() + 90 then t.vence end,
                 exists (select 1 from unnest(q.p) w where t.tx ~ ('(^|[^a-z0-9])' || regexp_replace(w, '[^a-z0-9]', '', 'g'))) desc, t.nombre
        limit 60)
  select r.codigo, r.nombre, r.laboratorio, floor(r.existen), case when r.existen >= 1 then med_stock_bod_txt_(r.codigo) end, r.vence,
         (r.vence - ttp_hoy())::int, least(r.pronto, r.existen), r.principio, r.concentracion, r.forma, r.atc
  from r
$f$;

-- Alternativas que SÍ hay. Por código (lo que manejamos y está en 0) o por texto (vademécum o escrito a mano).
-- nivel: MISMA = mismo principio, concentración y forma (otra marca/laboratorio) · MOLECULA = mismo principio, otra concentración o forma
--        GRUPO = mismo grupo ATC (otra molécula: decide el médico)
create or replace function ami360.med_alternativas(p_codigo text, p_texto text default null)
returns table(codigo text, nombre text, laboratorio text, existen numeric, bodegas text, vence date, nivel text,
              principio text, concentracion text, forma text, atc text)
language plpgsql stable security definer set search_path to 'ami360' as $f$
declare v_porcod boolean := false; v_combo boolean := false; v_atc text; v_conc text := ''; v_forma text := ''; v_pw text; v_txt text; v_cod text := split_part(coalesce(p_codigo, ''), '#', 1);
begin
  if not es_personal() then return; end if;
  v_txt := translate(lower(coalesce(p_texto, '')), 'áéíóúüñ', 'aeiouun');
  if v_cod <> '' then
    select nullif(m.atc, ''), conc_(m.concentracion), med_forma_clase_(coalesce(m.forma, '') || ' ' || coalesce(m.producto, '')),
           (select w from regexp_split_to_table(translate(lower(coalesce(m.principio, '')), 'áéíóúüñ', 'aeiouun'), '[^a-z]+') with ordinality x(w, n)
             where length(w) >= 4 and w !~ '^(hidroxido|cloruro|sulfato|acido|sodio|sodico|potasio|potasico|clorhidrato|diclorhidrato|citrato|fosfato|carbonato|oxido|maleato|besilato|furoato|propionato|acetato|trihidrato|monohidrato|calcio|magnesio|equivalente|base|complejo)$' order by n limit 1)
      into v_atc, v_conc, v_forma, v_pw from med_codigos m where m.codigo = v_cod;
    v_porcod := v_atc is not null;
    select coalesce(m.principio, '') ~ '\+' into v_combo from med_codigos m where m.codigo = v_cod;
    if v_txt = '' then select translate(lower(max(s.nombre)), 'áéíóúüñ', 'aeiouun') into v_txt from farm_stock s where s.codigo = v_cod; end if;
  end if;
  if v_pw is null and v_txt <> '' then
    select w into v_pw from regexp_split_to_table(v_txt, '[^a-z]+') with ordinality x(w, n)
     where length(w) >= 4 and w !~ '^(tableta|tabletas|capsula|capsulas|jarabe|suspension|solucion|crema|gotas|spray|nasal|oral|ampolla|frasco|caja|sobre|unguento|gel|topica|oftalmica|otica|dosis|forte|plus|recubierta|liberacion|prolongada|blanda|dura|hidroxido|cloruro|sulfato|acido|sodio|sodico|potasio|potasico|clorhidrato|diclorhidrato|citrato|fosfato|carbonato|oxido|maleato|besilato|furoato|propionato|acetato|trihidrato|monohidrato|calcio|magnesio|equivalente|base|complejo)$'
     order by n limit 1;
  end if;
  if coalesce(v_conc, '') = '' then v_conc := conc_(v_txt); end if;
  if not v_porcod then v_combo := v_txt ~ '\+'; end if;
  if coalesce(v_forma, '') = '' then v_forma := med_forma_clase_(v_txt); end if;
  if v_atc is null and v_pw is not null then
    select m.atc into v_atc from med_codigos m
     where coalesce(m.atc, '') <> '' and translate(lower(m.principio), 'áéíóúüñ', 'aeiouun') ~ ('^' || v_pw)
     group by m.atc order by bool_or(m.principio !~ '\+') desc, count(*) desc, m.atc limit 1;
  end if;
  if v_pw is null and v_atc is null then return; end if;
  return query
  with s as (select st.*, m.principio pr, m.concentracion co, m.forma fo, nullif(m.atc, '') at,
                    translate(lower(coalesce(m.principio, '') || ' ' || st.nombre), 'áéíóúüñ', 'aeiouun') tx
             from med_stock_bod_() st left join med_codigos m on m.codigo = st.codigo
             where st.existen >= 1 and st.codigo <> v_cod),
  c as (select s.*,
               (case when v_porcod and s.at is not null then s.at = v_atc else v_pw is not null and s.tx ~ ('(^|[^a-z])' || v_pw) end)
                 and (coalesce(v_combo, false) or coalesce(s.pr, s.nombre) !~ '\+') misma_mol,
               (v_conc = '' or string_to_array(v_conc, ',') <@ string_to_array(conc_(coalesce(s.co, '')) || ',' || conc_(s.nombre), ',')) misma_conc,
               (v_forma = '' or med_forma_clase_(coalesce(s.fo, '') || ' ' || s.nombre) = v_forma) misma_forma
        from s)
  select c.codigo, c.nombre, c.laboratorio, floor(c.existen), med_stock_bod_txt_(c.codigo), c.vence,
         case when c.misma_mol and c.misma_conc and c.misma_forma then 'MISMA' when c.misma_mol then 'MOLECULA' else 'GRUPO' end,
         c.pr, c.co, c.fo, c.at
  from c
  where c.misma_mol or (v_atc is not null and length(v_atc) >= 5 and left(c.at, 5) = left(v_atc, 5))
  order by case when c.misma_mol and c.misma_conc and c.misma_forma then 1 when c.misma_mol then 2 else 3 end, c.misma_conc desc, c.misma_forma desc, c.vence nulls last, c.nombre
  limit 20;
end $f$;

-- Indicador para compras (solo gerencia): qué formularon por fuera y cuándo cambiaron a una alternativa
create or replace function ami360.med_formula_indicador(p_dias integer default 30)
returns table(tipo text, pedido text, veces bigint, escogido text, ultimo date, medicos text)
language sql stable security definer set search_path to 'ami360' as $f$
  with f as (
    select h.firmada_en::date dia, h.profesional med, x
      from historias h, jsonb_array_elements(case when jsonb_typeof(h.contenido -> 'formula') = 'array' then h.contenido -> 'formula' else '[]'::jsonb end) x
     where h.firmada_en >= now() - make_interval(days => greatest(1, coalesce(p_dias, 30)))
    union all
    select f.creado::date, f.profesional, x
      from hc_formulas f, jsonb_array_elements(case when jsonb_typeof(f.items) = 'array' then f.items else '[]'::jsonb end) x
     where f.creado >= now() - make_interval(days => greatest(1, coalesce(p_dias, 30)))),
  e as (
    select 'EXTERNA'::text tipo, upper(trim(x ->> 'medicamento')) pedido, null::text escogido, dia, med from f
     where coalesce(x ->> 'externo', '') in ('1', 'true') and trim(coalesce(x ->> 'medicamento', '')) <> ''
    union all
    select 'ALTERNATIVA', upper(trim(x ->> 'alt_de')), x ->> 'medicamento', dia, med from f
     where trim(coalesce(x ->> 'alt_de', '')) <> '')
  select e.tipo, e.pedido, count(*), string_agg(distinct e.escogido, ' · '), max(e.dia), string_agg(distinct e.med, ', ')
    from e where es_gerencia() group by e.tipo, e.pedido order by count(*) desc, max(e.dia) desc
$f$;

revoke all on function ami360.med_stock_bod_() from public, anon;
grant execute on function ami360.med_forma_clase_(text) to authenticated;
revoke all on function ami360.med_stock_bod_txt_(text) from public, anon;
revoke all on function ami360.med_formula_hc(text) from public, anon;
revoke all on function ami360.med_alternativas(text, text) from public, anon;
revoke all on function ami360.med_formula_indicador(integer) from public, anon;
grant execute on function ami360.med_formula_hc(text) to authenticated;
grant execute on function ami360.med_alternativas(text, text) to authenticated;
grant execute on function ami360.med_formula_indicador(integer) to authenticated;
grant execute on function ami360.med_stock_bod_() to authenticated;
grant execute on function ami360.med_stock_bod_txt_(text) to authenticated;

-- v382 · respaldo de funciones antes de cambiarlas (tabla con RLS, sin políticas: solo la ve el dueño)
create table if not exists ami360.respaldo_funciones_(id bigserial primary key, funcion text not null, definicion text not null, motivo text, creado timestamptz default now());
alter table ami360.respaldo_funciones_ enable row level security;
insert into ami360.respaldo_funciones_(funcion, definicion, motivo) values ('ami360.envio_datos(bigint)', pg_get_functiondef('ami360.envio_datos(bigint)'::regprocedure), 'v382 antes de agregar externo a la fórmula');
-- envio_datos: la fórmula lleva «externo» y «alt_de» para que la farmacia no facture lo que se compra por fuera
do $d$ declare d text := pg_get_functiondef('ami360.envio_datos(bigint)'::regprocedure); n text; begin
  n := replace(d, $q$'posologia', x->>'posologia'))$q$, $q$'posologia', x->>'posologia', 'externo', x->>'externo', 'alt_de', x->>'alt_de'))$q$);
  if n = d then raise exception 'no encontré el texto'; end if; execute n; end $d$;
