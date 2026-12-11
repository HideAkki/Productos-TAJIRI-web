-- Run on the test project after configuring Vault and the public sandbox URL.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('tajiri-suscripciones-pruebas','*/15 * * * *',$job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='tajiri_store_test_url') || '/api/suscripciones/renovar',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name='tajiri_store_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 90000
  );
$job$);
