BEGIN;
CREATE TABLE IF NOT EXISTS users (
 id text primary key, full_name text not null, email text unique not null, phone text not null, password_hash text not null,
 role text check(role in ('customer','manager','admin')) not null, doc_status text check(doc_status in ('unverified','pending','verified','rejected')) not null,
 is_blocked boolean not null default false, created_at timestamptz default now(), version int not null default 1,reset_hash text,reset_until timestamptz);
CREATE TABLE IF NOT EXISTS user_documents (
 id text primary key,user_id text references users not null,doc_type text check(doc_type in ('id_card','license')),file_path text not null,
 expires_at timestamptz, verified_by text references users,verified_at timestamptz,reject_reason text,created_at timestamptz default now(),unique(user_id,doc_type));
CREATE TABLE IF NOT EXISTS locations (
 id text primary key,name_ru text not null,name_kz text not null,address_ru text not null,address_kz text not null,pickup_fee int check(pickup_fee>=0),is_active boolean default true,lat double precision,lng double precision);
CREATE TABLE IF NOT EXISTS vehicles (
 id text primary key,location_id text references locations not null, brand text,model text,year int,plate_masked text,transmission text,fuel_type text,
 drive_type text check(drive_type in ('FWD','RWD','AWD')),engine_volume double precision,class text,seats int,price_per_day int check(price_per_day>0),
 deposit_amount int check(deposit_amount>=0),min_age int,min_experience int,allow_out_of_city boolean,mileage_limit_km int,features_json jsonb,
 status text check(status in ('available','hidden')), image_url text);
CREATE TABLE IF NOT EXISTS vehicle_tariffs (
 id text primary key,vehicle_id text references vehicles not null,min_days int,max_days int,daily_rate int check(daily_rate>0),unique(vehicle_id,min_days));
CREATE TABLE IF NOT EXISTS vehicle_blocks (
 id text primary key,vehicle_id text references vehicles not null,type text check(type in ('maintenance','wash','other')),start_at timestamptz not null,
 end_at timestamptz not null,note text,created_by text references users,created_at timestamptz default now(),check(end_at>start_at));
CREATE TABLE IF NOT EXISTS catalog_options (
 id text primary key,kind text check(kind in ('protection','addon')),code text unique not null,title_ru text,title_kz text,
 price_mode text check(price_mode in ('per_day','flat')),price int check(price>=0),is_active boolean default true);
CREATE TABLE IF NOT EXISTS app_settings(key text primary key,value_json jsonb not null);
CREATE TABLE IF NOT EXISTS bookings (
 id text primary key,user_id text references users not null,vehicle_id text references vehicles not null,pickup_location_id text references locations not null,
 return_location_id text references locations not null,start_at timestamptz not null,end_at timestamptz not null,delivery_address text,extra_driver_name text,
 protection_tier text,extra_options_json jsonb,base_total int,delivery_fee int,night_fee int,one_way_fee int,options_total int,deposit_amount int,
 final_total int,pickup_code_4d text check(pickup_code_4d ~ '^[0-9]{4}$'),status text not null check(status in ('pending','awaiting_verification','confirmed','active','return_pending','completed','cancelled','rejected','no_show','disputed')),
 cancel_reason text,disputed_comment_customer text,extended_to timestamptz,created_at timestamptz default now(),days int,daily_rate int,pickup_fee int,terms jsonb,
 check(end_at>start_at));
CREATE INDEX IF NOT EXISTS bookings_calendar ON bookings(vehicle_id,start_at,end_at);
CREATE INDEX IF NOT EXISTS blocks_calendar ON vehicle_blocks(vehicle_id,start_at,end_at);
CREATE TABLE IF NOT EXISTS inspections (
 id text primary key,booking_id text references bookings not null,type text check(type in ('pickup','return')),manager_id text references users,odometer_km int,
 fuel_level double precision,photos_json jsonb,mileage_overage_fee int,fuel_fee int,late_fee int,signature_data_url text,signed_at timestamptz,notes text,unique(booking_id,type));
CREATE TABLE IF NOT EXISTS inspection_damages (
 id text primary key,inspection_id text references inspections not null,zone text,damage_type text check(damage_type in ('chip','scratch','dent')),comment text,photo_path text);
CREATE TABLE IF NOT EXISTS payments_ledger (
 id text primary key,booking_id text references bookings not null,kind text check(kind in ('prepayment','rental','deposit_hold','deposit_refund','damage_fee','fine','extension_fee')),
 amount int not null,status text,attachment_path text,note text,created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS notifications (
 id text primary key,user_id text references users,title_ru text,title_kz text,body_ru text,body_kz text,link text,is_read boolean,created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS favorites(user_id text references users,vehicle_id text references vehicles,primary key(user_id,vehicle_id));
CREATE TABLE IF NOT EXISTS reviews(id text primary key,booking_id text references bookings unique,user_id text references users,vehicle_id text references vehicles,rating int check(rating between 1 and 5),comment text,is_hidden boolean,admin_reply text,created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS audit_logs(id text primary key,actor_id text references users,action text,entity_type text,entity_id text,old_value_json jsonb,new_value_json jsonb,created_at timestamptz default now());
CREATE INDEX IF NOT EXISTS audit_time ON audit_logs(created_at desc);
CREATE TABLE IF NOT EXISTS files(id text primary key,user_id text references users,booking_id text references bookings,path text,created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS purge_queue(id text primary key,path text not null);
COMMIT;
