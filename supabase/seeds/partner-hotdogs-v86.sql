-- Confirmed hotdog prices. Preserve historical orders and the test-only kitchen gate.
-- Fictional venues stay in the database for history and rollback tests; buyer views hide them.
do $seed$
declare venue uuid; item jsonb;
begin
 perform pg_advisory_xact_lock(hashtext('teplo:partner-menu:v86'));
 if exists(select 1 from public.delivery_tariffs where is_enabled) then raise exception 'Real delivery must remain disabled'; end if;
 select id into strict venue from public.shops where name='TEPLO TEST · Шаурма та перекуси';
 for item in select * from jsonb_array_elements($menu$[{"id": "hotdog-milk", "category": "Хот-доги", "name": "Хот-дог з молочною сосискою", "price": 85, "ingredients": ["Булочка для французького хот-дога", "Молочна сосиска", "Соуси"], "sauceOptions": ["Кетчуп", "Майонез", "Гірчиця"]}, {"id": "hotdog-chicken", "category": "Хот-доги", "name": "Хот-дог з курячою ковбаскою", "price": 90, "ingredients": ["Булочка для французького хот-дога", "Куряча ковбаска", "Соуси"], "sauceOptions": ["Кетчуп", "Майонез", "Гірчиця"]}, {"id": "hotdog-bavarian", "category": "Хот-доги", "name": "Хот-дог з баварською ковбаскою", "price": 90, "ingredients": ["Булочка для французького хот-дога", "Баварська ковбаска", "Соуси"], "sauceOptions": ["Кетчуп", "Майонез", "Гірчиця"]}]$menu$::jsonb) loop
  update public.products set price=(item->>'price')::numeric,is_available=true
   where shop_id=venue and name=item->>'name';
  if not found then
   insert into public.products(shop_id,name,description,price,emoji,is_available)
   values(venue,item->>'name',(select string_agg(value,', ') from jsonb_array_elements_text(item->'ingredients')),(item->>'price')::numeric,'',true);
  end if;
 end loop;
end;
$seed$;
