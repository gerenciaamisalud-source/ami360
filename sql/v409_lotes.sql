-- v409 · 30 dic 2026 · Edwin: en el panel de recepción, al frente de cada existencia, sus lotes y vencimientos (lista si son varios) para verificarlos; gerencia puede corregir lote/vencimiento (queda en inv_lote_cambios)
create or replace function ami360.tatama_panel_lotes(p_codigo text) returns jsonb
language plpgsql stable security definer set search_path to 'ami360' as $f$
declare r jsonb;
begin
  if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into r from (
    select k, jsonb_agg(jsonb_build_object('src', src, 'id', id, 'lote', lote, 'fv', fvence, 'cant', cant) order by fvence nulls last, lote) v from (
      select ltrim(s.bodega, '0') as kb, lpad(ltrim(s.bodega, '0'), 3, '0') as k, 'F' as src, s.id, s.lote, s.fvence, s.existen as cant
        from ami360.farm_stock s where s.codigo = p_codigo and ltrim(s.bodega, '0') in ('9', '10', '11') and coalesce(s.existen, 0) > 0
      union all
      select null, case when t.linea = 'INSTITUCIONAL' then 'INSTITUCIONAL' else 'COMERCIAL' end, 'T', t.id, t.lote, t.fvence, t.cant
        from ami360.tatama_stock t where t.codigo = p_codigo and t.ubic = '013' and coalesce(t.cant, 0) > 0
    ) x group by k
  ) y;
  return r;
end $f$;
revoke all on function ami360.tatama_panel_lotes(text) from public, anon;
grant execute on function ami360.tatama_panel_lotes(text) to authenticated;

create or replace function ami360.inv_lote_editar(p_src text, p_id bigint, p_lote text, p_fvence date, p_nota text default null) returns jsonb
language plpgsql security definer set search_path to 'ami360' as $f$
declare la text; fa date; c text; b text;
begin
  if not ami360.es_gerencia() then raise exception 'Solo gerencia corrige lotes y vencimientos'; end if;
  if coalesce(trim(p_lote), '') = '' or p_fvence is null then raise exception 'Escriba el lote y la fecha de vencimiento'; end if;
  if p_src = 'F' then
    select lote, fvence, codigo, bodega into la, fa, c, b from ami360.farm_stock where id = p_id for update;
    if not found then raise exception 'No encontré ese lote'; end if;
    update ami360.farm_stock set lote = trim(p_lote), fvence = p_fvence where id = p_id;
  elsif p_src = 'T' then
    select lote, fvence, codigo, '013 ' || coalesce(linea, '') into la, fa, c, b from ami360.tatama_stock where id = p_id for update;
    if not found then raise exception 'No encontré ese lote'; end if;
    update ami360.tatama_stock set lote = trim(p_lote), fvence = p_fvence where id = p_id;
  else raise exception 'Origen no válido'; end if;
  insert into ami360.inv_lote_cambios(src, stock_id, codigo, bodega, lote_antes, lote_nuevo, fv_antes, fv_nuevo, nota, por, por_auth)
    values (p_src, p_id, c, b, la, trim(p_lote), fa, p_fvence, p_nota, ami360.mi_nombre_(), auth.uid());
  return jsonb_build_object('ok', true, 'codigo', c, 'bodega', b);
end $f$;
revoke all on function ami360.inv_lote_editar(text, bigint, text, date, text) from public, anon;
grant execute on function ami360.inv_lote_editar(text, bigint, text, date, text) to authenticated;
