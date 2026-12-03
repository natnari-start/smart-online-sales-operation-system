create table public.platform_import_evidence (
  platform text not null,
  external_shop_id text not null,
  external_product_id text not null,
  external_variant_id text not null default '',
  shop_name text not null,
  sku text not null,
  product_name text not null,
  mode text not null check (mode in ('simulation', 'live')),
  synced_at timestamptz not null default now(),
  primary key (platform, external_shop_id, external_product_id, external_variant_id, mode)
);
alter table public.platform_import_evidence enable row level security;
revoke all on public.platform_import_evidence from anon, authenticated;
