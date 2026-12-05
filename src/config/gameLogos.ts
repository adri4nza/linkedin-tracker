/** Display order shared by Analytics, Results and the dashboard. */
export const GAME_ORDER = ['Zip', 'Tango', 'Queens', 'Mini Sudoku', 'Patches', 'Sumbreak'] as const;
export type GameName = (typeof GAME_ORDER)[number];

export const SUMBREAK_REQUIRED_FROM = '2026-12-04';
export const EDITION_TO_DAY = {
  Zip: 20164,
  Tango: 20003,
  Queens: 19843,
  'Mini Sudoku': 20311,
  Patches: 20529,
  Sumbreak: 20774,
} satisfies Record<GameName, number>;

/**
 * Maps each minigame name (exact string as stored in GameRecord.Juego) to its
 * public logo path. Paths are absolute from the web root so Vite serves them
 * directly from /public without any import overhead.
 *
 * Keys are lowercase-trimmed to match the normalisation used everywhere else
 * in the codebase (row.Juego?.trim().toLowerCase()).
 */
const GAME_LOGOS: Record<Lowercase<GameName>, string> = {
  zip:          '/zip-logo.png',
  tango:        '/tango-logo.jpg',
  queens:       '/queens-logo.png',
  'mini sudoku': '/mini_sudoku-logo.jpg',
  patches:      '/patches-logo.png',
  sumbreak:     '/sumbreak-icon.png',
};

/**
 * Returns the logo path for a given game name, or undefined when not found.
 * Normalises the input the same way the rest of the codebase does.
 */
export function getGameLogo(gameName: string): string | undefined {
  const key = gameName.trim().toLowerCase();
  return Object.hasOwn(GAME_LOGOS, key) ? GAME_LOGOS[key as Lowercase<GameName>] : undefined;
}
