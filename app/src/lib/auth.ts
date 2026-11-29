// Tiny shared-password gate. Works in both edge middleware and node routes (Web Crypto).
export async function authToken() {
  const data = new TextEncoder().encode("luna-app:" + (process.env.APP_PASSWORD || ""));
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
