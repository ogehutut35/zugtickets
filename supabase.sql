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

-- ---------------------------------------------------------------------------
-- Dokumente (Ablage für Dateien, die zu keiner bestimmten Fahrt gehören)
-- ---------------------------------------------------------------------------
create table if not exists public.documents (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.documents enable row level security;

drop policy if exists "Eigene Dokumente lesen" on public.documents;
drop policy if exists "Eigene Dokumente anlegen" on public.documents;
drop policy if exists "Eigene Dokumente ändern" on public.documents;
drop policy if exists "Eigene Dokumente löschen" on public.documents;

create policy "Eigene Dokumente lesen"   on public.documents for select using (auth.uid() = user_id);
create policy "Eigene Dokumente anlegen" on public.documents for insert with check (auth.uid() = user_id);
create policy "Eigene Dokumente ändern"  on public.documents for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Eigene Dokumente löschen" on public.documents for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.documents to authenticated;

-- ---------------------------------------------------------------------------
-- Privater Dateispeicher "files" (Fotos, PDFs, …), höchstens 50 MB pro Datei.
-- Jede Datei liegt im Ordner mit der Kennung ihres Kontos; nur dieses Konto kommt heran.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "Eigene Dateien lesen" on storage.objects;
drop policy if exists "Eigene Dateien hochladen" on storage.objects;
drop policy if exists "Eigene Dateien ändern" on storage.objects;
drop policy if exists "Eigene Dateien löschen" on storage.objects;

create policy "Eigene Dateien lesen" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Eigene Dateien hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Eigene Dateien ändern" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Eigene Dateien löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Zwei-Faktor-Anmeldung auf dem Server erzwingen:
-- Hat ein Konto einen Authenticator eingerichtet, gibt es Tickets, Dokumente und
-- Dateien nur, wenn bei der Anmeldung auch der Code eingegeben wurde (Stufe "aal2").
-- Konten ohne Authenticator sind nicht betroffen.
-- ---------------------------------------------------------------------------
drop policy if exists "2FA erzwingen" on public.tickets;
create policy "2FA erzwingen" on public.tickets as restrictive for all to authenticated
  using (array[(select auth.jwt() ->> 'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'));

drop policy if exists "2FA erzwingen" on public.documents;
create policy "2FA erzwingen" on public.documents as restrictive for all to authenticated
  using (array[(select auth.jwt() ->> 'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'));

drop policy if exists "2FA erzwingen (Dateien)" on storage.objects;
create policy "2FA erzwingen (Dateien)" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'files' or array[(select auth.jwt() ->> 'aal')] <@ (
    select case when count(id) > 0 then array['aal2'] else array['aal1', 'aal2'] end
    from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'));
