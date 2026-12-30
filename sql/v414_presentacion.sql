-- v414 · 30 dic 2026 · Edwin: en AMI SALUD (bodegas 009/010/011) los precios se ven y se escriben POR PRESENTACIÓN (caja);
-- al facturar se escoge caja o unidad. Por dentro farm_stock sigue guardando el precio por unidad de venta
-- (kardex, página, Mercado Libre y portales no cambian). Esta tabla dice qué productos se manejan por presentación.
create table if not exists ami360.farm_presentacion (
  codigo text primary key,
  ux int not null check (ux >= 1),
  presentacion text not null default 'CAJA',
  puesto_por text,
  puesto_en timestamptz not null default now()
);
alter table ami360.farm_presentacion enable row level security;
revoke all on ami360.farm_presentacion from anon, authenticated;

create or replace function ami360.farm_pres(p_codigos text[]) returns jsonb
language plpgsql stable security definer set search_path to 'ami360' as $f$
begin
  if not ami360.es_personal() then raise exception 'Solo personal'; end if;
  return coalesce((select jsonb_object_agg(codigo, jsonb_build_object('ux', ux, 'pres', presentacion)) from ami360.farm_presentacion where codigo = any(p_codigos)), '{}'::jsonb);
end $f$;
revoke all on function ami360.farm_pres(text[]) from public, anon;
grant execute on function ami360.farm_pres(text[]) to authenticated;

create or replace function ami360.farm_pres_poner(p_codigo text, p_ux int, p_pres text default 'CAJA') returns jsonb
language plpgsql security definer set search_path to 'ami360' as $f$
begin
  if not ami360.es_gerencia() then raise exception 'Solo gerencia'; end if;
  if coalesce(p_ux, 0) < 2 then
    delete from ami360.farm_presentacion where codigo = p_codigo;
    return jsonb_build_object('codigo', p_codigo, 'ux', 1);
  end if;
  insert into ami360.farm_presentacion(codigo, ux, presentacion, puesto_por)
    values (p_codigo, p_ux, upper(coalesce(nullif(trim(p_pres), ''), 'CAJA')), coalesce(auth.jwt() ->> 'email', 'gerencia'))
    on conflict (codigo) do update set ux = excluded.ux, presentacion = excluded.presentacion, puesto_por = excluded.puesto_por, puesto_en = now();
  return jsonb_build_object('codigo', p_codigo, 'ux', p_ux);
end $f$;
revoke all on function ami360.farm_pres_poner(text, int, text) from public, anon;
grant execute on function ami360.farm_pres_poner(text, int, text) to authenticated;

insert into ami360.farm_presentacion(codigo, ux, presentacion, puesto_por) values ('02400015', 35, 'CAJA', 'Edwin 30-dic') on conflict (codigo) do nothing;
