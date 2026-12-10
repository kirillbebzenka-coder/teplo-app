-- Public assortment preview only. No zero-priced or orderable products are created.
do $$
begin
 perform pg_advisory_xact_lock(hashtext('teplo:vegetable:v89'));
 if exists(select 1 from public.delivery_tariffs where is_enabled) then raise exception 'Keep real deliveries disabled';end if;
 if not exists(select 1 from public.shops where name='Овощи з базара (лучшие цены)') then
  insert into public.shops(name,address,description,emoji,is_active) values('Овощи з базара (лучшие цены)','','Зимний ассортимент овощей. Цены и наличие уточняются. Заказ пока недоступен.','🍅',true);
 end if;
 if exists(select 1 from public.products p join public.shops s on s.id=p.shop_id where s.name='Овощи з базара (лучшие цены)') then raise exception 'Draft shop must not have orderable products';end if;
end $$;
