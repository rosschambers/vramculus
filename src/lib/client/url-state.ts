import { parseSetup } from "@/lib/core";
import type { ParseResult, Setup } from "@/lib/core";

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Serialize a Setup into a URL-hash-safe string (R10). */
export function encodeSetup(setup: Setup): string {
  return toBase64Url(JSON.stringify(setup));
}

/** Decode and validate a Setup from a hash string. Never throws. */
export function decodeSetup(encoded: string): ParseResult<Setup> {
  try {
    const json = JSON.parse(fromBase64Url(encoded));
    return parseSetup(json);
  } catch {
    return { ok: false, error: "Could not decode share link." };
  }
}
