/**
 * Gap 60, the host link. The secret travels in the address after the "#", which a browser never sends to any server, so it
 * stays out of logs and referrers; the guest's page reads it and sends it as a header. These two are pure, so they are tested.
 */
export function hostLink(origin: string, pin: string, key: string): string {
  return origin.replace(/\/+$/, "") + "/host/" + encodeURIComponent(pin) + "#" + encodeURIComponent(key);
}

/** The secret in an address's fragment ("#key"), or null when there is none or it could not be one. */
export function keyFromHash(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  let key: string;
  try {
    key = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return /^[A-Za-z0-9_-]{20,100}$/.test(key) ? key : null;
}
