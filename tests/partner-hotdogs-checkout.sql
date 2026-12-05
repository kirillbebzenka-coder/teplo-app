-- Three confirmed hotdogs through checkout, kitchen confirmation, courier and earnings.
-- All orders, notifications, role changes and earnings roll back.
begin;
insert into public.teplo_pilot_slots(slot_start,slot_end,capacity,is_open) values(now()+interval '1 second',now()+interval '3 hours',30,true);
do $$
declare buyer uuid; rider uuid; venue uuid; oid uuid; jid uuid; req uuid:=gen_random_uuid();
 items jsonb; note text:=E'Соус окремо.\nТест нового меню.';
begin
 select id into venue from public.shops where name='TEPLO TEST · Шаурма та перекуси';
 if venue is null then raise exception 'Partner menu missing';end if;
 select p.id into buyer from public.profiles p join auth.users u on u.id=p.id where p.role='admin' and u.email_confirmed_at is not null limit 1;
 select p.id into rider from public.profiles p join auth.users u on u.id=p.id where p.role='courier' and u.email_confirmed_at is not null and exists(select 1 from public.courier_shifts s where s.courier_id=p.id and s.ended_at is null) and (select count(*) from public.teplo_pilot_jobs j where j.courier_id=p.id and j.status in ('assigned','accepted','picked_up'))<2 limit 1;
 if buyer is null or rider is null then raise exception 'Requires test administrator and available courier';end if;
 select jsonb_agg(jsonb_build_object('product_id',id,'quantity',1)) into items from public.products where shop_id=venue and name in ('Хот-дог з молочною сосискою','Хот-дог з курячою ковбаскою','Хот-дог з баварською ковбаскою');
 if jsonb_array_length(items)<>3 then raise exception 'New products missing';end if;
 update public.profiles set role='customer' where id=buyer;
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 oid:=public.place_teplo_demo_commented_cart(p_items=>items,p_customer_name=>'Тест меню',p_customer_phone=>'0000000000',p_street=>'Тестовая улица',p_house=>'1',p_apartment=>'',p_payment_method=>'cash_on_delivery',p_request_id=>req,p_area=>'teplodar',p_customer_comment=>note);
 set constraints all immediate;
 if exists(select 1 from public.products where shop_id=venue and ((name='Хот-дог з молочною сосискою' and price<>85) or (name in ('Хот-дог з курячою ковбаскою','Хот-дог з баварською ковбаскою') and price<>90))) then raise exception 'Hotdog prices differ from confirmed prices';end if;
 if not exists(select 1 from public.orders where id=oid and is_test and subtotal=265 and delivery_fee=89 and total=354 and courier_reward_uah_snapshot=65 and customer_comment=note) then raise exception 'New menu checkout/snapshots/comment failed';end if;
 if exists(select 1 from public.teplo_pilot_jobs where source_order_id=oid) then raise exception 'New partner bypassed kitchen confirmation';end if;
 if exists(select 1 from public.teplo_order_venue_tasks where order_id=oid and (state<>'pending' or ready_at is not null)) then raise exception 'Partner auto-confirmed without kitchen';end if;
 if public.place_teplo_demo_commented_cart(p_items=>items,p_customer_name=>'Тест меню',p_customer_phone=>'0000000000',p_street=>'Тестовая улица',p_house=>'1',p_apartment=>'',p_payment_method=>'cash_on_delivery',p_request_id=>req,p_area=>'teplodar',p_customer_comment=>note)<>oid then raise exception 'Duplicate checkout';end if;
 update public.profiles set role='admin' where id=buyer;
 perform public.teplo_dispatch_phone_confirm(oid,venue,15,'Тест: кухня подтвердила меню');
 select id into jid from public.teplo_pilot_jobs where source_order_id=oid;
 if jid is null then raise exception 'Confirmed menu did not reach courier';end if;
 perform set_config('request.jwt.claim.sub',rider::text,true);
 perform public.teplo_pilot_claim_job(jid);
 if (public.teplo_job_order_finances(array[jid])->0->>'total')::numeric<>354 then raise exception 'Courier hotdog total mismatch';end if;
 perform public.teplo_pilot_courier_step(jid,'picked_up');
 perform public.teplo_pilot_courier_step(jid,'delivered');
 if (select count(*) from public.teplo_pilot_earnings where job_id=jid)<>1 then raise exception 'Earnings duplicated or missing';end if;
 if exists(select 1 from public.delivery_tariffs where is_enabled) then raise exception 'Real delivery enabled';end if;
end $$;
rollback;
