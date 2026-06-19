/** Per-instance segment colors, ported from prototype/index.html. */
export const INSTANCE_COLORS = [
  "#58a6ff",
  "#3fb950",
  "#d29922",
  "#bc8cff",
  "#f778ba",
  "#39c5cf",
  "#ff7b72",
  "#a5d6ff",
];

export function instanceColor(index: number): string {
  return INSTANCE_COLORS[index % INSTANCE_COLORS.length];
}
