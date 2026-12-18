-- 20261218110000 · Live updates for leads and captured posts
--
-- Realtime sends changes only for tables in the supabase_realtime publication. Each member
-- receives only the rows their row level security policy allows. The tables already have
-- grants and policies for the authenticated role (see the earlier migrations).
--
-- Forward-only: never edit this file once applied.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'leads'
  ) then
    alter publication supabase_realtime add table public.leads;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'raw_posts'
  ) then
    alter publication supabase_realtime add table public.raw_posts;
  end if;
end
$$;
