export function isStoreVisible() {
  return process.env.NODE_ENV === "development" || process.env.TAJIRI_STORE_MODE === "sandbox";
}
