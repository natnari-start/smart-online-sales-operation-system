create table public.shopify_demo_imports (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  shop_name text generated always as ('ร้านตัวอย่าง Shopify'::text) stored,
  sku text generated always as ('DEMO-BOTTLE-500'::text) stored,
  mode text generated always as ('simulation'::text) stored,
  synced_at timestamptz not null default now()
);

alter table public.shopify_demo_imports enable row level security;
revoke all on public.shopify_demo_imports from public, anon, authenticated;
grant select, insert (user_id), update (user_id) on public.shopify_demo_imports to authenticated;

create policy read_own_demo on public.shopify_demo_imports for select to authenticated
  using ((select auth.uid()) = user_id);
create policy insert_own_demo on public.shopify_demo_imports for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy update_own_demo on public.shopify_demo_imports for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.refresh_shopify_demo_time() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.synced_at := now();
  return new;
end;
$$;

create trigger refresh_demo_import_time before update on public.shopify_demo_imports
  for each row execute function public.refresh_shopify_demo_time();
