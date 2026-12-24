import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { usePortraitPhone } from "./usePortraitPhone";
import { LearnHeading } from "./LearnHeading";
import { LessonList, useLessonNavigation } from "./LessonList";
import { NextActivity } from "./LessonPicker";
import { LearnExerciseActions } from "./LearnBoardActions";
import { TimedStudyBoard } from "./TimedStudyBoard";
import { legalLine } from "./learning";
import {
  middlegameLessons,
  middlegameModules,
  solvesMiddlegameLesson,
  type MiddlegameLesson,
  type MiddlegameModule,
} from "./middlegameLessons";
import type { PlayHandoff } from "./PlayGame";
import type { PlayPracticeSource } from "./playStorage";
import { StatusBanner, TabStrip } from "./uiPrimitives";

export function MiddlegameClassroom({
  visible,
  completed,
  onComplete,
  onBack,
  onFinish,
  onPlay,
  restore,
}: {
  visible: boolean;
  completed: string[];
  onComplete: (next: string[]) => void;
  onBack: () => void;
  onFinish: () => void;
  onPlay?: (handoff: PlayHandoff) => void;
  restore?: {
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "middlegame" }>;
  };
}) {
  const portrait = usePortraitPhone();
  const navigation = useLessonNavigation(visible, restore);
  const [moduleFilter, setModuleFilter] = useState<"all" | MiddlegameModule>(
    "all",
  );
  const [id, setId] = useState(middlegameLessons[0].id);
  const [step, setStep] = useState(0);
  const [fen, setFen] = useState(middlegameLessons[0].fen);
  const [hint, setHint] = useState(false);
  const [message, setMessage] = useState("");

  const visibleLessons =
    moduleFilter === "all"
      ? middlegameLessons
      : middlegameLessons.filter((l) => l.module === moduleFilter);

  const lesson = visibleLessons.find((l) => l.id === id) ?? visibleLessons[0]!;

  useEffect(() => {
    if (!restore) return;
    const found = middlegameLessons.find(
      (l) => l.id === restore.source.lessonId,
    );
    if (!found) return;
    setModuleFilter("all");
    setId(found.id);
    const steps = legalLine(found.fen, [
      found.answer,
      ...(found.continuation ?? []),
    ]);
    setStep(
      restore.source.fen === found.fen
        ? 0
        : Math.max(1, steps.findIndex((m) => m.fen === restore.source.fen) + 1),
    );
    try {
      setFen(new Chess(restore.source.fen).fen());
    } catch {
      setFen(found.fen);
    }
    setMessage("");
    setHint(false);
  }, [restore?.nonce]);

  const lessonIdx = visibleLessons.findIndex((l) => l.id === lesson.id);
  const allIdx = middlegameLessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = [
    ...middlegameLessons.slice(allIdx + 1),
    ...middlegameLessons.slice(0, allIdx),
  ].find((l) => !completed.includes(l.id));

  const line = [lesson.answer, ...(lesson.continuation ?? [])];
  const lessonTurn = new Chess(lesson.fen).turn();

  function selectLesson(next: MiddlegameLesson) {
    setStep(0);
    setId(next.id);
    setFen(next.fen);
    setMessage("");
    setHint(false);
  }

  if (!navigation.studying)
    return (
      <LessonList
        title="Middlegames"
        onBack={onBack}
        progress={`${completed.length} of ${middlegameLessons.length} lessons completed on this device.`}
        options={visibleLessons.map((l) => ({
          id: l.id,
          title: l.name.split(" · ")[0],
          detail: l.name.split(" · ")[1] ?? l.moduleLabel,
          completed: completed.includes(l.id),
        }))}
        onSelect={(next) => {
          if (next !== id)
            selectLesson(middlegameLessons.find((l) => l.id === next)!);
          navigation.open(next);
        }}
      >
        <TabStrip
          className="lesson-filters"
          label="Middlegame module"
          active={moduleFilter}
          items={middlegameModules}
          onSelect={setModuleFilter}
        />
      </LessonList>
    );
  return (
    <>
      <LearnHeading
        title={lesson.name}
        back="Back to Middlegames"
        onBack={navigation.back}
        detail={`${lessonIdx + 1}/${visibleLessons.length}`}
      />
      <section className="learning-card learn-board-panel classroom-board">
        {!portrait && <p>{lesson.text}</p>}
        <p className="learn-turn">
          {lessonTurn === "w" ? "White" : "Black"} to move
          {completed.includes(lesson.id) ? " · Completed ✓" : ""}
        </p>
        <TimedStudyBoard
          key={`middlegame-${lesson.id}`}
          timerButtons
          label="Middlegame study board"
          navigation={{
            index: lessonIdx,
            last: visibleLessons.length - 1,
            unit: "lesson",
            onNavigate: (index) => selectLesson(visibleLessons[index]),
          }}
          finished={step >= line.length}
          fen={fen}
          flipped={lessonTurn === "b"}
          onMove={
            step >= line.length
              ? undefined
              : (move) => {
                  const ok =
                    step === 0
                      ? solvesMiddlegameLesson(lesson, move)
                      : line[step] === move;
                  if (!ok) {
                    const refutation =
                      step === 0 ? lesson.refutations?.[move] : undefined;
                    setMessage(
                      refutation ??
                        "Try another legal move that carries out the strategic plan.",
                    );
                    return;
                  }
                  const board = new Chess(fen);
                  board.move({
                    from: move.slice(0, 2),
                    to: move.slice(2, 4),
                    promotion: move[4],
                  });
                  if (line[step + 1]) {
                    const reply = line[step + 1];
                    board.move({
                      from: reply.slice(0, 2),
                      to: reply.slice(2, 4),
                      promotion: reply[4],
                    });
                  }
                  setFen(board.fen());
                  const nextStep = Math.min(step + 2, line.length);
                  setStep(nextStep);
                  if (nextStep === line.length) {
                    setMessage("Strategic plan achieved.");
                    if (!completed.includes(lesson.id)) {
                      onComplete([...new Set([...completed, lesson.id])]);
                    }
                  } else {
                    setMessage(
                      "Your opponent replied. Follow through on the plan.",
                    );
                  }
                }
          }
        />
        {message && <StatusBanner>{message}</StatusBanner>}
        {portrait && (
          <details key={`mg-idea-${lesson.id}`} className="learn-disclosure">
            <summary>Lesson idea</summary>
            <p>{lesson.text}</p>
          </details>
        )}
        {step >= line.length && (
          <NextActivity
            label={nextLesson?.name ?? "Endgame classroom"}
            onClick={() => {
              if (nextLesson) {
                if (
                  moduleFilter !== "all" &&
                  nextLesson.module !== moduleFilter
                ) {
                  setModuleFilter("all");
                }
                selectLesson(nextLesson);
              } else {
                onFinish();
              }
            }}
          />
        )}
        <LearnExerciseActions label="Middlegame lesson actions">
          <button type="button" onClick={() => setHint(true)}>
            Lesson hint
          </button>
          <button
            type="button"
            onClick={() => {
              setStep(0);
              setFen(lesson.fen);
              setMessage("");
              setHint(false);
            }}
          >
            Restart lesson
          </button>
          {onPlay && (
            <button
              type="button"
              disabled={new Chess(fen).isGameOver()}
              onClick={() =>
                onPlay({
                  fen,
                  preferredSide: lessonTurn,
                  sessionType: "position-practice",
                  practiceSource: {
                    kind: "middlegame",
                    label: `Middlegames · ${lesson.name}`,
                    lessonId: lesson.id,
                    fen,
                  },
                })
              }
            >
              Play vs Stockfish
            </button>
          )}
        </LearnExerciseActions>
        {hint && <p>{lesson.hint}</p>}
      </section>
    </>
  );
}
