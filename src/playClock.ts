export const fiveMinutes = 5 * 60_000;
export type ClockSide = "w" | "b";
export type PlayClock = {
  initialMs: number;
  remaining: Record<ClockSide, number>;
  startedAt: number | null;
};

export function startPlayClock(initialMs: number, now: number): PlayClock {
  return {
    initialMs,
    remaining: { w: initialMs, b: initialMs },
    startedAt: now,
  };
}

export function clockRemaining(clock: PlayClock, turn: ClockSide, now: number) {
  const remaining = { ...clock.remaining };
  if (clock.startedAt !== null) {
    remaining[turn] = Math.max(
      0,
      remaining[turn] - Math.max(0, now - clock.startedAt),
    );
  }
  return remaining;
}

export function updatePlayClock(
  clock: PlayClock,
  turn: ClockSide,
  now: number,
  running: boolean,
): PlayClock {
  return {
    ...clock,
    remaining: clockRemaining(clock, turn, now),
    startedAt: running ? now : null,
  };
}

export function formatPlayTime(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
