/** Pure helpers for mapping Hugging Face GGUF filenames. No I/O. */

const QUANT_SEGMENT = /^(i?q\d[\w]*|bf16|f16|f32)$/i;

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

export function isMmproj(path: string): boolean {
  const name = basename(path).toLowerCase();
  return name.startsWith("mmproj") && name.endsWith(".gguf");
}

/**
 * Extract the quant label (e.g. "Q4_K_M") from a GGUF filename, or null if the
 * file is not a quant weight (mmproj, imatrix, docs, ...).
 */
export function parseQuantLabel(path: string): string | null {
  const name = basename(path);
  if (!name.toLowerCase().endsWith(".gguf")) return null;
  if (isMmproj(name)) return null;

  const stem = name.slice(0, -".gguf".length);
  const segments = stem.split("-");
  for (let i = segments.length - 1; i >= 0; i--) {
    if (QUANT_SEGMENT.test(segments[i])) return segments[i];
  }
  return null;
}

/** Bytes to MiB, rounded to one decimal. */
export function bytesToMiB(bytes: number): number {
  return Math.round((bytes / 1048576) * 10) / 10;
}
