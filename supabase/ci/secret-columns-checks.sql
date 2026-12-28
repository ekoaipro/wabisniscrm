DO $$
DECLARE
  secret RECORD;
  sample RECORD;
BEGIN
  FOR secret IN
    SELECT * FROM (VALUES
      ('whatsapp_config', 'access_token'),
      ('whatsapp_config', 'verify_token'),
      ('whatsapp_config', 'app_secret_binding'),
      ('ai_configs', 'api_key'),
      ('ai_configs', 'embeddings_api_key'),
      ('webhook_endpoints', 'secret')
    ) AS s(tbl, col)
  LOOP
    IF has_column_privilege('authenticated', ('public.' || secret.tbl)::regclass, secret.col, 'SELECT') THEN
      RAISE EXCEPTION 'authenticated can read the encrypted column %.%', secret.tbl, secret.col;
    END IF;
  END LOOP;

  FOR sample IN
    SELECT * FROM (VALUES
      ('whatsapp_config', 'status'),
      ('ai_configs', 'is_active'),
      ('webhook_endpoints', 'url')
    ) AS s(tbl, col)
  LOOP
    IF NOT has_column_privilege('authenticated', ('public.' || sample.tbl)::regclass, sample.col, 'SELECT') THEN
      RAISE EXCEPTION 'authenticated lost read access to the non-secret column %.%', sample.tbl, sample.col;
    END IF;
  END LOOP;

  IF has_table_privilege('authenticated', 'public.ai_configs', 'INSERT')
     OR has_table_privilege('authenticated', 'public.ai_configs', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated can still write ai_configs directly, so a pasted ciphertext could be decrypted';
  END IF;

  IF has_table_privilege('authenticated', 'public.webhook_endpoints', 'INSERT')
     OR has_table_privilege('authenticated', 'public.webhook_endpoints', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated can still write webhook_endpoints directly, so a pasted ciphertext could be decrypted';
  END IF;
END
$$;

BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('c0000000-0000-4000-8000-000000000031', 'secrets-owner@ci.test');

SELECT set_config(
  'ci.account',
  (SELECT account_id::TEXT FROM public.profiles WHERE user_id = 'c0000000-0000-4000-8000-000000000031'),
  true
);

INSERT INTO public.whatsapp_config (account_id, user_id, phone_number_id, waba_id, access_token, verify_token, status)
VALUES (
  current_setting('ci.account')::UUID,
  'c0000000-0000-4000-8000-000000000031',
  '100000000000001', '200000000000001',
  'v1:aa:bb:cc', 'v1:dd:ee:ff', 'connected'
);

INSERT INTO public.ai_configs (account_id, created_by, provider, model, api_key)
VALUES (
  current_setting('ci.account')::UUID,
  'c0000000-0000-4000-8000-000000000031',
  'openai', 'gpt-4o', 'v1:jj:kk:ll'
);

CREATE FUNCTION pg_temp.act_as(p_user_id TEXT) RETURNS VOID
LANGUAGE sql
AS $$
  SELECT set_config('request.jwt.claims', json_build_object('sub', p_user_id, 'role', 'authenticated')::TEXT, true),
         set_config('role', 'authenticated', true);
$$;

DO $$
DECLARE
  v_account UUID := current_setting('ci.account')::UUID;
  v_owner UUID := 'c0000000-0000-4000-8000-000000000031';
  v_leak TEXT;
BEGIN
  PERFORM pg_temp.act_as(v_owner::TEXT);

  BEGIN
    SELECT access_token INTO v_leak FROM public.whatsapp_config WHERE account_id = v_account;
    RAISE EXCEPTION 'a member read the WhatsApp access token';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    SELECT api_key INTO v_leak FROM public.ai_configs WHERE account_id = v_account;
    RAISE EXCEPTION 'a member read the AI api_key';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  IF (SELECT status FROM public.whatsapp_config WHERE account_id = v_account) <> 'connected' THEN
    RAISE EXCEPTION 'a member can no longer read the non-secret WhatsApp status';
  END IF;

  BEGIN
    UPDATE public.ai_configs SET api_key = 'v1:pasted:from:another:tenant' WHERE account_id = v_account;
    RAISE EXCEPTION 'a member planted ciphertext in ai_configs.api_key';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.ai_configs (account_id, created_by, provider, model, api_key)
    VALUES (v_account, v_owner, 'openai', 'gpt-4o', 'v1:pasted:from:another:tenant');
    RAISE EXCEPTION 'a member inserted a second ai_configs row with pasted ciphertext';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
       WHEN unique_violation THEN RAISE EXCEPTION 'a member reached the ai_configs insert grant';
  END;

  BEGIN
    INSERT INTO public.webhook_endpoints (account_id, created_by, url, secret, events)
    VALUES (v_account, v_owner, 'https://example.test/hook', 'v1:pasted:from:another:tenant', ARRAY['message.received']);
    RAISE EXCEPTION 'a member planted ciphertext in webhook_endpoints.secret';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

ROLLBACK;

-- Phase 3 first-connection activation: isolated synthetic data, rolled back.
BEGIN;
DO $$
DECLARE
  fn text := 'public.activate_whatsapp_signup_draft(uuid,uuid,uuid,text,text)';
BEGIN
  IF has_function_privilege('authenticated', fn, 'EXECUTE')
     OR has_function_privilege('anon', fn, 'EXECUTE')
     OR NOT has_function_privilege('service_role', fn, 'EXECUTE') THEN
    RAISE EXCEPTION 'signup activation RPC grants are incorrect';
  END IF;
  IF has_table_privilege('authenticated','public.whatsapp_signup_drafts','SELECT')
     OR has_table_privilege('anon','public.whatsapp_signup_drafts','SELECT') THEN
    RAISE EXCEPTION 'signup drafts exposed to browser roles';
  END IF;
END $$;

INSERT INTO auth.users (id,email) VALUES
  ('c0000000-0000-4000-8000-000000000081','signup-first@ci.test'),
  ('c0000000-0000-4000-8000-000000000082','signup-other@ci.test');

SET LOCAL ROLE service_role;
DO $$
DECLARE
  u uuid := 'c0000000-0000-4000-8000-000000000081';
  u2 uuid := 'c0000000-0000-4000-8000-000000000082';
  a uuid;
  a2 uuid;
  d uuid;
  d2 uuid;
  d3 uuid;
  cfg uuid;
BEGIN
  SELECT account_id INTO a FROM public.profiles WHERE user_id=u;
  SELECT account_id INTO a2 FROM public.profiles WHERE user_id=u2;
  INSERT INTO public.whatsapp_signup_drafts(account_id,user_id,state,mode,phone_number_id,waba_id,encrypted_access_token,expires_at)
  VALUES(a,u,'verified','coexistence','100000000000081','200000000000081','test-cipher',now()+interval '30 minutes') RETURNING id INTO d;

  BEGIN
    PERFORM public.activate_whatsapp_signup_draft(d,a,u2,'test-cipher','verify-cipher');
    RAISE EXCEPTION 'cross-account activation allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN
    PERFORM public.activate_whatsapp_signup_draft(d,a,u,'wrong-cipher','verify-cipher');
    RAISE EXCEPTION 'changed token was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;

  cfg := public.activate_whatsapp_signup_draft(d,a,u,'test-cipher','verify-cipher');
  IF NOT EXISTS (SELECT 1 FROM public.whatsapp_config WHERE id=cfg AND account_id=a AND access_token='test-cipher' AND registered_at IS NULL)
     OR NOT EXISTS (SELECT 1 FROM public.whatsapp_signup_drafts WHERE id=d AND state='consumed' AND encrypted_access_token IS NULL) THEN
    RAISE EXCEPTION 'activation did not atomically insert and consume';
  END IF;

  BEGIN
    PERFORM public.activate_whatsapp_signup_draft(d,a,u,'test-cipher','verify-cipher');
    RAISE EXCEPTION 'draft replay allowed';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;

  INSERT INTO public.whatsapp_signup_drafts(account_id,user_id,state,mode,phone_number_id,waba_id,encrypted_access_token,expires_at)
  VALUES(a,u,'verified','cloud','100000000000082','200000000000082','replacement',now()+interval '30 minutes') RETURNING id INTO d2;
  BEGIN
    PERFORM public.activate_whatsapp_signup_draft(d2,a,u,'replacement','verify-cipher');
    RAISE EXCEPTION 'existing account configuration overwritten';
  EXCEPTION WHEN unique_violation THEN NULL; END;

  INSERT INTO public.whatsapp_signup_drafts(account_id,user_id,state,mode,phone_number_id,waba_id,encrypted_access_token,expires_at)
  VALUES(a2,u2,'verified','cloud','100000000000083','200000000000081','other',now()+interval '30 minutes') RETURNING id INTO d3;
  BEGIN
    PERFORM public.activate_whatsapp_signup_draft(d3,a2,u2,'other','verify-cipher');
    RAISE EXCEPTION 'shared WABA activation allowed';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM public.whatsapp_config WHERE id=cfg AND access_token='test-cipher') THEN
    RAISE EXCEPTION 'original configuration changed';
  END IF;
END $$;
RESET ROLE;
ROLLBACK;

-- Coexistence mobile echoes: fake fixtures, no external services, rollback.
BEGIN;
DO $$
DECLARE
  fn text := 'public.persist_coexistence_text_echo(uuid,uuid,text,text,uuid,text,text,timestamptz)';
BEGIN
  IF has_function_privilege('authenticated',fn,'EXECUTE')
     OR has_function_privilege('anon',fn,'EXECUTE')
     OR NOT has_function_privilege('service_role',fn,'EXECUTE') THEN
    RAISE EXCEPTION 'mobile echo RPC privileges incorrect';
  END IF;
END $$;
INSERT INTO auth.users(id,email) VALUES
  ('c0000000-0000-4000-8000-000000000091','mobile-echo@ci.test'),
  ('c0000000-0000-4000-8000-000000000092','mobile-other@ci.test');
SET LOCAL ROLE service_role;
DO $$
DECLARE
  u uuid := 'c0000000-0000-4000-8000-000000000091';
  u2 uuid := 'c0000000-0000-4000-8000-000000000092';
  a uuid;
  a2 uuid;
  cfg uuid;
  ct uuid;
  ct2 uuid;
  conv uuid;
  conv2 uuid;
  t timestamptz := now() - interval '1 minute';
BEGIN
  SELECT account_id INTO a FROM public.profiles WHERE user_id=u;
  SELECT account_id INTO a2 FROM public.profiles WHERE user_id=u2;
  INSERT INTO public.whatsapp_config(account_id,user_id,phone_number_id,waba_id,access_token,status)
  VALUES(a,u,'100091','200091','test-cipher','connected') RETURNING id INTO cfg;
  INSERT INTO public.contacts(account_id,user_id,phone,name) VALUES(a,u,'15550000091','Test') RETURNING id INTO ct;
  INSERT INTO public.contacts(account_id,user_id,phone,name) VALUES(a2,u2,'15550000092','Other') RETURNING id INTO ct2;
  INSERT INTO public.conversations(account_id,user_id,contact_id,unread_count,status)
  VALUES(a,u,ct,3,'closed') RETURNING id INTO conv;
  INSERT INTO public.conversations(account_id,user_id,contact_id)
  VALUES(a2,u2,ct2) RETURNING id INTO conv2;

  IF public.persist_coexistence_text_echo(a,cfg,'100091','200091',conv2,'wamid.BAD','bad',t)
    OR public.persist_coexistence_text_echo(a,cfg,'100091','wrong',conv,'wamid.BAD','bad',t) THEN
    RAISE EXCEPTION 'cross-account or wrong-WABA echo accepted';
  END IF;
  IF NOT public.persist_coexistence_text_echo(a,cfg,'100091','200091',conv,'wamid.NEW','New',t)
     OR public.persist_coexistence_text_echo(a,cfg,'100091','200091',conv,'wamid.NEW','Duplicate',t) THEN
    RAISE EXCEPTION 'echo insert/dedup failure';
  END IF;
  IF NOT public.persist_coexistence_text_echo(a,cfg,'100091','200091',conv,'wamid.OLD','Old',t-interval '1 minute') THEN
    RAISE EXCEPTION 'late unique echo was not stored';
  END IF;
  IF (SELECT count(*) FROM public.messages WHERE conversation_id=conv AND mobile_echo AND sender_type='agent' AND sender_id IS NULL) <> 2
    OR NOT EXISTS(SELECT 1 FROM public.conversations WHERE id=conv AND last_message_text='New' AND unread_count=3 AND status='closed') THEN
    RAISE EXCEPTION 'duplicate, late preview or unread/status regression';
  END IF;
END $$;
RESET ROLE;
ROLLBACK;

-- Mobile media references: synthetic fixture, no live media calls or writes.
BEGIN;
DO $$
DECLARE
  fn text := 'public.persist_coexistence_media_echo(uuid,uuid,text,text,uuid,text,text,text,text,text,timestamptz)';
BEGIN
  IF has_function_privilege('authenticated',fn,'EXECUTE')
     OR has_function_privilege('anon',fn,'EXECUTE')
     OR NOT has_function_privilege('service_role',fn,'EXECUTE') THEN
    RAISE EXCEPTION 'media echo RPC privileges incorrect';
  END IF;
END $$;
INSERT INTO auth.users(id,email) VALUES
  ('c0000000-0000-4000-8000-000000000093','mobile-media@ci.test');
SET LOCAL ROLE service_role;
DO $$
DECLARE
  u uuid := 'c0000000-0000-4000-8000-000000000093';
  a uuid;
  cfg uuid;
  ct uuid;
  conv uuid;
  t timestamptz := now() - interval '1 minute';
BEGIN
  SELECT account_id INTO a FROM public.profiles WHERE user_id=u;
  INSERT INTO public.whatsapp_config(account_id,user_id,phone_number_id,waba_id,access_token,status)
  VALUES(a,u,'100093','200093','test-cipher','connected') RETURNING id INTO cfg;
  INSERT INTO public.contacts(account_id,user_id,phone,name) VALUES(a,u,'15550000093','Test') RETURNING id INTO ct;
  INSERT INTO public.conversations(account_id,user_id,contact_id,unread_count,status)
  VALUES(a,u,ct,4,'closed') RETURNING id INTO conv;
  IF public.persist_coexistence_media_echo(a,cfg,'100093','200093',conv,'wamid.BAD','image',null,'https://example.invalid','image/jpeg',t)
    OR public.persist_coexistence_media_echo(a,cfg,'100093','wrong',conv,'wamid.BAD','image',null,'42','image/jpeg',t)
    OR public.persist_coexistence_media_echo(a,cfg,'100093','200093',conv,'wamid.BAD','image',null,'42','application/pdf',t) THEN
    RAISE EXCEPTION 'invalid media reference accepted';
  END IF;
  IF NOT public.persist_coexistence_media_echo(a,cfg,'100093','200093',conv,'wamid.MEDIA','image',null,'42','image/jpeg',t)
    OR public.persist_coexistence_media_echo(a,cfg,'100093','200093',conv,'wamid.MEDIA','image','Dup','43','image/jpeg',t) THEN
    RAISE EXCEPTION 'media echo insert/dedup failure';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.messages WHERE conversation_id=conv AND mobile_echo AND media_url='/api/whatsapp/media/42' AND sender_id IS NULL)
    OR NOT EXISTS(SELECT 1 FROM public.conversations WHERE id=conv AND last_message_text='[image]' AND unread_count=4 AND status='closed') THEN
    RAISE EXCEPTION 'media echo reference or summary incorrect';
  END IF;
