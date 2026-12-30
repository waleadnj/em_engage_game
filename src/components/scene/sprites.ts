/**
 * Original pixel art. The osprey is drawn from the living bird, not from Stockton's logo,
 * "S" symbol or athletics marks, which must never be redrawn.
 */

/** Stockton's published palette: stockton.edu/relations/brand-guide/brand-colors.html */
export const PALETTE = {
  black: "#000000",
  white: "#ffffff",
  blue: "#79bde9",
  yellow: "#ffc423",
  navy: "#002a5c",
  royal: "#0069aa",
  maroon: "#822433",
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

const INK: Record<string, string> = {
  k: PALETTE.black,
  b: PALETTE.umber,
  m: PALETTE.rust,
  w: PALETTE.white,
  g: PALETTE.silver,
  y: PALETTE.yellow,
  s: PALETTE.blue,
  r: PALETTE.royal,
  n: PALETTE.navy,
  d: "#6c6f70",
  o: PALETTE.orange,
};

export type Sprite = readonly string[];

export const PERCHED: Sprite = [
  "......kkkkk.....",
  ".....kwwwwwk....",
  "....kwwwwwwwk...",
  "....kwwkkkykkk..",
  "....kkkkkkkkggk.",
  "....kwwwwwwkkgk.",
  "...kbwwwwwwk.k..",
  "..kbbbwwwwwk....",
  "..kbmbbwwwwwk...",
  ".kbbbmbwwwwwk...",
  ".kbmbbbbwwwwk...",
  ".kbbbmbbwwwwk...",
  ".kbmbbbbwwwk....",
  ".kbbbmbbkwwk....",
  "..kbbbbk.kyk....",
  "..kbbbk..kyyk...",
  ".kbbbk..........",
  ".kkkk...........",
];

export const BODY: Sprite = [
  "......................kkkkk.....",
  "....................kkwwwwwk....",
  "kkkk..........kkkkkkwwwwwwwwk...",
  "kbbbkkkk..kkkkbbbbbbkkkkkkykkk..",
  "kmbmbbbbkkbbbbbbbbbbbwwwkkkkggk.",
  ".kgwgwwwwbbbbbbbwwwwwwwwwwwkkgk.",
  "..kkkkkwwwwwwwwwwwwwwwwkkkk.kk..",
  ".......kkkwwwwwwwwwkkkk.........",
  "..........kkkkkkkkk.............",
];

export const WING_UP: Sprite = [
  "kk..................",
  "kbkk................",
  "kbbbk...............",
  ".kbmbkk.............",
  ".kgbbbbk............",
  "..kbbmbbkk..........",
  "..kgbbbbmbk.........",
  "...kwbbbbbbkk.......",
  "...kgwbbmbbbbk......",
  "....kgwbbbbmbbk.....",
  ".....kgwbbbbbbbk....",
  "......kgwwbbmbbbk...",
  ".......kkgwbbbbbk...",
  ".........kkbbbbbk...",
];

export const WING_MID: Sprite = [
  "kkkkkkk.............",
  "kbbmbbbkkkkk........",
  ".kkgbbbbbmbbkkkk....",
  "...kkkwwbbbbbmbbk...",
  "......kkkkbbbbbbk...",
];

export const WING_DOWN: Sprite = [
  "........kkbbbbbbk...",
  "......kkbbbmbbbbk...",
  ".....kbbbbbbbbbk....",
  "....kbbmbbbbwwk.....",
  "...kbbbbbbwwgk......",
  "..kbbbmbwwgkk.......",
  "..kbbbwwgkk.........",
  ".kbbwwgkk...........",
  ".kbwgkk.............",
  "kbgkk...............",
  "kkk.................",
];

export const FISH: Sprite = [
  "k....kkkk...",
  "sk.kkssssk..",
  "ssksrsssksk.",
  "sssrssswwsk.",
  "sskwwwwwwk..",
  "sk.kkwwkk...",
  "k....kk.....",
];

/** The same fish in gold, so it stands out against the lake. */
export const GOLD_FISH: Sprite = FISH.map((row) => row.replaceAll("s", "y").replaceAll("r", "o"));

export const CLOUD: Sprite = [
  "..........wwwwww............",
  "......wwwwwwwwwwww..wwww....",
  "....wwwwwwwwwwwwwwwwwwwwww..",
  "..wwwwwwwwwwwwwwwwwwwwwwwwww",
  "wwwwwwwwwwwwwwwwwwwwwwwwwwww",
];

export const GULL: readonly [Sprite, Sprite] = [
  [
    "......kk......kk....",
    ".....kggk....kgk....",
    ".....kgggk..kggk....",
    "..kkk.kgggkkggk.....",
    ".kwwwkkwwwwwwwkkkk..",
    "okwkwwwwwwwwwwwwggk.",
    ".okkwwwwwwwwwwkkkkk.",
    "...kkkkkkkkkkk......",
  ],
  [
    "....................",
    "....................",
    "....................",
    "..kkk...............",
    ".kwwwkkkkkkkkkkkkk..",
    "okwkwwwgggggwwwwggk.",
    ".okkwwkgggggkkkkkkk.",
    "...kkkkgggkgk.......",
    "......kggk.kk.......",
    "......kkk...........",
  ],
];

export const STORM: Sprite = [
  "..............ddddddddd.................",
  "...........dddddddddddddd...............",
  ".....dddd.dddddddddddddddd...ddddd......",
  "...dddddddddddddddddddddddddddddddddd...",
  "..dddddddddddddddddddddddddddddddddddd..",
  ".dddddddddddddddddddddddddddddddddddddd.",
  "dddddddddddddddddddddddddddddddddddddddd",
  "nddddddddddddddddddddddddddddddddddddddn",
  "nnnddddddnnnnddddddddddnnnnndddddddddnnn",
  ".nnnnnnnnnnnnnnnnddnnnnnnnnnnnnnnnnnnnn.",
  "...nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn...",
  "......nnnnnnn..nnnnnnnnnnnn...nnnnn.....",
];

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number) {
  sprite.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = INK[row[dx]!];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x) + dx, Math.round(y) + dy, 1, 1);
    }
  });
}
