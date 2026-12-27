import type {
  IndexPrototypeQuery,
  JoinedSnapshot,
} from "./libraryIndexPrototype";
import type { SavedGame } from "./reviewStorage";
import type { PlaySession } from "./playStorage";

/** Dependency-injected only. The production entry point supplies no reader. */
export type StagedSavedCard = {
  id: string;
  title: string;
  players: string;
  white: string;
  black: string;
  status: string;
  result: string;
  dateLabel: string | undefined;
  control: string;
  analysed: boolean;
  current: boolean;
  saved: boolean;
  playId?: string;
  hasMoves?: boolean;
};
export type StagedSavedPage = {
  snapshot: JoinedSnapshot;
  query: IndexPrototypeQuery;
  rows: StagedSavedCard[];
  // Undefined until the same-snapshot authoritative summary is ready.
  keys?: readonly string[];
  total?: number;
  reviewed?: number;
  controls?: readonly string[];
  /** Original saved-record membership, not the filtered/displayed cards. */
  collectionTotals?: readonly {
    id: string;
    games: number;
    analysed: number;
    pgnBytes: number;
  }[];
  currentSaved: boolean;
  currentIndex: number;
  page: number;
};
export type StagedSavedReader = {
  read(
    query: IndexPrototypeQuery,
    page: number,
    currentId: string,
    signal: AbortSignal,
    publishFirst?: (view: StagedSavedPage) => void | Promise<void>,
  ): Promise<StagedSavedPage | null>;
  open(
    view: StagedSavedPage,
    id: string,
    signal: AbortSignal,
  ): Promise<{ saved?: SavedGame; play?: PlaySession } | null>;
  export(
    view: StagedSavedPage,
    selected: readonly string[] | null,
    signal: AbortSignal,
  ): Promise<Blob | null>;
};
