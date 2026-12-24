export function isExactPgnDate(value: string | undefined): boolean;
export function canonicalGameFingerprint(
  headers: Record<string, string>,
  moveHash: string,
): string;
export function stripThirdPartyAnnotations(rawPgn: string): string;
export function sha256Hex(bufferOrText: string | Uint8Array): string;
export function verifyAndNormalizeScore(
  rawPgn: string,
  expectedResult?: string,
): {
  pgn: string;
  plies: number;
  ucis: string[];
  fens: string[];
  moveHash: string;
  headers: Record<string, string>;
  endgame: "pawn" | "rook" | "queen" | "minor" | "mixed" | null;
};
export function buildOpeningMatcher(
  openingsList: ReadonlyArray<{ eco: string; name: string; position: string }>,
): (
  fens: readonly string[],
  fallbackEco?: string,
  fallbackOpening?: string,
) => { eco: string; name: string } | undefined;
export function shardEventGames<
  T extends { id: string; event: string; shard?: string },
>(
  entries: ReadonlyArray<{ metadata: T; pgn: string }>,
  maxGamesPerShard?: number,
): {
  shards: Map<string, Record<string, string>>;
  games: Array<T & { shard?: string }>;
};
