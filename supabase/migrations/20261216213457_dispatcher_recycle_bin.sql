-- Dispatcher recycle bin. Business orders, delivery jobs and earnings are never deleted.
create table teplo_private.dispatch_trash (
 entity_kind text not null check (entity_kind in ('order','job')),
 entity_id uuid not null,
 deleted_at timestamptz not null default now(),
 deleted_by uuid references auth.users(id) on delete set null,
 restored_at timestamptz,
 primary key(entity_kind,entity_id)
);
alter table teplo_private.dispatch_trash enable row level security;
revoke all on teplo_private.dispatch_trash from public,anon,authenticated;

-- Privileged RPC is intentionally limited to verified administrators.
-- All reads/writes use an empty search_path and explicitly qualified relations.
create function public.teplo_dispatch_set_trash(p_kind text,p_id uuid,p_deleted boolean,p_confirmation text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=(select auth.uid());
 kind text:=p_kind;
 target uuid:=p_id;
 oid uuid;
 job public.teplo_pilot_jobs%rowtype;
 ord public.orders%rowtype;
begin
 if uid is null or not public.has_role(array['admin']) or not exists(
  select 1 from auth.users where id=uid and email_confirmed_at is not null
 ) then raise exception 'Лише підтверджений адміністратор може видаляти або відновлювати замовлення'; end if;
 if p_kind not in ('order','job') or p_kind is null or p_id is null or p_deleted is null then
  raise exception 'Неправильне замовлення'; end if;
 if p_deleted and upper(btrim(coalesce(p_confirmation,'')))<>upper(left(p_id::text,8)) then
  raise exception 'Введи номер замовлення для підтвердження'; end if;
 if p_kind='job' then
  select * into job from public.teplo_pilot_jobs where id=p_id and is_test for update;
  if not found then raise exception 'Тестову доставку не знайдено'; end if;
  if job.source_order_id is not null then kind:='order';target:=job.source_order_id; end if;
 end if;
 if kind='order' then
  select * into ord from public.orders where id=target and is_test for update;
  if not found then raise exception 'Тестове замовлення не знайдено'; end if;
  perform 1 from public.teplo_pilot_jobs where source_order_id=target for update;
  if p_deleted then
   if exists(select 1 from public.teplo_pilot_jobs where source_order_id=target and status not in ('delivered','cancelled')) then
    raise exception 'Активну доставку не можна видалити. Спочатку заверши або скасуй її'; end if;
   if not exists(select 1 from public.teplo_pilot_jobs where source_order_id=target)
     and coalesce(ord.demo_status,ord.status,'') not in ('delivered','cancelled') then
    raise exception 'Активне замовлення не можна видалити. Спочатку заверши або скасуй його'; end if;
  end if;
 elsif p_deleted and job.status not in ('delivered','cancelled') then
  raise exception 'Активну доставку не можна видалити. Спочатку заверши або скасуй її';
 end if;
 if p_deleted then
  insert into teplo_private.dispatch_trash(entity_kind,entity_id,deleted_by)
  values(kind,target,uid)
  on conflict(entity_kind,entity_id) do update
  set deleted_at=now(),deleted_by=excluded.deleted_by,restored_at=null
  where teplo_private.dispatch_trash.restored_at is not null;
 else
  update teplo_private.dispatch_trash set restored_at=now()
  where entity_kind=kind and entity_id=target and restored_at is null;
 end if;
 return jsonb_build_object('kind',kind,'id',target,'deleted',p_deleted);
end $$;
revoke all on function public.teplo_dispatch_set_trash(text,uuid,boolean,text) from public,anon;
grant execute on function public.teplo_dispatch_set_trash(text,uuid,boolean,text) to authenticated;

create function public.teplo_dispatch_trash()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=(select auth.uid());
begin
 if uid is null or not public.has_role(array['admin','dispatcher']) or not exists(
  select 1 from auth.users where id=uid and email_confirmed_at is not null
 ) then raise exception 'Потрібен підтверджений акаунт диспетчера'; end if;
 return coalesce((select jsonb_agg(to_jsonb(entry) order by entry.deleted_at desc) from (
  select t.entity_kind as kind,t.entity_id as id,t.deleted_at,
   case when t.entity_kind='order' then coalesce(
    (select string_agg(distinct v.shop_name_snapshot,' + ') from public.teplo_order_venue_tasks v where v.order_id=t.entity_id),'Замовлення')
    else coalesce(j.shop_name_snapshot,'Доставка') end as venue,
   coalesce(o.delivery_address,j.delivery_address,'') as address,
   coalesce(o.total,j.delivery_fee_uah,0) as amount
  from teplo_private.dispatch_trash t
  left join public.orders o on t.entity_kind='order' and o.id=t.entity_id
  left join public.teplo_pilot_jobs j on t.entity_kind='job' and j.id=t.entity_id
  where t.restored_at is null order by t.deleted_at desc limit 500
 ) entry),'[]'::jsonb);
end $$;
revoke all on function public.teplo_dispatch_trash() from public,anon;
grant execute on function public.teplo_dispatch_trash() to authenticated;

