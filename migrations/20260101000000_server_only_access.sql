-- Every Palco table is read and written only by the Next.js server code, through
-- Prisma as the admin role (src/lib/prisma.ts), which row level security does not
-- filter. The browser never calls the Data API for these tables, so `anon` and
-- `authenticated` get no grants, and RLS is on with no policies: if a grant is
-- ever added by mistake, the Data API still returns no rows.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('revoke all on table public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;