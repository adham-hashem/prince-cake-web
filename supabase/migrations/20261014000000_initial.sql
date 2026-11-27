-- The Vercel API is the only writer. RLS blocks direct public Data API access.
create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  phone_number text not null default '',
  address text not null default '',
  governorate text not null default '',
  role text not null default 'Customer' check (role in ('Customer', 'Admin')),
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  price numeric(12,2) not null check (price >= 0),
  is_hidden boolean not null default false,
  is_available boolean not null default true,
  is_instant boolean not null default false,
  is_breakfast boolean not null default false,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index products_created_at_idx on public.products(created_at desc);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);

create table public.shipping_fees (
  id uuid primary key default gen_random_uuid(),
  governorate text not null unique,
  fee numeric(12,2) not null check (fee >= 0),
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);

create table public.carts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  discount_code text,
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid references auth.users(id) on delete set null,
  total numeric(12,2) not null check (total >= 0),
  status integer not null default 0 check (status between 0 and 4),
  date timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index orders_customer_date_idx on public.orders(customer_id, date desc);

create table public.custom_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_phone text not null,
  status integer not null default 0,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index custom_orders_user_date_idx on public.custom_orders(user_id, created_at desc);

create table public.cake_occasions (
  id uuid primary key default gen_random_uuid(),
  is_active boolean not null default true,
  data jsonb not null default '{}'::jsonb
);
create table public.cake_sizes (
  id uuid primary key default gen_random_uuid(),
  is_active boolean not null default true,
  data jsonb not null default '{}'::jsonb
);
create table public.cake_flavors (
  id uuid primary key default gen_random_uuid(),
  is_active boolean not null default true,
  data jsonb not null default '{}'::jsonb
);
create table public.occasion_sizes (
  occasion_id uuid not null references public.cake_occasions(id) on delete cascade,
  size_id uuid not null references public.cake_sizes(id) on delete cascade,
  price numeric(12,2) not null check (price >= 0),
  is_active boolean not null default true,
  primary key (occasion_id, size_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('order', 'custom_order')),
  source_id uuid not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb
);
create index notifications_kind_date_idx on public.notifications(kind, created_at desc);

create table public.app_settings (
  key text primary key,
  value jsonb not null
);
insert into public.app_settings(key, value)
values ('season_visibility', '{"showSummer":true,"showWinter":true}'::jsonb);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.offers enable row level security;
alter table public.shipping_fees enable row level security;
alter table public.discount_codes enable row level security;
alter table public.carts enable row level security;
alter table public.orders enable row level security;
alter table public.custom_orders enable row level security;
alter table public.cake_occasions enable row level security;
alter table public.cake_sizes enable row level security;
alter table public.cake_flavors enable row level security;
alter table public.occasion_sizes enable row level security;
alter table public.notifications enable row level security;
alter table public.app_settings enable row level security;

-- Auth uses Supabase's Auth API; browser clients never query these app tables directly.
revoke all on public.profiles, public.products, public.offers, public.shipping_fees,
  public.discount_codes, public.carts, public.orders, public.custom_orders,
  public.cake_occasions, public.cake_sizes, public.cake_flavors,
  public.occasion_sizes, public.notifications, public.app_settings
  from anon, authenticated;
grant all on public.profiles, public.products, public.offers, public.shipping_fees,
  public.discount_codes, public.carts, public.orders, public.custom_orders,
  public.cake_occasions, public.cake_sizes, public.cake_flavors,
  public.occasion_sizes, public.notifications, public.app_settings
  to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 4194304,
        array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;
