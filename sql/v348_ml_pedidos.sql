-- v348 · Pedidos y etiquetas de Mercado Libre por API (edge function ml-pedidos). Ya aplicado el 28-dic-2026.
create table ami360.bk_pagina_pedidos_20261228api as select * from ami360.pagina_pedidos;  -- respaldo (662 filas)
alter table ami360.bk_pagina_pedidos_20261228api enable row level security;
revoke all on ami360.bk_pagina_pedidos_20261228api from anon, authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ml-etiquetas','ml-etiquetas', false, 5242880, array['application/pdf']) on conflict (id) do nothing;  -- privado, sin políticas
create or replace function ami360.ml_ped_cron_(p_body jsonb default '{"accion":"sincronizar"}'::jsonb)
returns bigint language plpgsql security definer set search_path = ami360, public as $f$
begin
  return net.http_post(
    url := 'https://mxhhkiwnybbdwnabmkbu.supabase.co/functions/v1/ml-pedidos',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-token',(select decrypted_secret from vault.decrypted_secrets where name = 'ami360_cron_token')),
    body := p_body, timeout_milliseconds := 150000);
end $f$;
revoke all on function ami360.ml_ped_cron_(jsonb) from public, anon, authenticated;
-- Cada 5 minutos de 6:00 a. m. a 9:00 p. m. hora Colombia (UTC-5)
select cron.schedule('ami360_ml_pedidos', '*/5 0-1,11-23 * * *', 'select ami360.ml_ped_cron_()');
select cron.schedule('ami360_ml_pedidos_21h', '0 2 * * *', 'select ami360.ml_ped_cron_()');
