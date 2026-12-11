-- New private address book, no changes to past orders or live-delivery switches.
create table public.teplo_buyer_addresses (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 label text not null check (char_length(btrim(label)) between 1 and 40),
 recipient_name text not null check (char_length(btrim(recipient_name)) between 2 and 100),
 phone text not null check (char_length(btrim(phone)) between 7 and 22),
 area text not null check (area in ('teplodar','dachi','myrne','shyroka_balka','prom')),
 street text not null check (char_length(btrim(street)) between 3 and 100),
 house text not null check (char_length(btrim(house)) between 1 and 20),
 apartment text not null default '' check (char_length(apartment)<=20),
 created_at timestamptz not null default now()
);
create index teplo_buyer_addresses_user_idx on public.teplo_buyer_addresses(user_id);
alter table public.teplo_buyer_addresses enable row level security;
revoke all on public.teplo_buyer_addresses from public,anon;
grant select,insert,update,delete on public.teplo_buyer_addresses to authenticated;
create policy buyer_addresses_select on public.teplo_buyer_addresses for select to authenticated using (user_id=(select auth.uid()));
create policy buyer_addresses_insert on public.teplo_buyer_addresses for insert to authenticated with check (user_id=(select auth.uid()));
create policy buyer_addresses_update on public.teplo_buyer_addresses for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy buyer_addresses_delete on public.teplo_buyer_addresses for delete to authenticated using (user_id=(select auth.uid()));

create or replace function public.teplo_buyer_order_progress() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=(select auth.uid());
begin
 if uid is null then raise exception 'Необходим вход';end if;
 return coalesce((select jsonb_agg(to_jsonb(progress)) from (
  select o.id as order_id,coalesce(j.status,o.demo_status) as state, clock_timestamp() as server_now, j.delivery_zone,j.delivery_minutes,j.delivery_due_at,j.picked_up_at,j.delivered_at,j.ready_at,
   (exists(select 1 from public.teplo_order_venue_tasks t where t.order_id=o.id) and not exists(select 1 from public.teplo_order_venue_tasks t where t.order_id=o.id and (t.state<>'confirmed' or t.ready_at is null))) as kitchen_confirmed,
   coalesce(j.ready_at,(select max(t.ready_at) from public.teplo_order_venue_tasks t where t.order_id=o.id and t.state='confirmed')) as preparation_ready_at,
   case
    when j.status='new' then 'Заказ в очереди курьеров. Ждём принятия'
    when j.status='assigned' then 'Курьер назначен. Ждём его подтверждения'
    when j.status='accepted' then 'Курьер принял заказ и готовится забрать'
    when j.status='picked_up' then 'Курьер забрал заказ и едет к получателю'
    when j.status='delivered' or (j.id is null and o.demo_status='delivered') then 'Доставка завершена'
    when j.status='cancelled' or o.status='cancelled' then 'Доставка отменена'
    when a.state in ('waiting','error') then a.reason
    when exists(select 1 from public.teplo_order_venue_tasks t where t.order_id=o.id and t.state='issue') then 'Заведение сообщило о проблеме. Диспетчер разбирается'
    when exists(select 1 from public.teplo_order_venue_tasks t where t.order_id=o.id and (t.state<>'confirmed' or t.ready_at is null)) then 'Ждём подтверждения и времени готовности от заведений'
    else 'Заказ подтверждён. Подбираем слот доставки'
   end as message
  from public.orders o left join public.teplo_pilot_jobs j on j.source_order_id=o.id
  left join public.teplo_auto_dispatch_state a on a.order_id=o.id
  where o.customer_id=uid and o.is_test order by o.created_at desc limit 30
 ) progress),'[]'::jsonb);
end;$$;
revoke all on function public.teplo_buyer_order_progress() from public,anon;
grant execute on function public.teplo_buyer_order_progress() to authenticated;
