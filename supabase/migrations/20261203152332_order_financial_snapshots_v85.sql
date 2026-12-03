-- New test orders only. Preserve historical orders, jobs and earnings.
do $$ begin if exists(select 1 from public.delivery_tariffs where is_enabled) then raise exception 'Expected test mode';end if;end $$;
alter table public.orders add column courier_reward_uah_snapshot numeric check(courier_reward_uah_snapshot>=0);
create function teplo_private.delivery_fee_for_zone(zone text) returns numeric language sql immutable set search_path='' as $$ select case zone when 'local' then 89 when 'dachi' then 99 when 'nearby' then 139 end::numeric $$;
create function teplo_private.courier_reward_for_zone(zone text) returns numeric language sql immutable set search_path='' as $$ select case zone when 'local' then 65 when 'dachi' then 75 when 'nearby' then 115 end::numeric $$;
revoke all on function teplo_private.delivery_fee_for_zone(text),teplo_private.courier_reward_for_zone(text) from public,anon,authenticated;
create function teplo_private.snapshot_test_order_prices() returns trigger language plpgsql security definer set search_path='' as $$
declare zone text;
begin
 if new.is_test then
  zone:=coalesce(teplo_private.delivery_zone_for_area(new.delivery_area),teplo_private.detect_delivery_zone(new.delivery_address));
  if zone is not null then
   new.delivery_fee:=teplo_private.delivery_fee_for_zone(zone);
   new.courier_reward_uah_snapshot:=teplo_private.courier_reward_for_zone(zone);
   new.total:=new.subtotal+new.delivery_fee;
  end if;
 end if;
 return new;
end $$;
revoke all on function teplo_private.snapshot_test_order_prices() from public,anon,authenticated;
create trigger teplo_snapshot_test_order_prices before insert on public.orders for each row execute function teplo_private.snapshot_test_order_prices();
CREATE OR REPLACE FUNCTION public.place_teplo_demo_zoned_cart(p_items jsonb, p_customer_name text, p_customer_phone text, p_street text, p_house text, p_apartment text, p_payment_method text, p_request_id uuid, p_area text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=(select auth.uid()); oid uuid; area_label text; zone text; detected text; address text;
begin
 if uid is null or not exists(select 1 from auth.users where id=uid and email_confirmed_at is not null) then raise exception 'Подтверди тестовый аккаунт';end if;
 if p_request_id is null then raise exception 'Отсутствует номер оформления';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text||p_request_id::text,68));
 select id into oid from public.orders where customer_id=uid and demo_request_id=p_request_id and is_test;
 if found then return oid;end if;
 zone:=teplo_private.delivery_zone_for_area(p_area);
 area_label:=case p_area when 'teplodar' then 'Теплодар' when 'dachi' then 'Дачи' when 'shyroka_balka' then 'Широкая Балка' when 'myrne' then 'Мирное' when 'prom' then 'Пром' end;
 if zone is null then raise exception 'Выбери населённый пункт из списка';end if;
 detected:=teplo_private.detect_delivery_zone(p_street);
 if detected is not null and detected<>zone then raise exception 'Населённый пункт не совпадает с адресом. Проверь выбор';end if;
 oid:=public.place_teplo_demo_combined_cart(p_items,p_customer_name,p_customer_phone,p_street,p_house,p_apartment,p_payment_method,p_request_id);
 address:=area_label||', '||btrim(p_street)||', дом '||btrim(p_house)||case when btrim(coalesce(p_apartment,''))<>'' then ', кв. '||btrim(p_apartment) else '' end;
 update public.orders set delivery_area=p_area,delivery_address=address, delivery_fee=teplo_private.delivery_fee_for_zone(zone), courier_reward_uah_snapshot=teplo_private.courier_reward_for_zone(zone), total=subtotal+teplo_private.delivery_fee_for_zone(zone) where id=oid and customer_id=uid;
 -- Also supports transactions where deferred handoff constraints were already made immediate.
 update public.teplo_pilot_jobs set delivery_zone=zone,delivery_address=address, delivery_fee_uah=teplo_private.delivery_fee_for_zone(zone),courier_reward_uah=teplo_private.courier_reward_for_zone(zone) where source_order_id=oid and status in ('new','assigned','accepted') and delivery_due_at is null;
 return oid;
end $function$;

