-- Run after Vault secrets and worker deployment. Returns only a request ID.
select net.http_post(
 url:=(select decrypted_secret from vault.decrypted_secrets where name='tajiri_ig_project_url')||'/functions/v1/instagram-sync',
 headers:=jsonb_build_object('Content-Type','application/json','x-tajiri-cron',(select decrypted_secret from vault.decrypted_secrets where name='tajiri_ig_cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=90000
);
-- Run separately after the HTTP request has finished:
-- select status,last_attempt,last_sync,last_renewal,expires_at,error_code,jsonb_array_length(posts) as count from public.tajiri_instagram_state;
