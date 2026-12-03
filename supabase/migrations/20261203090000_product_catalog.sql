create table public.catalog_stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0)
);

create table public.catalog_members (
  store_id uuid not null references public.catalog_stores on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('viewer','editor','manager')),
  primary key (store_id,user_id)
);
create index catalog_members_user_idx on public.catalog_members(user_id,store_id);

create table public.catalog_products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.catalog_stores on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  category text not null default '',
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object'),
  media jsonb not null default '[]' check (jsonb_typeof(media) = 'array'),
  shipping jsonb not null default '{}' check (jsonb_typeof(shipping) = 'object'),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  unique(store_id,id),
  check ((shipping->>'weight')::numeric > 0),
  check ((shipping->>'width')::numeric > 0),
  check ((shipping->>'length')::numeric > 0),
  check ((shipping->>'height')::numeric > 0),
  check ((shipping->>'preparation_days')::integer >= 0),
  check (not jsonb_path_exists(media, '$[*] ? (!exists(@.url) || !(@.url like_regex "^https://"))'))
);

create table public.catalog_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null,
  store_id uuid not null,
  sku text not null check (length(btrim(sku)) > 0 and sku = btrim(sku)),
  attributes jsonb not null default '{}' check (jsonb_typeof(attributes) = 'object'),
  price numeric(14,2) check (price >= 0),
  currency text not null default 'THB' check (currency ~ '^[A-Z]{3}$'),
  stock integer check (stock >= 0),
  promotion_price numeric(14,2),
  promotion_start timestamptz,
  promotion_end timestamptz,
  price_source text,
  stock_source text,
  price_verified_at timestamptz,
  stock_verified_at timestamptz,
  reviewed_by uuid references auth.users on delete set null,
  foreign key(store_id,product_id) references public.catalog_products(store_id,id) on delete cascade,
  unique(store_id,product_id,id),
  check ((attributes->>'pack')::integer > 0),
  check (promotion_price is null and promotion_start is null and promotion_end is null or
    promotion_price is not null and price is not null and promotion_price >= 0 and promotion_price <= price
    and promotion_start is not null and promotion_end is not null and promotion_end > promotion_start),
  check (price_verified_at is null or price is not null and length(btrim(coalesce(price_source,''))) > 0),
  check (stock_verified_at is null or stock is not null and length(btrim(coalesce(stock_source,''))) > 0)
);
create unique index catalog_store_sku_idx on public.catalog_variants(store_id, lower(sku));
create index catalog_variants_product_idx on public.catalog_variants(store_id,product_id);

create table public.catalog_channel_links (
  store_id uuid not null,
  product_id uuid not null,
  variant_id uuid not null,
  platform text not null check (platform in ('Shopee','Lazada','TikTok Shop','Facebook','Instagram','LINE OA','Shopify','BigSeller','ZORT','Shipnity')),
  channel_shop text not null check (length(btrim(channel_shop)) > 0),
  external_product text not null check (length(btrim(external_product)) > 0),
  external_variant text not null default '',
  primary key(store_id,platform,channel_shop,external_product,external_variant),
  foreign key(store_id,product_id,variant_id) references public.catalog_variants(store_id,product_id,id) on delete cascade
);

create table public.catalog_documents (
  store_id uuid not null,
  product_id uuid not null,
  registration text not null default '',
  storage_path text not null default '',
  primary key(store_id,product_id),
  foreign key(store_id,product_id) references public.catalog_products(store_id,id) on delete cascade,
  check (storage_path = '' or split_part(storage_path,'/',1) = store_id::text)
);

insert into storage.buckets(id,name,public) values ('catalog-documents','catalog-documents',false);

alter table public.catalog_members enable row level security;
revoke all on public.catalog_members from public, anon, authenticated;
grant select on public.catalog_members to authenticated;
create policy catalog_read_membership on public.catalog_members for select to authenticated
  using (user_id = (select auth.uid()));

create policy catalog_private_documents on storage.objects for select to authenticated
  using (bucket_id = 'catalog-documents' and exists (
    select 1 from public.catalog_members m where m.store_id::text = split_part(name,'/',1)
      and m.role in ('editor','manager')
  ));

alter table public.catalog_stores enable row level security;
revoke all on public.catalog_stores from public, anon, authenticated;
grant select on public.catalog_stores to authenticated;
create policy catalog_read_store on public.catalog_stores for select to authenticated
  using (id in (select store_id from public.catalog_members));

