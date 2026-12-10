-- Two standard burgers only. Prices from the original menu, page 5; ingredients confirmed by owner.
-- BIG variants are intentionally not imported. All orders remain test-only.
do $seed$
declare venue uuid; item jsonb;
begin
 perform pg_advisory_xact_lock(hashtext('teplo:partner-menu:v88'));
 if exists(select 1 from public.delivery_tariffs where is_enabled) then raise exception 'Real delivery must remain disabled';end if;
 select id into strict venue from public.shops where name='TEPLO TEST · Шаурма та перекуси';
 for item in select * from jsonb_array_elements($menu$[{"id": "burger-beef", "category": "Бургери", "name": "Гамбургер яловичий", "price": 80, "ingredients": ["Булочка", "Сир чедер", "Яловича котлета", "Помідор", "Салат", "Солоні огірки", "Соус"]}, {"id": "burger-chicken", "category": "Бургери", "name": "Чікен бургер", "price": 80, "ingredients": ["Булочка", "Сир чедер", "Куряча котлета", "Помідор", "Салат", "Солоні огірки", "Соус"]}]$menu$::jsonb) loop
  if not exists(select 1 from public.products where shop_id=venue and name=item->>'name') then
   insert into public.products(shop_id,name,description,price,emoji,is_available)
   values(venue,item->>'name',(select string_agg(value,', ') from jsonb_array_elements_text(item->'ingredients')),(item->>'price')::numeric,'',true);
  end if;
  if not exists(select 1 from public.products where shop_id=venue and name=item->>'name' and price=(item->>'price')::numeric and is_available) then raise exception 'Existing burger differs from confirmed menu: %',item->>'name';end if;
 end loop;
end;
$seed$;
