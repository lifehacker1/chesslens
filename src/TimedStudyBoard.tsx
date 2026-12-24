import {
  useEffect,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import { StudyBoard } from "./StudyBoard";
import { formatPlayTime } from "./playClock";
import {
  LearnBoardControls,
  LearnBoardPanel,
  type LearnBoardNavigation,
} from "./LearnBoardActions";

export function TimedStudyBoard({
  finished,
  onReview,
  navigation,
  belowBoardControls,
  ...board
}: ComponentProps<typeof StudyBoard> & {
  finished: boolean;
  onReview?: () => void;
  navigation?: LearnBoardNavigation;
  belowBoardControls?: ReactNode;
}) {
  const [minutes, setMinutes] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("chesslens-study-minutes"));
      return [1, 3, 5, 10].includes(saved) ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [start, setStart] = useState(Date.now),
    [now, setNow] = useState(start),
    [moves, setMoves] = useState(0);
  const [reversed, setReversed] = useState(false);
  const flipped = Boolean(board.flipped) !== reversed;
  const elapsed = Math.max(0, now - start);
  const expired = minutes > 0 && elapsed >= minutes * 60000;
  function reset() {
    const time = Date.now();
    setStart(time);
    setNow(time);
    setMoves(0);
  }
  useEffect(() => {
    if (!minutes || finished || expired) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [finished, expired, minutes]);
  useEffect(() => {
    if (!finished) reset();
    else setNow(Date.now());
  }, [finished]);
  function changeTimer(value: number) {
    setMinutes(value);
    try {
      localStorage.setItem("chesslens-study-minutes", String(value));
    } catch {}
    reset();
  }
  const clock = (
    <div className="study-clock">
      <div className="lesson-timer" role="group" aria-label="Exercise timer">
        {[0, 1, 3, 5, 10].map((n) => (
          <button
            key={n}
            type="button"
            disabled={finished}
            aria-pressed={minutes === n}
            aria-label={n ? n + " min" : "Untimed"}
            onClick={() => {
              if (n !== minutes) changeTimer(n);
            }}
          >
            {n && n === minutes && !finished ? (
              <span role="timer">
                {formatPlayTime(Math.max(0, minutes * 60000 - elapsed))}
              </span>
            ) : n ? (
              n + "m"
            ) : (
              "Untimed"
            )}
          </button>
        ))}
      </div>
      {(finished || expired) && (
        <span role="status">
          {finished ? "Completed" : "Time expired"} · {moves}{" "}
          {moves === 1 ? "move" : "moves"} tried · {formatPlayTime(elapsed)}
        </span>
      )}
      {expired && !finished && <button onClick={reset}>Restart timer</button>}
    </div>
  );
  return (
    <LearnBoardPanel>
      <StudyBoard
        {...board}
        flipped={flipped}
        onMove={
          board.onMove && !expired
            ? (move) => {
                if (minutes && Date.now() - start >= minutes * 60000) {
                  setNow(Date.now());
                  return;
                }
                setMoves((n) => n + 1);
                board.onMove?.(move);
              }
            : undefined
        }
      />
      <LearnBoardControls
        flipped={flipped}
        onFlip={() => setReversed(!reversed)}
        onReview={onReview}
        navigation={navigation}
      />
      {belowBoardControls && (
        <div className="exercise-controls">{belowBoardControls}</div>
      )}
      {clock}
    </LearnBoardPanel>
  );
}
