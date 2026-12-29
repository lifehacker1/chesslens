export const dailyMoveMs = 24 * 60 * 60_000;
export const fiveMinutes = 5 * 60_000;
// Reader compatibility is deployed before the new preset becomes selectable.
// Keep this exact tuple supported if the future UI exposure is rolled back.
export const classicalTrainingTimeControl = {
  id: "sixty-thirty",
  label: "60 min + 30 sec",
  initialMs: 3_600_000,
  incrementMs: 30_000,
} as const;

export const playTimeControls = [
  { id: "one", label: "1 min", initialMs: 60_000, incrementMs: 0 },
  { id: "two-one", label: "2+1", initialMs: 120000, incrementMs: 1000 },
  {
    id: "daily",
    label: "1 day per move",
    initialMs: dailyMoveMs,
    incrementMs: 0,
  },
  { id: "three", label: "3 min", initialMs: 180_000, incrementMs: 0 },
  {
    id: "three-two",
    label: "3 min + 2 sec",
    initialMs: 180_000,
    incrementMs: 2_000,
  },
  {
    id: "five",
    label: "5 min per side",
    initialMs: fiveMinutes,
    incrementMs: 0,
  },
  { id: "ten", label: "10 min", initialMs: 600_000, incrementMs: 0 },
  {
    id: "fifteen-ten",
    label: "15 min + 10 sec",
    initialMs: 900_000,
    incrementMs: 10_000,
  },
  { id: "thirty", label: "30 min", initialMs: 1_800_000, incrementMs: 0 },
  classicalTrainingTimeControl,
] as const;

export function isSupportedPlayClock(initialMs: unknown, incrementMs: unknown) {
  return (
    (initialMs === classicalTrainingTimeControl.initialMs &&
      incrementMs === classicalTrainingTimeControl.incrementMs) ||
    playTimeControls.some(
      (p) => p.initialMs === initialMs && p.incrementMs === incrementMs,
    )
  );
}

export type ClockSide = "w" | "b";
export type PlayClock = {
  initialMs: number;
  incrementMs?: number;
  remaining: Record<ClockSide, number>;
  startedAt: number | null;
};

export type ElapsedPlayClock = {
  spent: Record<ClockSide, number>;
  startedAt: number | null;
};

export function startElapsedPlayClock(
  startedAt: number | null,
): ElapsedPlayClock {
  return { spent: { w: 0, b: 0 }, startedAt };
}

export function elapsedPlayTime(
  clock: ElapsedPlayClock,
  turn: ClockSide,
  now: number,
) {
  const spent = { ...clock.spent };
  if (clock.startedAt !== null)
    spent[turn] += Math.max(0, now - clock.startedAt);
  return spent;
}

export function formatElapsedPlayTime(ms: number) {
  return formatPlayTime(Math.floor(ms / 1000) * 1000);
}

export function startPlayClock(
  initialMs: number,
  now: number,
  incrementMs = 0,
): PlayClock {
  return {
    initialMs,
    ...(incrementMs ? { incrementMs } : {}),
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
