do $$
begin
  if to_regclass('public.kapsa_meta') is not null and to_regclass('public.pocketto_meta') is null then
    alter table kapsa_meta rename to pocketto_meta;
  end if;
end $$;

create table if not exists pocketto_meta (
  key text primary key,
  value text not null
);
