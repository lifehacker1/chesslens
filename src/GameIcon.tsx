export function GameIcon({
  name,
}: {
  name:
    | "coordinates"
    | "filter"
    | "more"
    | "settings"
    | "refresh"
    | "search"
    | "calendar"
    | "bookmark"
    | "save"
    | "export"
    | "analyse"
    | "play"
    | "edit"
    | "delete"
    | "undo"
    | "end"
    | "coach"
    | "practice"
    | "openings"
    | "expand"
    | "collapse"
    | "arrows"
    | "first"
    | "last"
    | "previous"
    | "next"
    | "endgames";
}) {
  const paths = {
    coordinates:
      "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16 M12 1v6m0 10v6M1 12h6m10 0h6M11 12h2",
    calendar:
      "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1",
    filter: "M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zM12 15h4v4h-4z",
    more: "M5 12h.6M12 12h.6M19 12h.6",
    settings: "M4 5h16M4 12h16M4 19h16M8 3v4M16 10v4M10 17v4",
    refresh:
      "M20 7v5h-5 M4 17v-5h5 M6 8a7 7 0 0 1 12-2l2 2 M4 16l2 2a7 7 0 0 0 12-2",
    search: "m20 20-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
    bookmark: "M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z",
    save: "M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5",
    export: "M14 3h7v7 m0-7-12 12 M10 4H4v16h16v-6",
    analyse: "M4 20V12 M10 20V4 M16 20V8 M22 20V2",
    play: "m8 4 12 8-12 8Z",
    edit: "m4 16 12-12 4 4-12 12H4Z",
    delete: "M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7",
    undo: "M9 5 4 10l5 5 M4 10h10a5 5 0 0 1 0 10h-2",
    end: "M5 21V4 M5 5h13l-3 4 3 4H5",
    coach: "m2 9 10-5 10 5-10 5-10-5Z M6 11v6a11 11 0 0 0 12 0v-6 M22 9v7",
    practice:
      "M20.5 12a8.5 8.5 0 1 1-8.5-8.5 M16 12a4 4 0 1 1-4-4 M12 12l8-8 M16 4h4v4",
    openings: "M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14",
    expand: "M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6",
    collapse: "M10 4v6H4M14 4v6h6M20 14h-6v6M4 14h6v6",
    arrows: "M4 20 20 4M10 4h10v10",
    first: "M5 5v14 m12-14-7 7 7 7",
    last: "M19 5v14 M7 5l7 7-7 7",
    previous: "m15 5-7 7 7 7",
    next: "m9 5 7 7-7 7",
    endgames: "M5 4h3v3h3V4h2v3h3V4h3v6l-3 3v4l2 3H6l2-3v-4l-3-3V4Z M8 17h8",
  };
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
