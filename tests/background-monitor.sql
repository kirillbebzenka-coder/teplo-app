-- Run as project administrator; all fixture and outbox changes roll back.
begin;
do $$
declare jid uuid; aid bigint; queued integer; owner_id uuid; shop_id uuid; slot_id uuid;
begin
 if exists(select 1 from public.teplo_pilot_jobs where status in ('new','assigned','accepted','picked_up')) then
  raise exception 'Use an isolated test project or wait until no active fixtures remain';
 end if;
 -- Create a disposable venue request, never reopen a completed user delivery.
 select p.id into owner_id from public.profiles p join auth.users u on u.id=p.id where p.role='admin' and u.email_confirmed_at is not null limit 1;
 select id into shop_id from public.shops where name='TEPLO TEST · Шаурма та перекуси' and is_active;
 if owner_id is null or shop_id is null then raise exception 'Requires verified admin and partner fixture';end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 insert into public.teplo_pilot_slots(slot_start,slot_end,capacity,is_open) values(now(),now()+interval '3 hours',1,true) returning id into slot_id;
 jid:=public.teplo_create_pilot_job(shop_id,'Тест моніторингу','0000000000','Теплодар, тестова вулиця, 1','Ізольована перевірка × 1',20,gen_random_uuid(),slot_id);
 update public.teplo_pilot_jobs set status='new',slot_id=null,courier_id=null,
 created_at=now()-interval '10 minutes',updated_at=now()-interval '10 minutes' where id=jid;
 queued:=teplo_private.check_delivery_delays();
 if queued<>1 then raise exception 'Expected one alert, got %',queued;end if;
 if teplo_private.check_delivery_delays()<>0 then raise exception 'Duplicate alert';end if;
 select id into aid from teplo_private.delay_alerts where job_id=jid and closed_at is null;
 update teplo_private.delay_alerts set requested_at=now()-interval '6 minutes' where id=aid;
 if teplo_private.check_delivery_delays()<>1 then raise exception 'Missing retry';end if;
 update teplo_private.delay_alerts set attempts=3,requested_at=now()-interval '6 minutes' where id=aid;
 if teplo_private.check_delivery_delays()<>0 then raise exception 'Retry cap exceeded';end if;
 update public.teplo_pilot_jobs set status='delivered' where id=jid;
 perform teplo_private.check_delivery_delays();
 if exists(select 1 from teplo_private.delay_alerts where id=aid and closed_at is null) then raise exception 'Completed job still monitored';end if;
 if has_function_privilege('anon','teplo_private.check_delivery_delays()','execute')
 or has_function_privilege('authenticated','teplo_private.check_delivery_delays()','execute') then raise exception 'Private function exposed';end if;
end $$;
rollback;
