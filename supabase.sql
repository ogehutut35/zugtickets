-- Einmal in Supabase ausführen: SQL Editor → New query → einfügen → Run.
-- Legt die Tabelle für die Tickets an und sorgt dafür, dass jede Person nur ihre eigenen Tickets sieht.

create table if not exists public.tickets (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.tickets enable row level security;

drop policy if exists "Eigene Tickets lesen" on public.tickets;
drop policy if exists "Eigene Tickets anlegen" on public.tickets;
drop policy if exists "Eigene Tickets ändern" on public.tickets;
drop policy if exists "Eigene Tickets löschen" on public.tickets;

create policy "Eigene Tickets lesen"   on public.tickets for select using (auth.uid() = user_id);
create policy "Eigene Tickets anlegen" on public.tickets for insert with check (auth.uid() = user_id);
create policy "Eigene Tickets ändern"  on public.tickets for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Eigene Tickets löschen" on public.tickets for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.tickets to authenticated;
