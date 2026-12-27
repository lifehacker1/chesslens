import { useEffect, useState } from "react";
import { listSavedGames, type SavedGame } from "./reviewStorage";
import { listPlaySessions, type PlaySession } from "./playStorage";
const EMPTY_GAMES: SavedGame[] = [];
const EMPTY_PLAYED: PlaySession[] = [];
export function useLibrary(enabled = true) {
  const [played, setPlayed] = useState<PlaySession[]>([]);
  const [games, setGames] = useState<SavedGame[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) {
      setGames([]);
      setPlayed([]);
      setError("");
      setLoading(true);
      return;
    }
    let alive = true,
      timer: ReturnType<typeof setTimeout>,
      generation = 0;
    const refresh = () => {
      const id = ++generation;
      void Promise.allSettled([listSavedGames(), listPlaySessions()]).then(
        ([reviews, plays]) => {
          if (!alive || id !== generation) return;
          if (reviews.status === "fulfilled") setGames(reviews.value);
          if (plays.status === "fulfilled") setPlayed(plays.value);
          setError(
            reviews.status === "rejected" || plays.status === "rejected"
              ? "Some saved games could not be loaded. Check browser storage and retry."
              : "",
          );
          setLoading(false);
        },
      );
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 300);
    };
    refresh();
    window.addEventListener("chesslens-play-updated", schedule);
    window.addEventListener("focus", schedule);
    window.addEventListener("chesslens-library-changed", schedule);
    return () => {
      alive = false;
      window.removeEventListener("chesslens-play-updated", schedule);
      window.removeEventListener("focus", schedule);
      clearTimeout(timer);
      window.removeEventListener("chesslens-library-changed", schedule);
    };
  }, [enabled]);
  return enabled
    ? { games, played, loading, error }
    : { games: EMPTY_GAMES, played: EMPTY_PLAYED, loading: false, error: "" };
}
export function headers(pgn: string): Record<string, string> {
  return Object.fromEntries(
    [...pgn.matchAll(/^\[(\w+)\s+"((?:\\.|[^"\\])*)"\]\s*$/gm)].map((m) => [
      m[1],
      m[2].replace(/\\"/g, '"'),
    ]),
  );
}
