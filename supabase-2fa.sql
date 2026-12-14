-- OPTIONAL: Nur ausführen, wenn du die Zwei-Faktor-Anmeldung nutzen willst.
-- (Vorher in app.js oben MFA_AN auf true setzen.)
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

-- Wieder abschalten:
-- drop policy if exists "2FA erzwingen" on public.tickets;
-- drop policy if exists "2FA erzwingen" on public.documents;
-- drop policy if exists "2FA erzwingen (Dateien)" on storage.objects;
