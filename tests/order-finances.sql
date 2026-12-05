-- Real RPCs, disposable transaction: all zones, kitchen gate, privacy, snapshots, earnings.
begin;
-- Disposable capacity, including when run near the end of the last pickup window.
insert into public.teplo_pilot_slots(slot_start,slot_end,capacity,is_open) values(now()+interval '1 second',now()+interval '3 hours',30,true);
update teplo_private.demo_venue_acceptance set auto_confirm_enabled=false;
do $test$
declare buyer uuid; rider uuid; oid uuid; jid uuid; req uuid; items jsonb; shop uuid;
 area text; fee numeric; reward numeric; f jsonb; old_orders jsonb; old_jobs jsonb; old_earnings jsonb;
begin
 select coalesce(jsonb_object_agg(id::text,to_jsonb(o)),'{}') into old_orders from public.orders o;
 select coalesce(jsonb_object_agg(id::text,to_jsonb(j)),'{}') into old_jobs from public.teplo_pilot_jobs j;
 select coalesce(jsonb_object_agg(job_id::text,to_jsonb(e)),'{}') into old_earnings from public.teplo_pilot_earnings e;
 select p.id into buyer from public.profiles p join auth.users u on u.id=p.id where u.email_confirmed_at is not null order by (p.role='admin') desc limit 1;
 select p.id into rider from public.profiles p join auth.users u on u.id=p.id
 where p.role='courier' and p.id<>buyer and u.email_confirmed_at is not null
 and exists(select 1 from public.courier_shifts cs where cs.courier_id=p.id and cs.ended_at is null)
 and (select count(*) from public.teplo_pilot_jobs j where j.courier_id=p.id and j.status in ('assigned','accepted','picked_up'))<2 limit 1;
 if buyer is null or rider is null then raise exception 'Requires buyer and courier fixture';end if;
 select jsonb_agg(jsonb_build_object('product_id',p.id,'quantity',1)) into items
 from public.products p join public.shops s on s.id=p.shop_id
 where s.name='TEPLO TEST · Шаурма та перекуси' and p.is_available
 and p.name in ('Шаурма класична','Шаурма із сиром','Подвійна шаурма','Рол з куркою','Сулугуні класичне','Сулугуні з куркою');
 if jsonb_array_length(items)<>6 then raise exception 'Requires six partner dishes';end if;
 foreach area in array array['teplodar','dachi','myrne','shyroka_balka','prom'] loop
  fee:=case area when 'teplodar' then 89 when 'dachi' then 99 else 139 end;
  reward:=case area when 'teplodar' then 65 when 'dachi' then 75 else 115 end;
  req:=gen_random_uuid();
  update public.profiles set role='customer' where id=buyer;
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  set local role authenticated;
  oid:=public.place_teplo_demo_commented_cart(items,'Финансовый тест','0000000000','Тестовая улица','1','','cash_on_delivery',req,area,'Без лука');
  if not exists(select 1 from public.orders where id=oid and subtotal=1070 and delivery_fee=fee and total=1070+fee and courier_reward_uah_snapshot=reward) then raise exception 'Incorrect checkout snapshot for %',area;end if;
  reset role;
  set constraints all immediate;
  if exists(select 1 from public.teplo_pilot_jobs where source_order_id=oid) then raise exception 'Kitchen gate bypassed';end if;
  -- A changed global quote cannot reprice an already submitted order.
  update public.delivery_tariffs set delivery_fee=777 where id=1;
  update public.teplo_pilot_pricing set delivery_fee_uah=777,courier_reward_uah=555 where id=1;
  set local role authenticated;
  if public.place_teplo_demo_commented_cart(items,'Повтор','0000000000','Другая','2','','cash_on_delivery',req,'dachi','Другой комментарий')<>oid then raise exception 'Duplicate checkout';end if;
  reset role;
  update public.profiles set role='dispatcher' where id=buyer;
  for shop in select shop_id from public.teplo_order_venue_tasks where order_id=oid loop
   perform public.teplo_dispatch_phone_confirm(oid,shop,20,'Тест: кухня подтвердила заказ по телефону');
  end loop;
  select id into jid from public.teplo_pilot_jobs where source_order_id=oid;
  if jid is null or not exists(select 1 from public.teplo_pilot_jobs where id=jid and delivery_fee_uah=fee and courier_reward_uah=reward) then raise exception 'Job ignored checkout snapshot for %',area;end if;
  set local role authenticated;
  f:=public.teplo_job_order_finances(array[jid]);
  if jsonb_array_length(f)<>1 or (f->0->>'total')::numeric<>1070+fee then raise exception 'Dispatcher finance missing';end if;
  perform set_config('request.jwt.claim.sub',rider::text,true);
  if jsonb_array_length(public.teplo_job_order_finances(array[jid]))<>0 then raise exception 'Unassigned courier received private totals';end if;
  begin perform public.teplo_job_order_finances(array_fill(jid,array[201]));raise exception 'ASSERT: too many jobs allowed';exception when others then if sqlerrm like 'ASSERT:%' then raise;end if;end;
  perform public.teplo_pilot_claim_job(jid);
  f:=public.teplo_job_order_finances(array[jid]);
  if jsonb_array_length(f)<>1 or (f->0->>'subtotal')::numeric<>1070 or (f->0->>'delivery_fee')::numeric<>fee or (f->0->>'total')::numeric<>1070+fee or f->0->>'payment_method'<>'cash_on_delivery' then raise exception 'Assigned courier finance mismatch';end if;
  perform public.teplo_pilot_courier_step(jid,'picked_up');
  perform public.teplo_pilot_courier_step(jid,'delivered');
  reset role;
  if (select count(*) from public.teplo_pilot_earnings where job_id=jid)<>1 or (select amount_uah from public.teplo_pilot_earnings where job_id=jid)<>reward then raise exception 'Incorrect earnings';end if;
  update public.profiles set role='customer' where id=buyer;
  perform set_config('request.jwt.claim.sub',buyer::text,true);
  set local role authenticated;
  f:=public.teplo_job_order_finances(array[jid]);
  if jsonb_array_length(f)<>1 or (f->0->>'total')::numeric<>1070+fee then raise exception 'Buyer history totals changed';end if;
  reset role;
  update public.delivery_tariffs set delivery_fee=89 where id=1;
  update public.teplo_pilot_pricing set delivery_fee_uah=89,courier_reward_uah=65 where id=1;
 end loop;
 if exists(select 1 from public.orders o where old_orders ? o.id::text and to_jsonb(o) is distinct from old_orders->o.id::text)
 or exists(select 1 from public.teplo_pilot_jobs j where old_jobs ? j.id::text and to_jsonb(j) is distinct from old_jobs->j.id::text)
 or exists(select 1 from public.teplo_pilot_earnings e where old_earnings ? e.job_id::text and to_jsonb(e) is distinct from old_earnings->e.job_id::text) then raise exception 'Historical financial data changed';end if;
 if has_function_privilege('anon','public.teplo_job_order_finances(uuid[])','EXECUTE') then raise exception 'Anonymous finance access';end if;
 if exists(select 1 from public.delivery_tariffs where is_enabled) then raise exception 'Real mode enabled';end if;
end $test$;
rollback;
