// Keep the original twelve IDs isolated so an older installed build can still
// read its existing progress after the new lessons have been completed.
export const advancedTacticsProgressKey = "chesslens-advanced-tactics-v1";
export const promotionTacticsProgressKey = "chesslens-promotion-tactics-v1";

export const legacyTacticIds = [
  "opera-queen-brilliancy",
  "quiet-queen-en-prise",
  "bodens-mate-sacrifice",
  "anastasia-double-sacrifice",
  "smothered-legacy",
  "greek-gift-sacrifice",
  "reti-double-check-brilliancy",
  "defensive-stalemate-brilliance",
  "zwischenzug-rook-check",
  "windmill-queen-harvest",
  "interference-back-rank",
  "damiano-clearance-brilliancy",
] as const;
export const promotionTacticIds = [
  "knight-promotion-mate",
  "rook-promotion-mate",
] as const;

function validIds(value: unknown, ids: readonly string[]): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= ids.length &&
    value.every((id) => typeof id === "string" && ids.includes(id))
  );
}
export function isAdvancedTacticsProgress(value: unknown): value is string[] {
  return validIds(value, legacyTacticIds);
}
export function isPromotionTacticsProgress(value: unknown): value is string[] {
  return (
    validIds(value, promotionTacticIds) && new Set(value).size === value.length
  );
}
export function isPromotionTactic(id: string) {
  return (promotionTacticIds as readonly string[]).includes(id);
}
