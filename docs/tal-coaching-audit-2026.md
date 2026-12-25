# Existing Tal coaching audit — 2026-12-25
The initial audit informed the following historical coaching corrections, not an identity/style bot. The seven current repo checkpoints are derived from the exact existing src/masterGames.ts SAN arrays using chess.js. Full pinned Stockfish 19.0.1 single thread, hash16, fresh UCI new game before each root and restricted recorded move, one million nodes each, actual legal PVs replayed. Root scores from side to move, centipawns, estimates not unique optimality or proofs. Raw tal-existing-audit-1m.jsonl SHA256 5db4005f9999c8a5ee03eb9ec8b08f348061b64f49e4629875923c7e84495862.

| Existing pack / ply | Recorded | Root candidate cp | Recorded restricted cp | Teaching takeaway |
|---|---|---|---|---|
| Botvinnik–Tal 1960 game 6 / 41 | 21...Nf4 | ...Nf6 -103 | -190 | practical complication, objectively risky; 22.gxf4 exf4 23.a3! is stronger resistance than actual 23.Ra1 |
| same / 47 | 24...f3 | ...Bxb1 -78 | -233 | counterthreat not necessarily best; 25.Bxf3 is a strong defence, whereas actual 25.Rxb2 led to ...fxe2 |
| Tal–Smyslov 1959 / 18 | 10.Nd6 | Nxf6+ +40 | +16 | interesting alternative, do not call unique |
| same / 26 | 14.Qh4 | Qh4 0 | 0 | balanced practical sacrifice; not a forced win |
| same / 28 | 15.Qg5 | Qg5 0 | 0 | existing text "forcing ...Nh5" is inaccurate: ...g6 also holds approximately equal at this budget, PV 15...g6 16.Bc3 Qxa2 |
| same / 30 | 16.Nh6+ | Nh6+ +6 | 0 | move worth studying but still balanced, strongest practical pressure not proven win |
| same / 36 | 19.Qxf7 | Qxf7 +592 | +576 | strong tactical blow after ...Nf6, actual sequence ...Qa1+ Kd2 Rxf7 Nxf7+ Kg8 Rxa1 |

Historical metadata cross-check only, no bulk PGN fetching or copying commentary: US Chess review https://new.uschess.org/news/review-tal-move-by-move corroborates Botvinnik–Tal game 6 position. ClassicChess score metadata https://classicchess.com/games/botvinnik-mikhail-vs-tal-mikhail-19600326/ and scoresheet confirm March 26, 1960, round 6 Moscow. Chess.com article https://www.chess.com/blog/SamCopeland/mikhail-tals-explains-his-greatest-game-best-of-the-60s-botvinnik-vs-tal-1960 corroborates 23.a3 as a missed defence in the game; original explanations based only on local engine evidence. 365chess https://www.365chess.com/game.php?gid=2547891 and ClassicChess https://classicchess.com/games/tal-mikhail-vs-smyslov-vasily-v-19590918/ both list 1959-09-18, round 8 Bled/Zagreb/Belgrade Candidates and match shown checkpoints; independent source https://www.playstockfish.com/grandmastergames/game/tal-vs-smyslov-1959-57273e18ee8b says 26 moves, existing local score appears to be an excerpt ending Ne5+ (ply45); do not claim complete score or reconstruct missing moves unless verified permit. Exact historical location unknown beyond tournament grouping; avoid "Riga Attack" implying actual location.
Implementation: revise existing original explanations/prompts, add explicit "historical choice, not engine-best" where needed, distinguish recorded game from candidate/defensive reply, preserve exact old pack IDs and original pgn moves/progress. Could add best verified alternatives in specific positions with shared accepted alternative feedback if prompt asks for a good plan rather than specifically historical move, but need all-legal screen / predeclared acceptance band, check forced mate, and do not count a risky historical answer as finding objectively best. For connected training, pair one practical calculation position with one opponent defence or fresh non-historical position in separate scorecard; versioned IDs, no leaking answers, exact Review at recorded historical ply; use existing shared board, mobile first. Use existing user-approved original data and no redistribution of new external collection/annotations. First narrow revision of historical cues is reversible and useful. Full measured independent coach style remains separate from rejected named bots.

The independent python-chess 1.11.2 check replayed all 14 PVs (293 legal
plies). At ply30, after 16.Nh6+, the **only legal reply is Kh8**; the old
suggestion that ...gxh6 could be played was wrong. At ply36, hypothetical
19...Rxf7 20.Rxd8+ is not immediate mate (three legal blocks). The revised
lesson removes that unsupported hint. Historical-only feedback now says
"Recorded move" rather than implying objective best. The 45-ply Candidates
score is explicitly an excerpt, including in the replay action.

Original PGN bytes and the seven exact checkpoint plies remain unchanged
to preserve saved progress and Review identity (93-ply game 6 SHA
f634564777c9c3631e96a2e1873f486d7b36992d770f543a41eb4bc2224d8d82;
45-ply excerpt SHA
2c4ba5424d92e1a860eb2561f0bc8e5755689297df0ab4e9327987af7721ba73).
The old excerpt's approximate PGN header date is retained for this identity;
the historical date source is documented above. No new scores, annotations,
style-model claim or rating claim. Historical recall remains separate from
a fresh-position assessment of improvement.

## Local release gate (25 December 2026)

261 unit tests across 60 files passed. Normal production build reused the
independently verified 4,172-file corpus pin. Four relevant browser cases
passed mobile first, then the same four desktop cases: Tal recorded choice,
defence explanation, exact Review ply and excerpt; Anand check-evasion;
Carlsen alternatives; and the existing Master Games play bridge. Tal mobile
geometry at 360×640, 390×844, 407×904 and 844×390 retained a square readable
board with no horizontal overflow. The first browser attempt reached the
correct excerpt but the test's board locator matched the navigation as well;
it was narrowed to the exact board name. Final build's 4,211-file manifest
matched before and after browser tests; all 4,172 public corpus assets are
identical to the prior calendar build. Hosted release and physical Android
remain separate validation.

[Hosted Pages run 51735318388](https://github.com/lifehacker1/chesslens/actions/runs/51735318388)
passed 261 unit tests, 177 mobile-first and 174 desktop checks (three
expected skips); verified exact corpus cache reuse for all 4,172 files
and exact tested artifact comparison. Deployment of the revised coach
verified against the expected public JS/CSS.