END $$;
RESET ROLE;
ROLLBACK;

-- Staged history/contact import: no existing CRM rows touched; rollback.
BEGIN;
DO $$
DECLARE
  fn text := 'public.stage_coexistence_import_batch(uuid,uuid,text,text,uuid,text,integer,boolean,jsonb)';
BEGIN
  IF has_function_privilege('authenticated',fn,'EXECUTE') OR has_function_privilege('anon',fn,'EXECUTE')
     OR NOT has_function_privilege('service_role',fn,'EXECUTE')
     OR has_table_privilege('authenticated','public.coexistence_import_items','SELECT')
     OR has_table_privilege('anon','public.coexistence_import_sessions','SELECT') THEN
    RAISE EXCEPTION 'import staging grants incorrect';
  END IF;
END $$;
INSERT INTO auth.users(id,email) VALUES ('c0000000-0000-4000-8000-000000000094','coex-import@ci.test');
SET LOCAL ROLE service_role;
DO $$
DECLARE
  u uuid := 'c0000000-0000-4000-8000-000000000094';
  a uuid;
  cfg uuid;
  sess uuid;
  items jsonb := jsonb_build_array(jsonb_build_object('item_key',repeat('a',64),'encrypted_payload','fake-cipher','source_at',now()));
BEGIN
  SELECT account_id INTO a FROM public.profiles WHERE user_id=u;
  INSERT INTO public.whatsapp_config(account_id,user_id,phone_number_id,waba_id,access_token,status)
  VALUES(a,u,'100094','200094','test-cipher','connected') RETURNING id INTO cfg;
  INSERT INTO public.coexistence_import_sessions(account_id,config_id,phone_number_id,waba_id,requested_by,allow_history)
  VALUES(a,cfg,'100094','200094',u,true) RETURNING id INTO sess;
  IF public.stage_coexistence_import_batch(a,cfg,'100094','wrong',sess,'history',42,false,items)
    OR public.stage_coexistence_import_batch(a,cfg,'100094','200094',sess,'contact',null,false,items) THEN
    RAISE EXCEPTION 'staging accepted wrong WABA or unapproved category';
  END IF;
  IF NOT public.stage_coexistence_import_batch(a,cfg,'100094','200094',sess,'history',42,false,items)
    OR NOT public.stage_coexistence_import_batch(a,cfg,'100094','200094',sess,'history',10,false,items) THEN
    RAISE EXCEPTION 'staging/replay failed';
  END IF;
  IF (SELECT count(*) FROM public.coexistence_import_items WHERE session_id=sess)<>1
    OR NOT EXISTS(SELECT 1 FROM public.coexistence_import_sessions WHERE id=sess AND reported_progress=42)
    OR EXISTS(SELECT 1 FROM public.contacts WHERE account_id=a)
    OR EXISTS(SELECT 1 FROM public.conversations WHERE account_id=a) THEN
    RAISE EXCEPTION 'duplicate, progress regression, or live CRM mutation';
  END IF;
  IF NOT public.stage_coexistence_import_batch(a,cfg,'100094','200094',sess,'history',null,true,'[]'::jsonb)
    OR public.stage_coexistence_import_batch(a,cfg,'100094','200094',sess,'history',99,false,items) THEN
    RAISE EXCEPTION 'declined consent did not stop staging';
  END IF;
