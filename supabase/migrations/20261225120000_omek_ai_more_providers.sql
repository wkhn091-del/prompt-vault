-- The architect can now run Anthropic, OpenAI and xAI models on the user's own key.
-- Same table, same rules: encrypted on the server, RLS on with no policies (server only).
alter table public.omek_ai_provider_keys drop constraint if exists omek_ai_provider_keys_provider_check;
alter table public.omek_ai_provider_keys
  add constraint omek_ai_provider_keys_provider_check
  check (provider in ('openrouter', 'anthropic', 'openai', 'xai'));
