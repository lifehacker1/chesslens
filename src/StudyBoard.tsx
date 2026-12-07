import { isDarkSquare } from "./boardGeometry";
import { useLayoutEffect, useRef, useState } from "react";
import { Chess, type Square, type PieceSymbol, type Move } from "chess.js";
import { ChessPiece, readBoardPreferences } from "./BoardAppearance";
import { readPreferences, touchTick } from "./MobileShell";
import { playMoveSound } from "./moveSound";
import { ActionButton, ActionGroup } from "./uiPrimitives";
export function StudyBoard({
  fen,
  onMove,
  last,
  label = "Study position",
  flipped = false,
  play = false,
}: {
  fen: string;
  onMove?: (uci: string) => void;
  last?: { from: string; to: string } & Partial<
    Pick<Move, "before" | "after" | "piece">
  >;
  label?: string;
  flipped?: boolean;
  play?: boolean;
}) {
  const [selection, setSelection] = useState<{
    square: Square;
    fen: string;
  } | null>(null);
  const selected =
    selection && (!play || selection.fen === fen) ? selection.square : null;
  const boardRef = useRef<HTMLDivElement>(null);
  const previous = useRef({ fen, flipped });
  const dragRef = useRef<{
    from: Square;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const [dragHover, setDragHover] = useState<Square | null>(null);
  const [promotionChoice, setPromotionChoice] = useState({ piece: "q", fen });
  const [promotionRequest, setPromotionRequest] = useState<{
    fen: string;
    moves: Move[];
  } | null>(null);
  const promotionMoves =
    onMove && promotionRequest?.fen === fen ? promotionRequest.moves : null;
  const promotionPicker = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (promotionMoves) {
      promotionPicker.current?.querySelector("button")?.focus();
    } else if (!onMove) {
      setPromotionRequest(null);
    }
  }, [promotionMoves, onMove]);
  const promotion =
    play && promotionChoice.fen !== fen ? "q" : promotionChoice.piece;
  const chess = new Chess(fen),
    preferences = readBoardPreferences();
  const squares = Array.from(
    { length: 64 },
    (_, i) => `${"abcdefgh"[i % 8]}${8 - Math.floor(i / 8)}` as Square,
  );
  if (flipped) squares.reverse();
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { fen, flipped };
    // Only glide a verified adjacent move, not a load, undo, restart or flip.
    if (
      !play ||
      before.fen === fen ||
      before.flipped !== flipped ||
      !last ||
      last.before !== before.fen ||
      last.after !== fen ||
      readPreferences().reducedMotion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const motions = [[last.from, last.to]];
    if (
      last.piece === "k" &&
      Math.abs(last.from.charCodeAt(0) - last.to.charCodeAt(0)) === 2
    ) {
      const kingSide = last.to[0] === "g";
      motions.push([
        `${kingSide ? "h" : "a"}${last.to[1]}`,
        `${kingSide ? "f" : "d"}${last.to[1]}`,
      ]);
    }
    const index = (square: string) => {
      const normal = (8 - Number(square[1])) * 8 + square.charCodeAt(0) - 97;
      return flipped ? 63 - normal : normal;
    };
    for (const [from, to] of motions) {
      const piece = boardRef.current?.querySelector<HTMLElement>(
        `[data-square="${to}"] .play-piece-motion`,
      );
      if (!piece?.animate) continue;
      const a = index(from),
        b = index(to);
      const x = ((a % 8) - (b % 8)) * 100;
      const y = (Math.floor(a / 8) - Math.floor(b / 8)) * 100;
      piece.animate(
        [
          { transform: `translate3d(${x}%, ${y}%, 0)`, zIndex: 2 },
          { transform: "translate3d(0, 0, 0)", zIndex: 2 },
        ],
        { duration: 170, easing: "cubic-bezier(0.2, 0.65, 0.35, 1)" },
      );
    }
  }, [fen, flipped, last, play]);
  const legal =
    selected && onMove ? chess.moves({ square: selected, verbose: true }) : [];
  function select(square: Square) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (!onMove || promotionMoves) return;
    if (play && selected === square) {
      setSelection(null);
      return;
    }
    const choices = play
      ? legal.filter((move) => move.to === square && move.promotion)
      : [];
    if (choices.length) {
      setPromotionRequest({ fen, moves: choices });
      return;
    }
    const move = legal.find(
      (m) => m.to === square && (!m.promotion || m.promotion === promotion),
    );
    if (move) submit(move);
    else {
      setSelection(
        chess.get(square)?.color === chess.turn() ? { square, fen } : null,
      );
    }
  }
  function submit(move: Move) {
    if (!onMove) return;
    const prefs = readPreferences();
    touchTick(prefs.haptics);
    playMoveSound(prefs.sounds);
    setSelection(null);
    setPromotionRequest(null);
    onMove(move.lan);
    if (play)
      boardRef.current
        ?.querySelector<HTMLButtonElement>(`[data-square="${move.to}"]`)
        ?.focus({ preventScroll: true });
  }
  function cancelPromotion() {
    setPromotionRequest(null);
    boardRef.current
      ?.querySelector<HTMLButtonElement>(`[data-square="${selected}"]`)
      ?.focus({ preventScroll: true });
  }
  function squareFromPoint(clientX: number, clientY: number): Square | null {
    const el = document
      .elementFromPoint(clientX, clientY)
      ?.closest<HTMLElement>("[data-square]");
    if (!el || !boardRef.current?.contains(el)) return null;
    return (el.getAttribute("data-square") as Square | null) || null;
  }
  return (
    <div className="study-position">
      <div
        ref={boardRef}
        className="study-board"
        role="group"
        aria-label={label}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag || event.pointerId !== drag.pointerId) return;
          if (
            !drag.moved &&
            Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >
              8
          ) {
            drag.moved = true;
            setSelection({ square: drag.from, fen });
          }
          if (drag.moved) setDragHover(squareFromPoint(event.clientX, event.clientY));
        }}
        onPointerUp={(event) => {
          const drag = dragRef.current;
          if (!drag || event.pointerId !== drag.pointerId) return;
          dragRef.current = null;
          setDragHover(null);
          if (!drag.moved || !onMove || promotionMoves) return;
          const target = squareFromPoint(event.clientX, event.clientY);
          if (!target || target === drag.from) return;
          suppressClickRef.current = true;
          const fromMoves = chess.moves({ square: drag.from, verbose: true });
          const promoChoices = play
            ? fromMoves.filter((m) => m.to === target && m.promotion)
            : [];
          if (promoChoices.length) {
            setSelection({ square: drag.from, fen });
            setPromotionRequest({ fen, moves: promoChoices });
            return;
          }
          const matched = fromMoves.find(
            (m) => m.to === target && (!m.promotion || m.promotion === promotion),
          );
          if (matched) submit(matched);
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragHover(null);
        }}
      >
        {squares.map((square) => {
          const p = chess.get(square);
          const dark = isDarkSquare(square);
          const piece = p && (
            <ChessPiece
              type={p.type as PieceSymbol}
              color={p.color}
              finish={preferences.pieceFinish}
              design={preferences.pieceDesign}
            />
          );
          return (
            <button
              type="button"
              key={square}
              aria-label={`${square}${p ? ` ${p.color === "w" ? "White" : "Black"} ${p.type}` : " empty"}`}
              aria-pressed={selected === square}
              disabled={!play && !onMove}
              aria-disabled={
                (play && (!onMove || !!promotionMoves)) || undefined
              }
              tabIndex={play && (!onMove || promotionMoves) ? -1 : undefined}
              data-square={play ? square : undefined}
              data-play-last={
                play
                  ? last?.from === square
                    ? "source"
                    : last?.to === square
                      ? "destination"
                      : undefined
                  : undefined
              }
              className={`${dark ? "dark" : "light"} ${last?.from === square || last?.to === square ? "last" : ""} ${legal.some((m) => m.to === square) ? "study-legal-target" : ""} ${dragHover === square && legal.some((m) => m.to === square) ? "study-drag-over" : ""}`}
              onPointerDown={(event) => {
                if (
                  !play ||
                  !onMove ||
                  promotionMoves ||
                  event.button !== 0 ||
                  chess.get(square)?.color !== chess.turn()
                )
                  return;
                dragRef.current = {
                  from: square,
                  pointerId: event.pointerId,
                  startX: event.clientX,
                  startY: event.clientY,
                  moved: false,
                };
              }}
              onClick={() => select(square)}
            >
              {piece && play ? (
                <span className="play-piece-motion">{piece}</span>
              ) : (
                piece
              )}
              {!play && <small aria-hidden="true">{square}</small>}
              {play && square[0] === (flipped ? "h" : "a") && (
                <span
                  className="board-coordinate rank-coordinate"
                  aria-hidden="true"
                >
                  {square[1]}
                </span>
              )}
              {play && square[1] === (flipped ? "8" : "1") && (
                <span
                  className="board-coordinate file-coordinate"
                  aria-hidden="true"
                >
                  {square[0]}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {promotionMoves && (
        <div ref={promotionPicker}>
          <ActionGroup
            className="play-promotion-picker"
            aria-label="Choose promotion piece"
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              cancelPromotion();
            }}
          >
            <strong>Promote pawn</strong>
            <div className="play-promotion-options">
              {promotionMoves.map((move) => (
                <ActionButton key={move.lan} onClick={() => submit(move)}>
                  {
                    { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }[
                      move.promotion as "q" | "r" | "b" | "n"
                    ]
                  }
                </ActionButton>
              ))}
              <ActionButton onClick={cancelPromotion}>Cancel</ActionButton>
            </div>
          </ActionGroup>
        </div>
      )}
      {!play && onMove && (
        <label className="study-promotion">
          Promote to{" "}
          <select
            disabled={!onMove}
            value={promotion}
            onChange={(e) => setPromotionChoice({ piece: e.target.value, fen })}
          >
            <option value="q">Queen</option>
            <option value="r">Rook</option>
            <option value="b">Bishop</option>
            <option value="n">Knight</option>
          </select>
        </label>
      )}
    </div>
  );
}
