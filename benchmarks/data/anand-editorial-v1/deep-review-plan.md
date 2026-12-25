# Deep review selection (not approved picks)
Before using the complete shallow scan, freeze this deterministic 2-per-game
candidate rule: if one of the two existing Anand check-evasion lesson points
is present, keep that exact point (ply31 Erigaisi, ply42 Nie). Otherwise
pick a recorded-choice example among finite root/recorded CP scores
with recorded regret <=60 CP and absolute root CP <=300, >=4 legal moves,
rank by highest recorded CP within that bound, then smallest ply.
If no qualifying example, take the smallest nonnegative finite regret,
then earliest ply and mark fallback. For the second distinct candidate
choose the largest finite root minus recorded regret, earliest ply on tie.
Do not silently discard mate and unstable shallow outcomes; record them
but do not use them as CP ranks. Deep independent Full Stockfish 19.0.1
root/recorded 1m nodes fresh hash16; legal PV replay. This checks actual
choices and alternatives, not proof of unique best or objective quality.
Actual individual editorial approval requires original takeaway, clarity
0–2, decision quality 0–2, historical significance 0–2 with explicit
source/unknown, exact ply and legal alternatives; reviewer is AI-assisted
and human approval not presumed. No auto-approval from engine score alone.
