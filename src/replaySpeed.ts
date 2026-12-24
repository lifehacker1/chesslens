export const replaySpeeds = ["0.5", "1", "1.5", "2", "3"] as const;
export type ReplaySpeed = (typeof replaySpeeds)[number];
export function isReplaySpeed(value: unknown): value is ReplaySpeed {
  return replaySpeeds.some((speed) => speed === value);
}
