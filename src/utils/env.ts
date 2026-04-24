const isEncoded = import.meta.env.VITE_AZURE_ENCODED === "true";

function base64Decode(encoded: string): string {
  return atob(encoded);
}

/**
 * Read an env variable and Base64-decode it if VITE_AZURE_ENCODED is true.
 * Falls back to the raw value if decoding fails.
 */
export function decodeEnv(key: string): string {
  const raw = (import.meta.env[key] as string) || "";
  if (!raw || !isEncoded) return raw;
  try {
    return base64Decode(raw);
  } catch {
    return raw;
  }
}
