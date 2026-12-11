-- Disposable owner/cross-owner CRUD and constraints checks. No customer data retained.
begin;
do $$
declare owner_id uuid; other_id uuid; address_id uuid; changed uuid;
begin
 select id into owner_id from auth.users order by id limit 1;
 select id into other_id from auth.users where id<>owner_id order by id limit 1;
 if other_id is null then raise exception 'Requires two existing accounts';end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 execute 'set local role authenticated';
 insert into public.teplo_buyer_addresses(label,recipient_name,phone,area,street,house) values('Тест','Тестовый получатель','0000000000','teplodar','Тестовая улица','1') returning id into address_id;
 if not exists(select 1 from public.teplo_buyer_addresses where id=address_id and user_id=owner_id) then raise exception 'Own address not visible';end if;
 update public.teplo_buyer_addresses set label='Работа',apartment='4' where id=address_id;
 if not exists(select 1 from public.teplo_buyer_addresses where id=address_id and label='Работа' and apartment='4') then raise exception 'Edit failed';end if;
 begin update public.teplo_buyer_addresses set area='unknown' where id=address_id;raise exception 'ASSERT invalid area accepted';exception when check_violation then null;end;
 begin update public.teplo_buyer_addresses set user_id=other_id where id=address_id;raise exception 'ASSERT owner reassignment accepted';exception when insufficient_privilege then null;end;
 begin insert into public.teplo_buyer_addresses(user_id,label,recipient_name,phone,area,street,house) values(other_id,'Тест','Тест','0000000000','teplodar','Улица','1');raise exception 'ASSERT foreign insert accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',other_id::text,true);
 if exists(select 1 from public.teplo_buyer_addresses where id=address_id) then raise exception 'Foreign read leaked';end if;
 update public.teplo_buyer_addresses set label='Чужой' where id=address_id returning id into changed;
 if changed is not null then raise exception 'Foreign edit accepted';end if;
 delete from public.teplo_buyer_addresses where id=address_id returning id into changed;
 if changed is not null then raise exception 'Foreign delete accepted';end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 delete from public.teplo_buyer_addresses where id=address_id;
 if exists(select 1 from public.teplo_buyer_addresses where id=address_id) then raise exception 'Own delete failed';end if;
 execute 'reset role';
 if has_table_privilege('anon','public.teplo_buyer_addresses','select') or has_table_privilege('anon','public.teplo_buyer_addresses','insert') then raise exception 'Anonymous privilege leak';end if;
end $$;
rollback;
