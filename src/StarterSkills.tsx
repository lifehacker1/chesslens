import { NextActivity } from "./LessonPicker";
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
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (v: string | null) => void;
}) {
  const [black, setBlack] = useState(false),
    [message, setMessage] = useState(""),
    [after, setAfter] = useState("");
  const pack = skillPacks.find((p) => p.name === selected);
  if (!pack)
    return (
      <details className="learning-card learn-disclosure practice-starter-skills">
        <summary>Starter skills</summary>
        <div className="skill-packs">
          {skillPacks.map((p) => (
            <button key={p.name} onClick={() => onSelect(p.name)}>
              {p.name}
            </button>
          ))}
        </div>
      </details>
    );
  const position = skillPosition(pack, black);
  const next = skillPacks[(skillPacks.indexOf(pack) + 1) % skillPacks.length];
  return (
    <section className="learning-card">
      <LearnHeading
        title={pack.name}
        back="Back to practice list"
        onBack={() => onSelect(null)}
      />
      <p>
        {pack.goal} {black ? "Black" : "White"} to move.
      </p>
      <TimedStudyBoard
        key={pack.name + black}
        finished={!!after}
        fen={after || position.fen}
        flipped={black}
        label="Skill exercise board"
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
            setAfter("");
            setMessage("");
            onSelect(next.name);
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
  );
}
