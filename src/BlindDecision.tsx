import { useEffect, useState } from "react";
import { formatPlayTime } from "./playClock";
import { LearnBoardControls, LearnBoardPanel } from "./LearnBoardActions";
import { StudyBoard } from "./StudyBoard";
import { ActionButton } from "./uiPrimitives";

export function BlindDecision({
  fen,
  black,
  deadline,
  submit,
  cancel,
  prompt = "Find your opponent’s threat. Commit one move.",
  cancelLabel = "End attempt",
}: {
  fen: string;
  black: boolean;
  deadline: number;
  submit: (uci?: string) => void;
  cancel: () => void;
  prompt?: string;
  cancelLabel?: string;
}) {
  const [now, setNow] = useState(Date.now);
  const [flipped, setFlipped] = useState(black);
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => {
    if (now >= deadline) submit();
  }, [deadline, now, submit]);
  return (
    <>
      <div className="learn-training-copy">
        <h3>{black ? "Black" : "White"} to move</h3>
        <p className="muted" role="timer" aria-label="Decision time remaining">
          {formatPlayTime(Math.max(0, deadline - now))}
        </p>
        <p>{prompt}</p>
      </div>
      <LearnBoardPanel>
        <StudyBoard
          label="Championship training board"
          fen={fen}
          flipped={flipped}
          onMove={(uci) => submit(Date.now() < deadline ? uci : undefined)}
        />
        <LearnBoardControls
          flipped={flipped}
          onFlip={() => setFlipped(!flipped)}
        />
      </LearnBoardPanel>
      <ActionButton onClick={cancel}>{cancelLabel}</ActionButton>
    </>
  );
}
