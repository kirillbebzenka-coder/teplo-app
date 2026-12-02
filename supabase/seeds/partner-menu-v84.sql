-- Idempotent, additive catalogue import. All orders stay test-only.
-- No existing shop, product, role, order, timer or tariff is changed.
do $seed$
declare venue uuid; item jsonb;
begin
 perform pg_advisory_xact_lock(hashtext('teplo:partner-menu:v84'));
 if exists(select 1 from public.delivery_tariffs where is_enabled) then raise exception 'Real delivery must remain disabled';end if;
 select id into venue from public.shops where name='TEPLO TEST · Шаурма та перекуси' limit 1;
 if venue is null then
  insert into public.shops(name,address,description,emoji,is_active)
  values('TEPLO TEST · Шаурма та перекуси','','Меню партнёра: шаурма, роли, сулугуні, французькі хот-доги. Название и адрес уточняются. Только тестовые заказы.','',true) returning id into venue;
 end if;
 for item in select * from jsonb_array_elements($menu$[{"id": "classic", "category": "Шаурма", "name": "Шаурма класична", "price": 180, "ingredients": ["Лаваш", "Соус", "Капуста", "Корейська морква", "Мариновані огірки", "Курка"]}, {"id": "cheese", "category": "Шаурма", "name": "Шаурма із сиром", "price": 200, "tag": "Із сиром", "ingredients": ["Лаваш", "Соус", "Капуста", "Корейська морква", "Мариновані огірки", "Курка", "Сир"]}, {"id": "double", "category": "Шаурма", "name": "Подвійна шаурма", "price": 240, "tag": "Подвійна курка", "ingredients": ["Лаваш", "Соус", "Капуста", "Корейська морква", "Мариновані огірки", "Подвійна порція курки"]}, {"id": "roll", "category": "Роли", "name": "Рол з куркою", "price": 150, "ingredients": ["Лаваш", "Крем-сир", "Два соуси", "Капуста", "Свіжий огірок", "Помідор", "Курка", "Сир сулугуні"]}, {"id": "suluguni", "category": "Сулугуні", "name": "Сулугуні класичне", "price": 130, "tag": "Без м’яса", "ingredients": ["Лаваш", "Соус", "Сир сулугуні", "Помідор"]}, {"id": "suluguni-chicken", "category": "Сулугуні", "name": "Сулугуні з куркою", "price": 170, "ingredients": ["Лаваш", "Соус", "Сир сулугуні", "Помідор", "Курка"]}]$menu$::jsonb) loop
  if not exists(select 1 from public.products where shop_id=venue and name=item->>'name') then
   insert into public.products(shop_id,name,description,price,emoji,is_available)
   values(venue,item->>'name',(select string_agg(value,', ') from jsonb_array_elements_text(item->'ingredients')), (item->>'price')::numeric,'',true);
  end if;
 end loop;
end;
$seed$;
