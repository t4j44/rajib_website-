create schema if not exists :s;
create table if not exists :s.settings (id int primary key default 1 check (id = 1), data jsonb not null);
create table if not exists :s.categories (id text primary key, name text not null, tint text not null default '#e6ebf5', image text not null default '', sort int not null default 0);
create table if not exists :s.products (
  id text primary key, name text not null, category text references :s.categories(id), price int not null check (price >= 0), was int not null default 0,
  flash_price int check (flash_price >= 0), images jsonb not null default '[]', text text not null default '', features jsonb not null default '[]', specs jsonb not null default '{}',
  options jsonb not null default '[]', items jsonb not null default '[]', stock int check (stock >= 0), active boolean not null default true, featured int not null default 0,
  is_new boolean not null default false, cutout boolean not null default false, sample boolean not null default false, sort bigint not null default (extract(epoch from now()) * 1000)::bigint);
create table if not exists :s.orders (
  id bigserial primary key, no text not null unique, key uuid not null unique, status text not null default 'new' check (status in ('new','confirmed','shipped','delivered','cancelled','returned')),
  name text not null, phone text not null, address text not null, area text not null check (area in ('inside','outside')), note text not null default '', admin_note text not null default '',
  subtotal int not null, delivery int not null, total int not null, created_at timestamptz not null default now());
create index if not exists orders_created on :s.orders (created_at desc);
create index if not exists orders_status on :s.orders (status, created_at desc);
create table if not exists :s.order_items (id bigserial primary key, order_id bigint not null references :s.orders(id) on delete cascade, product_id text not null, name text not null, opt text not null default '', qty int not null check (qty > 0), price int not null, takes jsonb not null default '[]');
create index if not exists order_items_order on :s.order_items (order_id);
create table if not exists :s.order_events (id bigserial primary key, order_id bigint not null references :s.orders(id) on delete cascade, status text not null, at timestamptz not null default now());
create index if not exists order_events_order on :s.order_events (order_id);
create table if not exists :s.messages (id bigserial primary key, name text not null, phone text not null, body text not null, done boolean not null default false, at timestamptz not null default now());
create table if not exists :s.admins (id serial primary key, email text not null unique, pass text not null);
create table if not exists :s.sessions (hash text primary key, admin_id int not null references :s.admins(id) on delete cascade, expires timestamptz not null);
create table if not exists :s.hits (key text not null, slot bigint not null, n int not null default 1, primary key (key, slot));
create table if not exists :s.photos (id text primary key, data bytea not null, at timestamptz not null default now());
