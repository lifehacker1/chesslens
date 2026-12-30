import { ListNumber } from "./ListNumber";
import { NextActivity, useListReturn } from "./LessonList";
import { usePortraitPhone } from "./usePortraitPhone";
import { GamePlayers } from "./GameWinner";
import { LearnExerciseActions } from "./LearnBoardActions";
import { TimedStudyBoard } from "./TimedStudyBoard";
import { useEffect, useState } from "react";
import { Chess, type Color, type Move } from "chess.js";
import { masterOpenings, type OpeningRepertoire } from "./openingCatalogue";
import { MasterGameReplay, moveLabel } from "./MasterGameReplay";
import { GameIcon } from "./GameIcon";
import { LearnHeading } from "./LearnHeading";
import { useHistoryBack } from "./appHistory";
import type { PlayPracticeSource } from "./playStorage";
import type { PlayHandoff } from "./PlayGame";
import { ActionButton, StatusBanner, TabStrip } from "./uiPrimitives";

function searchable(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

type Opening = (typeof masterOpenings)[number];
type Mode = "study" | "model" | "drill";
export type OpeningPreview = {
  id: string;
  fen: string;
  flipped: boolean;
  caption: string;
};

export type OpeningRestoreRequest = {
  nonce: number;
  source: Extract<PlayPracticeSource, { kind: "opening" }>;
};

function OpeningLesson({
  opening,
  active,
  onBack,
  onPlay,
  onReviewGame,
  onPreview,
  restore,
}: {
  opening: Opening;
  active: boolean;
  onBack: () => void;
  onPlay: (handoff: PlayHandoff) => void;
  onReviewGame: (pgn: string, ply: number) => void;
  onPreview: (preview: OpeningPreview) => void;
  restore?: OpeningRestoreRequest;
}) {
  const portrait = usePortraitPhone();
  const [mode, setMode] = useState<Mode>("study");
  const goBack = mode === "study" ? onBack : () => setMode("study");
  useHistoryBack(active, goBack);
  const [studyPly, setStudyPly] = useState(0);
  const [modelPly, setModelPly] = useState(0);
  const [side, setSide] = useState<Color>("w");
  const [drillPly, setDrillPly] = useState(0);
  const [candidate, setCandidate] = useState<Move>();
  const [hint, setHint] = useState(false);
  const { line, fens, replay, checkpoints } = opening;
  useEffect(() => {
    if (!restore || restore.source.openingId !== opening.id) return;
    const src = restore.source;
    setMode(src.mode);
    if (src.mode === "study") {
      setStudyPly(Math.max(0, Math.min(fens.length - 1, src.ply)));
      return;
    }
    if (src.mode === "model") {
      setModelPly(Math.max(0, Math.min(replay.fens.length - 1, src.ply)));
      return;
    }
    const nextSide: Color = src.side ?? "w";
    const clampedPly = Math.max(0, Math.min(line.length, src.ply));
    setSide(nextSide);
    setDrillPly(clampedPly);
    setHint(!!src.hint);
    if (src.deviationUci && clampedPly < line.length) {
      try {
        const board = new Chess(fens[clampedPly]);
        setCandidate(board.move(src.deviationUci));
      } catch {
        setCandidate(undefined);
      }
    } else {
      setCandidate(undefined);
    }
  }, [restore?.nonce, opening.id, fens, replay.fens.length, line.length]);
  const completed = drillPly === line.length;
  const isModel = mode === "model";
  const ply = isModel ? modelPly : studyPly;
  const setPly = isModel ? setModelPly : setStudyPly;
  const fen = (isModel ? replay.fens : fens)[ply];
  const next = line[drillPly];
  const drillFen = fens[drillPly];
  const checkpoint = checkpoints.find((item) => item.ply === ply);
  const previewFen = mode === "drill" ? (candidate?.after ?? drillFen) : fen;
  const previewFlipped = mode === "drill" && side === "b";
  const previewCaption =
    mode === "drill"
      ? `Drill · ${drillPly}/${line.length}`
      : `${isModel ? "Model game" : "Study line"} · ${ply ? moveLabel(replay.moves[ply - 1]) : "Start"}`;
  useEffect(() => {
    onPreview({
      id: opening.id,
      fen: previewFen,
      flipped: previewFlipped,
      caption: previewCaption,
    });
  }, [opening.id, onPreview, previewFen, previewFlipped, previewCaption]);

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
      setCandidate(move);
      return;
    }
    const afterReply = Math.min(drillPly + 2, line.length);
    setDrillPly(afterReply);
    setHint(false);
  }

  const drillControls = (
    <div className="opening-drill-bar">
      <div className="lesson-side" role="group" aria-label="Practise as">
        {(["w", "b"] as const).map((color) => (
          <button
            key={color}
            type="button"
            aria-pressed={side === color}
            onClick={() => {
              if (side !== color) resetDrill(color);
            }}
          >
            {color === "w" ? "White" : "Black"}
          </button>
        ))}
      </div>
      <div className="learn-progress-meter" aria-hidden="true">
        <div
          style={{
            width: `${Math.round((drillPly / Math.max(1, line.length)) * 100)}%`,
          }}
        />
      </div>
    </div>
  );
  const modelCredit = isModel && (
    <p>
      <strong>
        <GamePlayers
          white={opening.model.white}
          black={opening.model.black}
          result={opening.model.result}
        />{" "}
        · {opening.model.event}
      </strong>{" "}
      · {opening.model.result} ·{" "}
      <a href={opening.model.source} target="_blank" rel="noreferrer">
        Game source
      </a>
      {opening.model.sourceLicense && (
        <>
          {" "}
          · Lichess broadcast ·{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            {opening.model.sourceLicense}
          </a>
        </>
      )}
    </p>
  );
  return (
    <section
      className="learning-card master-openings opening-lesson"
      aria-label={opening.name}
    >
      <LearnHeading
        title={mode === "drill" ? `${opening.name} drill` : opening.name}
        detail={opening.eco}
        back={mode === "study" ? "All openings" : "Back to lesson"}
        onBack={goBack}
      />
      <TabStrip<Mode>
        label="Opening activities"
        items={[
          { id: "study", label: "Study line" },
          { id: "model", label: "Model game" },
          { id: "drill", label: "Drill" },
        ]}
        active={mode}
        onSelect={setMode}
      />
      {mode === "drill" ? (
        <>
          <TimedStudyBoard
            belowBoardControls={drillControls}
            key={side}
            finished={completed}
            play
            fen={candidate?.after ?? drillFen}
            label="Opening drill board"
            onReview={() => onReviewGame(opening.model.pgn, drillPly)}
            flipped={side === "b"}
            last={candidate ?? line[drillPly - 1]}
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
          <LearnExerciseActions label="Opening drill actions">
            {candidate ? (
              <>
                <ActionButton
                  variant="primary"
                  onClick={() => setCandidate(undefined)}
                >
                  Retry move
                </ActionButton>
                <ActionButton onClick={() => setHint(true)} disabled={hint}>
                  Show hint
                </ActionButton>
                <ActionButton
                  onClick={() =>
                    onPlay({
                      fen: candidate.after,
                      preferredSide: side,
                      sessionType: "position-practice",
                      returnTo: "openings",
                      priorMoves: [
                        ...line.slice(0, drillPly).map((m) => m.lan),
                        candidate.lan,
                      ],
                      practiceSource: {
                        kind: "opening",
                        label: `${opening.name} · drill after ${moveLabel(candidate)}`,
                        openingId: opening.id,
                        mode: "drill",
                        ply: drillPly,
                        side,
                        deviationUci: candidate.lan,
                        hint,
                      },
                    })
                  }
                >
                  Continue freely against Stockfish
                </ActionButton>
              </>
            ) : completed ? (
              <ActionButton
                variant="primary"
                onClick={() =>
                  onPlay({
                    fen: drillFen,
                    preferredSide: side,
                    sessionType: "position-practice",
                    returnTo: "openings",
                    priorMoves: line.slice(0, drillPly).map((m) => m.lan),
                    practiceSource: {
                      kind: "opening",
                      label: `${opening.name} · after ${moveLabel(line[drillPly - 1])}`,
                      openingId: opening.id,
                      mode: "drill",
                      ply: drillPly,
                      side,
                      hint,
                    },
                  })
                }
              >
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
          </LearnExerciseActions>
        </>
      ) : (
        <>
          {!portrait && modelCredit}
          <MasterGameReplay
            label={isModel ? "Opening model game board" : "Opening study board"}
            moves={isModel ? replay.moves : line}
            fens={isModel ? replay.fens : fens}
            ply={ply}
            onPly={setPly}
            onReview={() => onReviewGame(opening.model.pgn, ply)}
            play={{
              disabled: new Chess(fen).isGameOver(),
              run: () => {
                const activeMoves = isModel ? replay.moves : line;
                const lastMove = ply > 0 ? activeMoves[ply - 1] : undefined;
                const stepDesc = lastMove
                  ? `after ${moveLabel(lastMove)}`
                  : "Starting position";
                onPlay({
                  fen,
                  sessionType: "position-practice",
                  returnTo: "openings",
                  priorMoves:
                    ply > 0
                      ? activeMoves.slice(0, ply).map((m) => m.lan)
                      : undefined,
                  practiceSource: {
                    kind: "opening",
                    label: isModel
                      ? `${opening.name} · model ${stepDesc}`
                      : `${opening.name} · ${stepDesc}`,
                    openingId: opening.id,
                    mode: isModel ? "model" : "study",
                    ply,
                  },
                });
              },
            }}
            keyPositions={checkpoints.map(({ ply: point }) => ({
              index: point,
              label: moveLabel(line[point - 1]),
            }))}
          />
          {ply === (isModel ? replay.moves.length : line.length) && (
            <NextActivity
              label={isModel ? "Drill this opening" : "Study the model game"}
              onClick={() => setMode(isModel ? "drill" : "model")}
            />
          )}
          {portrait && modelCredit}
          {checkpoint && (
            <p className="opening-checkpoint">{checkpoint.explanation}</p>
          )}
        </>
      )}
      <details className="learn-disclosure">
        <summary>{opening.variation} · Plans for both sides</summary>
        <p>
          <strong>White</strong> {opening.white}
        </p>
        <p>
          <strong>Black</strong> {opening.black}
        </p>
        <p>
          <strong>Middlegame focus</strong> {opening.middlegameFocus}
        </p>
        {!isModel && opening.model.sourceLicense && (
          <p className="muted">
            Recorded study line from{" "}
            <a href={opening.model.source} target="_blank" rel="noreferrer">
              Lichess broadcast
            </a>{" "}
            ·{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              {opening.model.sourceLicense}
            </a>
            . Original ChessLens teaching notes.
          </p>
        )}
      </details>
    </section>
  );
}

export function MasterOpenings({
  onPlay,
  onReviewGame,
  selected,
  onSelect,
  onPreview,
  catalogue,
  onCatalogue,
  onHome,
  visible = true,
  restore,
}: {
  onPlay: (handoff: PlayHandoff) => void;
  onReviewGame: (pgn: string, ply: number) => void;
  selected: string | undefined;
  onSelect: (id: string | undefined) => void;
  onPreview: (preview: OpeningPreview) => void;
  catalogue: boolean;
  onCatalogue: (visible: boolean) => void;
  onHome: () => void;
  visible?: boolean;
  restore?: OpeningRestoreRequest;
}) {
  const [query, setQuery] = useState("");
  const [repertoire, setRepertoire] = useState<"all" | OpeningRepertoire>(
    "all",
  );
  const opening = masterOpenings.find(({ id }) => id === selected);
  const remember = useListReturn(visible && catalogue);
  const search = searchable(query.trim());
  const matches = masterOpenings.filter(
    ({ name, eco, variation, repertoire: rep }) =>
      (repertoire === "all" || rep === repertoire) &&
      searchable(`${name} ${variation} ${eco}`).includes(search),
  );

  return (
    <>
      {opening && (
        <div hidden={catalogue}>
          <OpeningLesson
            key={opening.id}
            opening={opening}
            active={visible && !catalogue}
            onPlay={onPlay}
            onReviewGame={onReviewGame}
            onPreview={onPreview}
            restore={restore}
            onBack={() => onCatalogue(true)}
          />
        </div>
      )}
      {(!opening || catalogue) && (
        <section
          className="learning-card master-openings opening-catalogue"
          aria-label="Master Openings"
        >
          <LearnHeading
            title="Master Openings"
            back="Back to Learn"
            onBack={onHome}
          />
          <TabStrip
            label="Opening repertoire"
            active={repertoire}
            items={[
              { id: "all", label: "All" },
              { id: "white", label: "White" },
              { id: "black", label: "Black" },
            ]}
            onSelect={setRepertoire}
          />
          <label className="opening-field">
            <span className="opening-search-label">
              <GameIcon name="search" /> Search openings
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name or ECO code"
            />
          </label>
          <div className="master-games-list">
            {matches.map(({ id, name, eco, line }, i) => (
              <ActionButton
                key={id}
                className="master-game-row"
                id={"opening-row-" + id}
                onClick={() => {
                  remember("opening-row-" + id);
                  onSelect(id);
                  onCatalogue(false);
                }}
              >
                <ListNumber position={i + 1} total={matches.length} />
                <span className="master-game-row-text">
                  <strong>{name}</strong>
                  <small>
                    {line
                      .slice(0, 5)
                      .map((move) =>
                        move.color === "w" ? moveLabel(move) : move.san,
                      )
                      .join(" ")}
                  </small>
                </span>
                <span className="opening-eco">{eco}</span>
                <span className="master-game-chevron" aria-hidden="true">
                  ›
                </span>
              </ActionButton>
            ))}
            {!matches.length && (
              <p role="status">No openings match your search.</p>
            )}
          </div>
        </section>
      )}
    </>
  );
}
