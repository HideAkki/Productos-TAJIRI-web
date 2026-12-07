-- Run only after deploying the worker and creating Vault secrets (see INSTAGRAM-59.md).
create extension if not exists pg_cron;
create extension if not exists pg_net;
-- A scoped random worker secret, not a service-role key, is placed in pg_net queue.
select cron.schedule('tajiri-instagram-sync','15 * * * *',$job$
 select net.http_post(
 url:=(select decrypted_secret from vault.decrypted_secrets where name='tajiri_ig_project_url')||'/functions/v1/instagram-sync',
 headers:=jsonb_build_object('Content-Type','application/json','x-tajiri-cron',(select decrypted_secret from vault.decrypted_secrets where name='tajiri_ig_cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=90000
 );
$job$);
-- Disable: select cron.unschedule('tajiri-instagram-sync');
