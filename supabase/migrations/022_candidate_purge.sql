-- ============================================================================
-- 022_candidate_purge.sql - A5: allow admins to delete registration files
-- when a candidate is purged (form data + phone + document paths cleared).
-- Idempotent: safe to run multiple times.
-- ============================================================================

drop policy if exists "admins delete registration files" on storage.objects;
create policy "admins delete registration files"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'registration-files'
  and public.is_admin()
);

-- ============================================================================
-- End of 022_candidate_purge.sql
-- ============================================================================
