/** Stockton's published palette: stockton.edu/relations/brand-guide/brand-colors.html */
export const PALETTE = {
  black: "#000000",
  white: "#ffffff",
  blue: "#79bde9",
  yellow: "#ffc423",
  navy: "#002a5c",
  royal: "#0069aa",
  ochre: "#ce8e00",
  rust: "#86431e",
  bark: "#6c4d23",
  umber: "#512b1b",
  silver: "#a7a9ac",
  sand: "#ecdfa8",
  peach: "#f1cea4",
  lime: "#d5e03c",
  moss: "#b1bb1e",
  orange: "#e36e1e",
  apricot: "#fba25e",
} as const;

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** A tint between two palette colors, so shading and haze stay in the family. */
export function mix(from: string, to: string, amount: number, alpha = 1): string {
  const [a, b] = [channels(from), channels(to)];
  const [red, green, blue] = a.map((value, i) => Math.round(value + (b[i]! - value) * amount));
  return `rgb(${red} ${green} ${blue} / ${alpha})`;
}