CREATE OR REPLACE FUNCTION teplo_private.create_confirmed_delivery(p_order_id uuid, p_slot_id uuid, p_actor uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=p_actor;
 v_order public.orders%rowtype;v_slot public.teplo_pilot_slots%rowtype;
 v_primary public.teplo_order_venue_tasks%rowtype;v_price public.teplo_pilot_pricing%rowtype;
 v_stops integer;v_job uuid;v_summary text;
 v_latest_ready timestamptz;v_ready_minutes integer;
begin
 if exists(select 1 from public.delivery_tariffs where is_enabled)
 then raise exception 'Тестовая передача курьерам отключена';end if;
 -- All manual and automatic paths take order, then slot locks.
 select * into v_order from public.orders where id=p_order_id and is_test for update;
 if not found or v_order.status in ('delivered','cancelled') or coalesce(v_order.demo_status,'pending') in ('delivered','cancelled') then raise exception 'Тестовый заказ недоступен';end if;
 select id into v_job from public.teplo_pilot_jobs where source_order_id=p_order_id;
 if found then return v_job;end if;
 select * into v_slot from public.teplo_pilot_slots where id=p_slot_id for update;
 if not found or not v_slot.is_open or v_slot.slot_end<=now()
 then raise exception 'Выбери доступный слот';end if;
 if (select count(*) from public.teplo_pilot_jobs
   where slot_id=p_slot_id and status<>'cancelled')>=v_slot.capacity
 then raise exception 'В выбранном слоте нет свободных мест';end if;
 select count(*) into v_stops from public.teplo_order_venue_tasks where order_id=p_order_id;
 if v_stops<1 or v_stops>5 or exists(select 1 from public.teplo_order_venue_tasks
  where order_id=p_order_id and state<>'confirmed')
 then raise exception 'Сначала получи подтверждение от каждого заведения';end if;
 if exists(select 1 from public.teplo_order_venue_tasks t where t.order_id=p_order_id and t.ready_at is null) then raise exception 'Укажи готовность каждого заведения до передачи курьеру';end if;
 select max(t.ready_at) into v_latest_ready from public.teplo_order_venue_tasks t where t.order_id=p_order_id;
 if v_latest_ready>v_slot.slot_end then raise exception 'Выбранный слот заканчивается раньше готовности заказа. Выбери более позднее время';end if;
 v_ready_minutes:=greatest(0,ceil(extract(epoch from(v_latest_ready-now()))/60))::integer;
 select * into v_primary from public.teplo_order_venue_tasks
 where order_id=p_order_id order by shop_name_snapshot limit 1;
 select * into v_price from public.teplo_pilot_pricing where id=1;
 if not found then raise exception 'Тестовый тариф не настроен';end if;
 select left(string_agg(t.shop_name_snapshot||': '||i.items,'; ' order by t.shop_name_snapshot),400)
 into v_summary
 from public.teplo_order_venue_tasks t
 join lateral (
  select string_agg(oi.product_name_snapshot||' ×'||oi.quantity,', ' order by oi.product_name_snapshot) items
  from public.order_items oi where oi.order_id=t.order_id and oi.shop_id=t.shop_id
 ) i on true
 where t.order_id=p_order_id;
 insert into public.teplo_pilot_jobs(shop_id,shop_name_snapshot,shop_address_snapshot,
  created_by,customer_name,customer_phone,delivery_address,order_summary,
  ready_in_minutes,request_id,delivery_fee_uah,courier_reward_uah,slot_id,source_order_id,ready_at)
 values(v_primary.shop_id,
  case when v_stops>1 then 'TEPLO · сборная доставка' else v_primary.shop_name_snapshot end,
  v_primary.shop_address_snapshot,coalesce(v_user,v_order.customer_id),
  v_order.customer_name,v_order.customer_phone,v_order.delivery_address,
  coalesce(v_summary,'Тестовый заказ покупателя'),v_ready_minutes,p_order_id,
  v_order.delivery_fee,coalesce(v_order.courier_reward_uah_snapshot,v_price.courier_reward_uah),p_slot_id,p_order_id,v_latest_ready)
 returning id into v_job;
 insert into public.teplo_pilot_job_stops(job_id,stop_number,shop_id,shop_name_snapshot,shop_address_snapshot,ready_at)
 select v_job,row_number() over(order by t.shop_name_snapshot,t.shop_id)::int,
  t.shop_id,t.shop_name_snapshot,t.shop_address_snapshot,t.ready_at
 from public.teplo_order_venue_tasks t where t.order_id=p_order_id;
 update public.orders set demo_status='assigned',updated_at=now() where id=p_order_id;
 insert into public.order_events(order_id,actor_id,old_status,new_status,note)
 values(p_order_id,v_user,'confirmed','assigned',
  'Тестовая доставка с '||v_stops||' точками забора создана в слоте');
 return v_job;
end;
$function$;

CREATE OR REPLACE FUNCTION public.teplo_job_order_finances(p_job_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=(select auth.uid()); staff boolean; courier boolean;
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null) then raise exception 'Нужен подтверждённый аккаунт';end if;
 if coalesce(cardinality(p_job_ids),0)>200 then raise exception 'Не более 200 доставок за запрос';end if;
 staff:=public.has_role(array['admin','dispatcher']);courier:=public.has_role(array['courier']);
 return coalesce((select jsonb_agg(jsonb_build_object('job_id',j.id,'source_order_id',o.id,'subtotal',o.subtotal,'delivery_fee',o.delivery_fee,'total',o.total,'payment_method',o.payment_method,'is_test',o.is_test))
  from public.teplo_pilot_jobs j join public.orders o on o.id=j.source_order_id
  where j.id=any(coalesce(p_job_ids,'{}'::uuid[])) and
   (staff or o.customer_id=uid or (courier and j.courier_id=uid))),'[]'::jsonb);
end $function$;

revoke all on function public.teplo_job_order_finances(uuid[]) from public,anon;
grant execute on function public.teplo_job_order_finances(uuid[]) to authenticated;
update public.delivery_tariffs set delivery_fee=89 where id=1 and not is_enabled;
update public.teplo_pilot_pricing set delivery_fee_uah=89,courier_reward_uah=65,updated_at=now() where id=1;
