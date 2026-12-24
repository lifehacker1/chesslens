import React, { useState } from "react";
import type { Evaluation, Grade } from "./game";
import { MoveGradeIcon } from "./MoveGradeIcon";

interface EvalGraphProps {
  evaluations: Record<number, Evaluation>;
  moves: Array<{ san: string; color: "w" | "b" }>;
  currentPly: number;
  grades: Record<number, Grade | null>;
  onSelectPly: (ply: number) => void;
}

export function EvalGraph({
  evaluations,
  moves,
  currentPly,
  grades,
  onSelectPly,
}: EvalGraphProps) {
  const [hoverPly, setHoverPly] = useState<number | null>(null);

  const totalPlies = moves.length;
  if (totalPlies === 0) return null;

  const width = 1000;
  const height = 110;
  const midY = height / 2;

  // Generate points
  const points: Array<{
    x: number;
    y: number;
    ply: number;
    eval?: Evaluation;
    grade?: Grade | null;
  }> = [];
  for (let ply = 0; ply <= totalPlies; ply++) {
    const x = (ply / totalPlies) * width;
    const ev = evaluations[ply];
    let y = midY;
    if (ev) {
      if (ev.mate !== undefined) {
        y = ev.mate > 0 ? 8 : height - 8;
      } else {
        const norm = Math.tanh(ev.cp / 400); // [-1, 1]
        y = midY - norm * (midY - 12);
      }
    }
    points.push({
      x,
      y,
      ply,
      eval: ev,
      grade: ply > 0 ? grades[ply - 1] : null,
    });
  }

  // Preserve gaps in sparse/parallel analysis, including the filled areas.
  const segments: (typeof points)[] = [];
  for (const point of points) {
    if (!point.eval) continue;
    if (!points[point.ply - 1]?.eval) segments.push([]);
    segments[segments.length - 1].push(point);
  }

  const currentPt = points[currentPly] || points[0];
  const activePly = hoverPly !== null ? hoverPly : currentPly;
  const activePt = points[activePly] || currentPt;
  const activeMove = activePly > 0 ? moves[activePly - 1] : null;
  const activeEval = evaluations[activePly];

  const evalText =
    activeEval?.mate !== undefined
      ? `M${activeEval.mate}`
      : activeEval
        ? `${activeEval.cp >= 0 ? "+" : ""}${(activeEval.cp / 100).toFixed(2)}`
        : "Pending";

  return (
    <div className="eval-graph-card">
      <div className="eval-graph-header">
        <div className="graph-title-row">
          <h2 className="eyebrow">Advantage timeline</h2>
          <span className="graph-hover-info">
            {activePly === 0 ? (
              <span>Start of game · {evalText}</span>
            ) : (
              <span>
                Move {Math.ceil(activePly / 2)}
                {activeMove
                  ? ` · ${activeMove.color === "w" ? "White" : "Black"} ${activeMove.san}`
                  : ""}{" "}
                · <strong>{evalText}</strong>
                {activePt.grade && (
                  <span className={`badge ${activePt.grade.toLowerCase()}`}>
                    <MoveGradeIcon grade={activePt.grade} />
                    {activePt.grade}
                  </span>
                )}
              </span>
            )}
          </span>
        </div>
        <span className="graph-hint muted">
          Select a point to review its move
        </span>
      </div>

      <div className="eval-graph-svg-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="eval-graph-svg"
          preserveAspectRatio="none"
          role="slider"
          tabIndex={0}
          aria-label="Advantage timeline"
          aria-valuemin={0}
          aria-valuemax={totalPlies}
          aria-valuenow={activePly}
          aria-valuetext={`${activeMove ? `Move ${Math.ceil(activePly / 2)} · ${activeMove.san}` : "Starting position"} · ${evalText}`}
          onKeyDown={(event) => {
            switch (event.key) {
              case "ArrowLeft":
                setHoverPly(Math.max(0, activePly - 1));
                break;
              case "ArrowRight":
                setHoverPly(Math.min(totalPlies, activePly + 1));
                break;
              case "Home":
                setHoverPly(0);
                break;
              case "End":
                setHoverPly(totalPlies);
                break;
              case "Enter":
              case " ":
                onSelectPly(activePly);
                break;
              default:
                return;
            }
            event.preventDefault();
          }}
          onMouseLeave={() => setHoverPly(null)}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const ratio = Math.max(0, Math.min(1, clickX / rect.width));
            const targetPly = Math.round(ratio * totalPlies);
            onSelectPly(targetPly);
          }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const ratio = Math.max(0, Math.min(1, mouseX / rect.width));
            const targetPly = Math.round(ratio * totalPlies);
            setHoverPly(targetPly);
          }}
        >
          <defs>
            <linearGradient id="white-adv-grad" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--ui-accent, #8ce4c2)"
                stopOpacity="0.45"
              />
              <stop
                offset="100%"
                stopColor="var(--ui-accent, #8ce4c2)"
                stopOpacity="0.05"
              />
            </linearGradient>
            <linearGradient id="black-adv-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff8c97" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#ff8c97" stopOpacity="0.45" />
            </linearGradient>
          </defs>

          {/* Neutral zero line */}
          <line
            x1="0"
            y1={midY}
            x2={width}
            y2={midY}
            stroke="var(--ui-border-subtle, #2a3c46)"
            strokeDasharray="4,4"
            strokeWidth="1.2"
          />

          {segments.map((segment) => {
            const first = segment[0],
              last = segment[segment.length - 1];
            const coords = (limit: (y: number) => number) =>
              segment.map((p) => p.x + "," + limit(p.y)).join(" ");
            const area = (limit: (y: number) => number) =>
              first.x +
              "," +
              midY +
              " " +
              coords(limit) +
              " " +
              last.x +
              "," +
              midY;
            return (
              <g
                key={first.ply}
                data-evaluated-from={first.ply}
                data-evaluated-to={last.ply}
              >
                <polygon
                  points={area((y) => Math.min(y, midY))}
                  fill="url(#white-adv-grad)"
                />
                <polygon
                  points={area((y) => Math.max(y, midY))}
                  fill="url(#black-adv-grad)"
                />
                {segment.length === 1 ? (
                  <circle
                    cx={first.x}
                    cy={first.y}
                    r="3"
                    fill="var(--ui-accent, #8ce4c2)"
                  />
                ) : (
                  <polyline
                    points={coords((y) => y)}
                    fill="none"
                    stroke="var(--ui-accent, #8ce4c2)"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}
          {/* Critical moment marker dots (Blunder, Mistake, Inaccuracy) */}
          {points.map((p) => {
            if (!p.eval || !p.grade) return null;
            if (["Brilliant", "Great", "Miss"].includes(p.grade))
              return (
                <circle
                  key={`special-${p.ply}`}
                  cx={p.x}
                  cy={p.y}
                  r="5"
                  fill={
                    p.grade === "Brilliant"
                      ? "#28a7aa"
                      : p.grade === "Great"
                        ? "#4b8cc4"
                        : "#d94c5a"
                  }
                  stroke="#10181d"
                  strokeWidth="1.5"
                >
                  <title>{p.grade}</title>
                </circle>
              );
            if (p.grade === "Blunder") {
              return (
                <circle
                  key={`dot-${p.ply}`}
                  cx={p.x}
                  cy={p.y}
                  r="5"
                  fill="#f43f5e"
                  stroke="#10181d"
                  strokeWidth="1.5"
                />
              );
            }
            if (p.grade === "Mistake") {
              return (
                <circle
                  key={`dot-${p.ply}`}
                  cx={p.x}
                  cy={p.y}
                  r="4"
                  fill="#f97316"
                  stroke="#10181d"
                  strokeWidth="1.5"
                />
              );
            }
            if (p.grade === "Inaccuracy") {
              return (
                <circle
                  key={`dot-${p.ply}`}
                  cx={p.x}
                  cy={p.y}
                  r="3.2"
                  fill="#eab308"
                  stroke="#10181d"
                  strokeWidth="1"
                />
              );
            }
            return null;
          })}

          {/* Active / Current Ply vertical cursor */}
          <line
            x1={activePt.x}
            y1="0"
            x2={activePt.x}
            y2={height}
            stroke="var(--ui-text, #e8eeef)"
            strokeWidth="1.8"
            strokeDasharray="3,2"
            opacity={0.85}
          />
          {activeEval && (
            <circle
              cx={activePt.x}
              cy={activePt.y}
              r="6"
              fill="var(--ui-solid, #ffffff)"
              stroke="var(--ui-accent, #8ce4c2)"
              strokeWidth="2.5"
            />
          )}
        </svg>
      </div>

      <div className="eval-graph-footer">
        <span className="adv-label white-side">▲ White Advantage</span>
        <span className="adv-label neutral-side">Balanced (0.0)</span>
        <span className="adv-label black-side">▼ Black Advantage</span>
      </div>
    </div>
  );
}
