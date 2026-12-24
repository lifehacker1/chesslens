import { LessonList, useLessonNavigation, NextActivity } from "./LessonList";
import { useState } from "react";
import { Chess } from "chess.js";
import { LearnHeading } from "./LearnHeading";
import { TimedStudyBoard } from "./TimedStudyBoard";

const legalMate = new Chess();
for (const san of "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7".split(" "))
  legalMate.move(san);
export const skillPacks = [
  {
    name: "Forks",
    fen: "2r1k3/8/8/1N6/8/8/8/6K1 w - - 0 1",
    move: "b5d6",
    goal: "Fork the king and rook with your knight.",
  },
  {
    name: "Pins & Skewers",
    fen: "4k3/3n4/8/8/8/8/4B3/6K1 w - - 0 1",
    move: "e2b5",
    goal: "Pin the knight to its king with your bishop.",
  },
  {
    name: "Back-Rank Mates",
    fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
    move: "e1e8",
    goal: "Use the rook to mate on the back rank.",
  },
  {
    name: "Discovered Attacks",
    fen: "4k3/1r6/8/8/4B3/8/8/4R1K1 w - - 0 1",
    move: "e4b7",
    goal: "Win the rook while uncovering a rook check.",
  },
  {
    name: "Removing the Defender",
    fen: "3q1rk1/8/8/8/8/8/8/3Q1RK1 w - - 0 1",
    move: "f1f8",
    goal: "Capture the rook that guards the queen, with check.",
  },
  {
    name: "Classic Opening Traps",
    fen: legalMate.fen(),
    move: "c3d5",
    goal: "Finish Légal’s mating pattern with the knight.",
  },
];
export function skillPosition(
  pack: (typeof skillPacks)[number],
  black: boolean,
) {
  if (!black) return { fen: pack.fen, move: pack.move };
  const placement = pack.fen
    .split(" ")[0]
    .split("/")
    .reverse()
    .join("/")
    .replace(/[a-z]/gi, (p) =>
      p === p.toLowerCase() ? p.toUpperCase() : p.toLowerCase(),
    );
  return {
    fen: placement + " b - - 0 1",
    move: pack.move.replace(/[1-8]/g, (r) => String(9 - Number(r))),
  };
}
export function StarterSkills({
  visible,
  onBack,
  quickStart,
}: {
  visible: boolean;
  onBack: () => void;
  quickStart: boolean;
}) {
  const navigation = useLessonNavigation(visible, undefined, 4);
  const [index, setIndex] = useState(0);
  const [black, setBlack] = useState(false),
    [message, setMessage] = useState(""),
    [after, setAfter] = useState("");
  const pack = skillPacks[index];
  function select(next: number) {
    setIndex(next);
    setAfter("");
    setMessage("");
  }
  if (!quickStart && !navigation.studying)
    return (
      <LessonList
        title="Starter skills"
        back="Back to practice list"
        onBack={onBack}
        options={skillPacks.map((p, i) => ({ id: String(i), title: p.name }))}
        onSelect={(id) => {
          if (Number(id) !== index) select(Number(id));
          navigation.open(id);
        }}
      />
    );
  const position = skillPosition(pack, black);
  const next = skillPacks[(skillPacks.indexOf(pack) + 1) % skillPacks.length];
  return (
    <>
      <LearnHeading
        title={pack.name}
        back={quickStart ? "Back to practice list" : "Back to Starter skills"}
        onBack={quickStart ? onBack : navigation.back}
        detail={`${index + 1}/${skillPacks.length}`}
      />
      <section className="learning-card learn-board-panel classroom-board">
        <p className="learn-turn">
          {pack.goal} {black ? "Black" : "White"} to move.
        </p>
        <TimedStudyBoard
          key={pack.name + black}
          finished={!!after}
          fen={after || position.fen}
          flipped={black}
          label="Skill exercise board"
          navigation={{
            index,
            last: skillPacks.length - 1,
            unit: "lesson",
            onNavigate: select,
          }}
          onMove={
            after
              ? undefined
              : (m) => {
                  if (m !== position.move) {
                    setMessage("Try another move.");
                    return;
                  }
                  const game = new Chess(position.fen);
                  setAfter(game.move(m).after);
                  setMessage("Objective achieved.");
                }
          }
        />
        <p role="status">{message}</p>
        {after && (
          <NextActivity
            label={next.name}
            onClick={() => {
              select((index + 1) % skillPacks.length);
            }}
          />
        )}
        <button
          onClick={() => {
            setBlack(!black);
            setMessage("");
            setAfter("");
          }}
        >
          Practise as {black ? "White" : "Black"}
        </button>
      </section>
    </>
  );
}
