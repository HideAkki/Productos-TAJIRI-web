// Next expands .env.local references, but a deployment may supply the literal name.
function resolveSetting(
  value: string | undefined,
  name: string,
  shared: string | undefined,
) {
  const setting = value?.trim();
  if (!setting) return shared?.trim();
  return setting === name ||
    setting === "$" + name ||
    setting === "${" + name + "}"
    ? shared?.trim()
    : setting;
}

export function resolveStoreUrl() {
  return resolveSetting(
    process.env.NEXT_PUBLIC_STORE_SUPABASE_URL,
    "NEXT_PUBLIC_SUPABASE_URL",
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
}
export const storePublicKey = resolveSetting(
  process.env.NEXT_PUBLIC_STORE_SUPABASE_KEY,
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

export function validStoreUrl(url: string | undefined): url is string {
  return !!url && /^https?:\/\//i.test(url) && URL.canParse(url);
}
