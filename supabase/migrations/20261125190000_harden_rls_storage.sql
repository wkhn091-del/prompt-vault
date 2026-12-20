-- Harden prompts + storage RLS without breaking public catalog reads.
-- Safe to re-run. Service role bypasses RLS (ingest scripts / admin APIs).
--
-- NOTE: Do NOT ALTER TABLE storage.objects — owned by supabase_storage_admin
-- (SQL Editor gets ERROR 42501: must be owner of table objects).
-- Only DROP/CREATE policies on storage.objects.

-- ── prompts: keep admin-only DML; public reads via public_prompts view ──
ALTER TABLE public.prompts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read prompts" ON public.prompts;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.prompts;
DROP POLICY IF EXISTS "anon select prompts" ON public.prompts;
DROP POLICY IF EXISTS "Authenticated users can read prompts" ON public.prompts;
DROP POLICY IF EXISTS "Anon insert prompts" ON public.prompts;
DROP POLICY IF EXISTS "Anon update prompts" ON public.prompts;
DROP POLICY IF EXISTS "Anon delete prompts" ON public.prompts;

CREATE OR REPLACE FUNCTION public.is_prompt_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    lower(auth.jwt() ->> 'email') = ANY (
      ARRAY[
        'wkhn091@gmail.com'
      ]
    ),
    false
  );
$$;

DROP POLICY IF EXISTS "Admins select prompts" ON public.prompts;
CREATE POLICY "Admins select prompts"
  ON public.prompts FOR SELECT TO authenticated
  USING (public.is_prompt_admin());

DROP POLICY IF EXISTS "Admins insert prompts" ON public.prompts;
CREATE POLICY "Admins insert prompts"
  ON public.prompts FOR INSERT TO authenticated
  WITH CHECK (public.is_prompt_admin());

DROP POLICY IF EXISTS "Admins update prompts" ON public.prompts;
CREATE POLICY "Admins update prompts"
  ON public.prompts FOR UPDATE TO authenticated
  USING (public.is_prompt_admin())
  WITH CHECK (public.is_prompt_admin());

DROP POLICY IF EXISTS "Admins delete prompts" ON public.prompts;
CREATE POLICY "Admins delete prompts"
  ON public.prompts FOR DELETE TO authenticated
  USING (public.is_prompt_admin());

CREATE OR REPLACE VIEW public.public_prompts
WITH (security_invoker = false)
AS
SELECT
  id, title, slug, category, media_url, media_type,
  preview_html, backdrop_color, is_premium, created_at
FROM public.prompts;

-- Critical: view must be SELECT-only for browser roles (DML was open via owner).
REVOKE ALL ON TABLE public.public_prompts FROM PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.public_prompts FROM anon, authenticated;
GRANT SELECT ON TABLE public.public_prompts TO anon, authenticated;

COMMENT ON VIEW public.public_prompts IS
  'Safe prompt catalog for clients (SELECT only). Full prompt_text via server API.';

-- ── storage.previews: public READ only; writes via service role ──
-- RLS is already enabled on storage.objects by Supabase — do not ALTER.
DROP POLICY IF EXISTS "Public insert previews" ON storage.objects;
DROP POLICY IF EXISTS "Public update previews" ON storage.objects;
DROP POLICY IF EXISTS "Public delete previews" ON storage.objects;
DROP POLICY IF EXISTS "Anon insert previews" ON storage.objects;
DROP POLICY IF EXISTS "Anon update previews" ON storage.objects;
DROP POLICY IF EXISTS "Anon delete previews" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated insert previews" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update previews" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated delete previews" ON storage.objects;

DROP POLICY IF EXISTS "Public read previews" ON storage.objects;
CREATE POLICY "Public read previews"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'previews');

-- No INSERT/UPDATE/DELETE policies for anon/authenticated → blocked.
-- Admin ingest scripts use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS).
