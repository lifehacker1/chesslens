export function selectGames(games, scope) {
  const dev = games.filter((g) => g.split === "development");
  // Keep the representative group independent of all engine results.
  const fullBands = new Set();
  const representative = new Set();
  for (const game of dev) {
    if (!game.pilot && !fullBands.has(game.ratingBand)) {
      fullBands.add(game.ratingBand);
      representative.add(game.id);
    }
  }
  return games.filter((game) => {
    if (scope === "holdout") return game.split === "holdout";
    return game.split === "development" && (scope === "development" || game.pilot);
  }).map((game) => ({
    ...game,
    group: game.split === "holdout" ? "holdout" : game.pilot ? "pilot" :
      representative.has(game.id) ? "representative" : "targeted",
  }));
}

// Rank candidate teaching moments by the drop in the mover's evaluation.
// These selected cases are reported apart from the preselected full games.
export function flaggedPlies(moves, lite) {
  const swings = moves.map((move, i) => {
    const sign = move.color === "w" ? 1 : -1;
    return { ply: i + 1, drop: sign * (lite[i].cp - lite[i + 1].cp) };
  });
  return swings.filter((entry) => entry.drop >= 100)
    .sort((a, b) => b.drop - a.drop || a.ply - b.ply)
    .slice(0, 2).map((entry) => entry.ply);
}
