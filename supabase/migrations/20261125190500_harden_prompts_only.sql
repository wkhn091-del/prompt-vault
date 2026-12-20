-- Part A only — prompts + public_prompts REVOKE (always runs as table owner).
-- Use this if the combined migration still fails on storage policies.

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
      ARRAY['wkhn091@gmail.com']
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

REVOKE ALL ON TABLE public.public_prompts FROM PUBLIC;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.public_prompts FROM anon, authenticated;
GRANT SELECT ON TABLE public.public_prompts TO anon, authenticated;
