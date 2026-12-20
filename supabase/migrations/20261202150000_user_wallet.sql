-- Additive wallet table. Metadata unlocks keep working if this is absent.
-- Service role writes; authenticated users may read their own row only.

CREATE TABLE IF NOT EXISTS public.user_wallet (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  coins integer NOT NULL DEFAULT 0
    CHECK (coins >= 0 AND coins <= 50000),
  unlocked_kits text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_wallet ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own wallet" ON public.user_wallet;
CREATE POLICY "Users read own wallet"
  ON public.user_wallet
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- No INSERT/UPDATE/DELETE for anon/authenticated — service role only.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.user_wallet FROM anon, authenticated;
GRANT SELECT ON TABLE public.user_wallet TO authenticated;
GRANT ALL ON TABLE public.user_wallet TO service_role;

COMMENT ON TABLE public.user_wallet IS
  'Server-side academy coins + kit unlocks; dual-written with user_metadata.';