do $$
declare table_name text;
begin
  foreach table_name in array array['catalog_products','catalog_variants','catalog_channel_links','catalog_documents'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('revoke all on public.%I from public, anon, authenticated',table_name);
    execute format('grant select,insert,update,delete on public.%I to authenticated',table_name);
    if table_name <> 'catalog_documents' then
      execute format('create policy catalog_read on public.%I for select to authenticated using (store_id in (select store_id from public.catalog_members))',table_name);
    end if;
    execute format('create policy catalog_edit on public.%I for all to authenticated using (store_id in (select store_id from public.catalog_members where role in (''editor'',''manager''))) with check (store_id in (select store_id from public.catalog_members where role in (''editor'',''manager'')))',table_name);
  end loop;
end;
$$;

create function public.catalog_save(
  p_store uuid, p_id uuid, p_revision integer, p_name text, p_category text,
  p_details jsonb, p_shipping jsonb, p_media jsonb, p_variants jsonb,
  p_links jsonb, p_document jsonb
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  item jsonb;
  product uuid;
  incoming_ids uuid[] := '{}';
  variant uuid;
  previous public.catalog_variants;
begin
  if jsonb_array_length(p_variants) < 1 then raise exception 'at least one variant required'; end if;
  if p_id is null then
    insert into public.catalog_products(store_id,name,category,details,shipping,media)
      values(p_store,p_name,p_category,p_details,p_shipping,p_media)
      returning id into product;
  else
    update public.catalog_products
      set name=p_name,category=p_category,details=p_details,shipping=p_shipping,media=p_media,
          revision=revision+1,updated_at=now()
      where id=p_id and store_id=p_store and revision=p_revision returning id into product;
    if product is null then raise exception 'stale or inaccessible product'; end if;
  end if;

  delete from public.catalog_channel_links where store_id=p_store and product_id=product;
  delete from public.catalog_variants where store_id=p_store and product_id=product
    and id not in (select (value->>'id')::uuid from jsonb_array_elements(p_variants) where value->>'id' is not null);

  for item in select value from jsonb_array_elements(p_variants) loop
    variant := coalesce((item->>'id')::uuid,gen_random_uuid());
    select * into previous from public.catalog_variants where id=variant and store_id=p_store and product_id=product;
    if item->>'id' is not null and previous.id is null then raise exception 'variant does not belong to product'; end if;
    if variant = any(incoming_ids) then raise exception 'duplicate variant id'; end if;
    incoming_ids := array_append(incoming_ids,variant);

    insert into public.catalog_variants(
      id,store_id,product_id,sku,attributes,price,currency,stock,promotion_price,promotion_start,promotion_end,
      price_source,stock_source,price_verified_at,stock_verified_at,reviewed_by
    ) values (
      variant,p_store,product,btrim(item->>'sku'),coalesce(item->'attributes','{}'),
      (item->>'price')::numeric,item->>'currency',(item->>'stock')::integer,
      (item->>'promotion_price')::numeric,(item->>'promotion_start')::timestamptz,(item->>'promotion_end')::timestamptz,
      item->>'price_source',item->>'stock_source',
      case when (item->>'confirm_price')::boolean then now()
           when previous.price is not distinct from (item->>'price')::numeric
            and previous.currency = item->>'currency'
            and previous.price_source is not distinct from item->>'price_source' then previous.price_verified_at end,
      case when (item->>'confirm_stock')::boolean then now()
           when previous.stock is not distinct from (item->>'stock')::integer
            and previous.stock_source is not distinct from item->>'stock_source' then previous.stock_verified_at end,
      case when coalesce((item->>'confirm_price')::boolean,false) or coalesce((item->>'confirm_stock')::boolean,false)
           then auth.uid() else previous.reviewed_by end
    ) on conflict(id) do update set
      sku=excluded.sku,attributes=excluded.attributes,price=excluded.price,currency=excluded.currency,
      stock=excluded.stock,promotion_price=excluded.promotion_price,promotion_start=excluded.promotion_start,
      promotion_end=excluded.promotion_end,price_source=excluded.price_source,stock_source=excluded.stock_source,
      price_verified_at=excluded.price_verified_at,stock_verified_at=excluded.stock_verified_at,
      reviewed_by=excluded.reviewed_by
    where catalog_variants.store_id=p_store and catalog_variants.product_id=product;
    if not found then raise exception 'variant does not belong to product'; end if;

  end loop;
  for item in select value from jsonb_array_elements(p_links) loop
    insert into public.catalog_channel_links(store_id,product_id,variant_id,platform,channel_shop,external_product,external_variant)
      select p_store,product,id,item->>'platform',item->>'channel_shop',item->>'external_product',coalesce(item->>'external_variant','')
      from public.catalog_variants where store_id=p_store and product_id=product and lower(sku)=lower(item->>'sku');
    if not found then raise exception 'channel mapping SKU not found'; end if;
  end loop;

  if p_document is not null and jsonb_typeof(p_document) = 'object' then
    insert into public.catalog_documents(store_id,product_id,registration,storage_path)
      values(p_store,product,coalesce(p_document->>'registration',''),coalesce(p_document->>'storage_path',''))
      on conflict(store_id,product_id) do update set registration=excluded.registration,storage_path=excluded.storage_path;
  end if;
  return product;
end;
$$;
revoke all on function public.catalog_save(uuid,uuid,integer,text,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.catalog_save(uuid,uuid,integer,text,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb) to authenticated;
