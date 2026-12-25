// Models for every OpenRouter call in this codebase, first choice first. OpenRouter moves to the
// next one on rate limits, moderation or downtime, and bills only for the model that answered.
// `models` is a field of the request itself. `extra_body` is only for the Python SDK: this one
// sends it as it is, and OpenRouter ignores it.
// https://openrouter.ai/docs/guides/routing/model-fallbacks
export const OPENROUTER_MODELS = [
  'anthropic/claude-haiku-4.5',
  'anthropic/claude-haiku-5.5',
  'openai/gpt-4o-mini',
] as const;

/** `first`, then the rest of the list, as fields to spread into a request. */
export const withFallbacks = (first: string = OPENROUTER_MODELS[0]) => ({
  model: first,
  models: [first, ...OPENROUTER_MODELS.filter((m) => m !== first)],
});
