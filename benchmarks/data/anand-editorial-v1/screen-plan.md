# Anand first ten editorial candidate games: screening only
Exact 10 frozen candidate IDs in the first editorial roster. No rating
or playing-style claim, no game automatically approved. The goal is to
identify candidate decisions for one-at-a-time editorial review, including
defence and losses, not extract a fake "best games" score.
 
Verify exact existing CC-BY-SA v4 source PGN hash and legal replay using
python-chess; record only the Anand side's decisions with at least two
legal moves. Opening before relative ply22 (eligible from ply8), endgame
at ply>=36 and at most four non-pawn/non-king pieces total, otherwise
middlegame; select evenly across eligible indices up to 3/4/3 per phase.
Include the two existing coaching plies (Erigaisi–Anand 31, Anand–Nie 42)
regardless of sampling, without double counting. Use Full Stockfish19.0.1
single-thread fresh hash16, root and actual recorded move 100,000 nodes
each; exact legal PVs independently replay. Do not treat shallow
best/recorded scores as proof; target a minimum two deeper candidates per
game for verified explanations, including alternatives, and separate
instructional clarity/decision quality/historical significance scoring.
Historical significance evidence must be separate organizer/official facts
or explicitly unverified; only use original explanatory text. No new PGNs,
no unlicensed external notes, no user data. Screening is not an approved pick.

At row 29 the engine sent a legal bestmove different from the last exact PV
(bounded final output). The initial runner stopped, rather than attributing
the wrong score to the move. Resume uses the last exact PV matching the
actual UCI bestmove, or records explicit missing score if no such PV exists.
Preserve the 28 completed rows, do not change positions or analysis budget.