END $$;
RESET ROLE;
ROLLBACK;

-- Review uses a separate archive and insert-only contact reconciliation.
BEGIN;
DO $$
DECLARE fn text:='public.review_coexistence_import_item(uuid,uuid,uuid,text,text,text,text,text,text,text[])';
BEGIN
  IF has_function_privilege('authenticated',fn,'EXECUTE') OR has_function_privilege('anon',fn,'EXECUTE')
    OR NOT has_function_privilege('service_role',fn,'EXECUTE')
    OR has_table_privilege('authenticated','public.coexistence_history_archive','SELECT')
    OR has_table_privilege('anon','public.coexistence_history_archive','SELECT') THEN
    RAISE EXCEPTION 'review grants incorrect';
  END IF;
END $$;
INSERT INTO auth.users(id,email) VALUES
 ('c0000000-0000-4000-8000-000000000095','coex-review@ci.test'),
 ('c0000000-0000-4000-8000-000000000096','coex-review-other@ci.test');
SET LOCAL ROLE service_role;
DO $$
DECLARE
 u uuid:='c0000000-0000-4000-8000-000000000095';
 other_user uuid:='c0000000-0000-4000-8000-000000000096';
 a uuid; cfg uuid; sess uuid; ct uuid; conv uuid;
BEGIN
 SELECT account_id INTO a FROM public.profiles WHERE user_id=u;
 INSERT INTO public.whatsapp_config(account_id,user_id,phone_number_id,waba_id,access_token,status)
 VALUES(a,u,'100095','200095','fake','connected') RETURNING id INTO cfg;
 INSERT INTO public.contacts(account_id,user_id,phone,name) VALUES(a,u,'15550000095','Keep name') RETURNING id INTO ct;
 INSERT INTO public.conversations(account_id,user_id,contact_id,status,unread_count)
 VALUES(a,u,ct,'closed',3) RETURNING id INTO conv;
 INSERT INTO public.coexistence_import_sessions(account_id,config_id,phone_number_id,waba_id,requested_by,allow_history,allow_contacts)
 VALUES(a,cfg,'100095','200095',u,true,true) RETURNING id INTO sess;
 INSERT INTO public.coexistence_import_items(session_id,item_key,kind,encrypted_payload,source_at)
 VALUES(sess,repeat('a',64),'history','fake-h',now()),(sess,repeat('b',64),'contact','fake-c',now()),(sess,repeat('c',64),'contact','fake-new',now());
 IF public.review_coexistence_import_item(a,u,sess,repeat('a',64),'fake-h','history',null,null,null,'{}') <> 'unavailable' THEN
  RAISE EXCEPTION 'open session was approved'; END IF;
 UPDATE public.coexistence_import_sessions SET state='stopped' WHERE id=sess;
 IF public.review_coexistence_import_item(a,other_user,sess,repeat('a',64),'fake-h','history',null,null,null,'{}') <> 'unavailable'
 OR public.review_coexistence_import_item(a,u,sess,repeat('a',64),'wrong','history',null,null,null,'{}') <> 'unavailable' THEN
  RAISE EXCEPTION 'cross-account reviewer or wrong ciphertext accepted'; END IF;
 IF public.review_coexistence_import_item(a,u,sess,repeat('a',64),'fake-h','history',null,null,null,'{}') <> 'archived'
 OR public.review_coexistence_import_item(a,u,sess,repeat('a',64),'fake-h','history',null,null,null,'{}') <> 'archived' THEN
  RAISE EXCEPTION 'archive or replay failed'; END IF;
 IF public.review_coexistence_import_item(a,u,sess,repeat('b',64),'fake-c','contact','15550000095',null,'Do not replace',array['15550000095']) <> 'contact_existing'
 OR public.review_coexistence_import_item(a,u,sess,repeat('c',64),'fake-new','contact','15550000097',null,'New',array['15550000097']) <> 'contact_created' THEN
  RAISE EXCEPTION 'contact import failed'; END IF;
 IF (SELECT count(*) FROM public.coexistence_history_archive WHERE account_id=a)<>1
 OR EXISTS(SELECT 1 FROM public.messages WHERE conversation_id=conv)
 OR NOT EXISTS(SELECT 1 FROM public.conversations WHERE id=conv AND status='closed' AND unread_count=3 AND last_inbound_at IS NULL AND last_reply_at IS NULL)
 OR NOT EXISTS(SELECT 1 FROM public.contacts WHERE id=ct AND name='Keep name')
 OR NOT EXISTS(SELECT 1 FROM public.contacts WHERE account_id=a AND phone='15550000097' AND name='New') THEN
  RAISE EXCEPTION 'live thread mutation, archive duplicate, or contact overwrite'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
