/** Display formatting helpers. These format core-provided numbers; they do no modeling. */

export function gb(mib: number): string {
  return (mib / 1024).toFixed(1);
}

export function gb2(mib: number): string {
  return (mib / 1024).toFixed(2);
}

export function ctxLabel(tokens: number): string {
  return tokens >= 1024 ? `${tokens / 1024}K` : `${tokens}`;
}

export function formatTokensPerSecond(tps: number): string {
  return tps >= 10 ? Math.round(tps).toString() : tps.toFixed(1);
}
