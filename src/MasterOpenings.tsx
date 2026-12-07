import { useState } from "react";
import { Chess, type Color } from "chess.js";
import { masterOpenings } from "./openingCatalogue";
import { MasterGameReplay, moveLabel } from "./MasterGameReplay";
import { StudyBoard } from "./StudyBoard";
import {
  ActionButton,
  ActionGroup,
  StatusBanner,
  TabStrip,
} from "./uiPrimitives";

function searchable(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

type Opening = (typeof masterOpenings)[number];
type Mode = "study" | "model" | "drill";

function OpeningLesson({
  opening,
  onBack,
  onPlay,
}: {
  opening: Opening;
  onBack: () => void;
  onPlay: (fen: string, side?: Color) => void;
}) {
  const [mode, setMode] = useState<Mode>("study");
  const [studyPly, setStudyPly] = useState(0);
  const [modelPly, setModelPly] = useState(0);
  const [side, setSide] = useState<Color>("w");
  const [drillPly, setDrillPly] = useState(0);
  const [candidate, setCandidate] = useState<{ fen: string; san: string }>();
  const [hint, setHint] = useState(false);
  const { line, fens, replay, checkpoints } = opening;
  const completed = drillPly === line.length;
  const isModel = mode === "model";
  const ply = isModel ? modelPly : studyPly;
  const setPly = isModel ? setModelPly : setStudyPly;
  const fen = (isModel ? replay.fens : fens)[ply];
  const next = line[drillPly];
  const drillFen = fens[drillPly];
  const checkpoint = checkpoints.find((item) => item.ply === ply);

  function resetDrill(color: Color) {
    setSide(color);
    setDrillPly(color === "w" ? 0 : 1);
    setHint(false);
    setCandidate(undefined);
  }

  function tryMove(uci: string) {
    if (!next || candidate) return;
    if (uci !== next.lan) {
      const board = new Chess(drillFen);
      const move = board.move(uci);
      setCandidate({ fen: move.after, san: move.san });
      return;
    }
    const afterReply = Math.min(drillPly + 2, line.length);
    setDrillPly(afterReply);
    setHint(false);
  }

  return (
    <section
      className="learning-card master-openings"
      aria-label={opening.name}
    >
      <ActionButton onClick={onBack}>All openings</ActionButton>
      <h2>{opening.name}</h2>
      <p className="muted">
        {opening.eco} · {opening.variation}
      </p>
      <p>
        <strong>White plan</strong> {opening.white}
      </p>
      <p>
        <strong>Black plan</strong> {opening.black}
      </p>
      <TabStrip<Mode>
        label="Opening activities"
        items={[
          { id: "study", label: "Study line" },
          { id: "model", label: "Model game" },
          { id: "drill", label: "Learn the line" },
        ]}
        active={mode}
        onSelect={setMode}
      />
      {mode === "drill" ? (
        <>
          <label className="opening-field">
            Practise as
            <select
              value={side}
              onChange={(event) => resetDrill(event.target.value as Color)}
            >
              <option value="w">White</option>
              <option value="b">Black</option>
            </select>
          </label>
          <StudyBoard
            play
            fen={drillFen}
            label="Opening drill board"
            flipped={side === "b"}
            last={line[drillPly - 1]}
            onMove={!completed && !candidate ? tryMove : undefined}
          />
          <StatusBanner>
            {completed
              ? "Line complete."
              : candidate
                ? `${candidate.san} is legal and leaves this study line. Retry, or play your continuation against Stockfish.${hint ? ` Hint · ${moveLabel(next)}.` : ""}`
                : hint
                  ? `Hint · ${moveLabel(next)} (from ${next.from} to ${next.to})`
                  : `${side === "w" ? "White" : "Black"} to move · ${drillPly}/${line.length} plies`}
          </StatusBanner>
          <ActionGroup aria-label="Opening drill actions">
            {candidate ? (
              <>
                <ActionButton onClick={() => setCandidate(undefined)}>
                  Retry move
                </ActionButton>
                <ActionButton onClick={() => setHint(true)} disabled={hint}>
                  Show hint
                </ActionButton>
                <ActionButton onClick={() => onPlay(candidate.fen, side)}>
                  Continue freely against Stockfish
                </ActionButton>
              </>
            ) : completed ? (
              <ActionButton onClick={() => onPlay(drillFen, side)}>
                Play the position against Stockfish
              </ActionButton>
            ) : (
              <ActionButton onClick={() => setHint(true)} disabled={hint}>
                Show hint
              </ActionButton>
            )}
            <ActionButton onClick={() => resetDrill(side)}>
              Restart line
            </ActionButton>
          </ActionGroup>
        </>
      ) : (
        <>
          {isModel && (
            <p>
              <strong>{opening.model.title}</strong> · {opening.model.result} ·{" "}
              <a href={opening.model.source} target="_blank" rel="noreferrer">
                Game source
              </a>
            </p>
          )}
          <MasterGameReplay
            label={isModel ? "Opening model game board" : "Opening study board"}
            moves={isModel ? replay.moves : line}
            fens={isModel ? replay.fens : fens}
            ply={ply}
            onPly={setPly}
          />
          <label className="opening-field">
            Jump to key position
            <select
              value={checkpoint ? ply : ""}
              onChange={(event) => setPly(Number(event.target.value))}
            >
              <option value="" disabled>
                Choose a move
              </option>
              {checkpoints.map(({ ply: point }) => (
                <option key={point} value={point}>
                  {moveLabel(line[point - 1])}
                </option>
              ))}
            </select>
          </label>
          {checkpoint && <p>{checkpoint.explanation}</p>}
          <ActionButton
            variant="primary"
            disabled={new Chess(fen).isGameOver()}
            onClick={() => onPlay(fen)}
          >
            Play the position against Stockfish
          </ActionButton>
        </>
      )}
    </section>
  );
}

export function MasterOpenings({
  onPlay,
}: {
  onPlay: (fen: string, side?: Color) => void;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>();
  const opening = masterOpenings.find(({ id }) => id === selected);
  const search = searchable(query.trim());
  const matches = masterOpenings.filter(({ name, eco, variation }) =>
    searchable(`${name} ${variation} ${eco}`).includes(search),
  );

  if (opening) {
    return (
      <OpeningLesson
        opening={opening}
        onPlay={onPlay}
        onBack={() => setSelected(undefined)}
      />
    );
  }

  return (
    <section
      className="learning-card master-openings"
      aria-label="Master Openings"
    >
      <h2>Master Openings</h2>
      <label className="opening-field">
        Search openings
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name or ECO code"
        />
      </label>
      <div className="master-games-list">
        {matches.map(({ id, name, eco, variation, line, white, black }) => (
          <ActionButton
            key={id}
            className="master-game-row"
            onClick={() => setSelected(id)}
          >
            <span className="master-game-row-text">
              <strong>
                {name} · {eco}
              </strong>
              <small>
                {variation} · {line.slice(0, 6).map(moveLabel).join(" ")}
              </small>
              <small>
                White {white} Black {black}
              </small>
            </span>
            <span className="master-game-chevron" aria-hidden="true">
              ›
            </span>
          </ActionButton>
        ))}
        {!matches.length && <p role="status">No openings match your search.</p>}
      </div>
    </section>
  );
}
