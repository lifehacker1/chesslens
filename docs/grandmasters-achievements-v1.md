# First ten grandmaster profile milestones (first factual layer)

The bundled source data records 32 **selected, dated** achievements
for the first ten editorial profiles, with each claim linked to a
FIDE-hosted biography, event page or result. It is not a complete trophy
list or an assertion of who holds every title today. Keep championship
format and category separate: classical/open world title, rapid, blitz,
Women's rapid/blitz, Candidates, World Cup, national title, Grand Swiss,
Grand Prix and team event are not interchangeable. An Anand 2000 split
FIDE title is labelled differently from his later unified championship.

Examples: Anand's [world title chronology](https://museum.fide.com/champions/viswanathan-anand);
Carlsen's [fifth classical title match](https://www.fide.com/magnus-carlsen-wins-his-fifth-consecutive-world-title-match/);
[Gukesh's 2024 championship](https://www.fide.com/gukesh-d-crowned-18th-fide-world-champion/);
[Humpy's two Women's Rapid titles](https://www.fide.com/volodar-murzin-and-humpy-koneru-new-fide-world-rapid-champions/);
[Vaishali's consecutive Grand Swiss wins](https://www.fide.com/final-round-drama-at-grand-swiss-in-samarkand-giri-triumphs-vaishali-makes-history/);
[Assaubayeva's third Women's Blitz crown in 2025](https://www.fide.com/magnus-carlsen-and-bibisara-assaubayeva-win-world-blitz-crowns/);
[Zhu Jiner's Grand Prix series standings](https://results.fide.com/austria2025/wgp2024_totals.htm?var=12);
[Caruana's 2018 Candidates victory](https://old.fide.com/component/content/article/1-fide-news/10809-fide-newsletter-march-2018.html);
[Ivanchuk's 2016 World Rapid title](https://worldrapidandblitz2019.fide.com/history/2);
[Le Quang Liem's 2013 World Blitz title](https://wrbc2013.fide.com/page/9?start=20).
Record title achievements independently from the set of collected games.
No player image or external annotations copied. Source claims expressed
as short original factual labels, not narrative prose from the sources.

## UI contract (details, not a new tab)

Use existing Current Masters profile detail and its optional collected-game
insights. Compact "Selected achievements" card, collapsed or short list
with year, category and source link. Long titles wrap normally. Show
"Selected achievements, not complete career record" once; separate formal
GM identity and FIDE link from tournament victories. Never label a player
"current champion" from an old event page. No automatic image downloads.

Keep actual study focus as separate evidence: reviewed exact source
positions, lesson links and observed opening/event/speed distribution
with sample sizes. Do not infer strength or weakness from aggregate
wins/losses or the recorded official rating alone. Named player style
requires equal-strength held-out improvement with controls; skill
transfer requires fresh exercise before/after measures. Display a clear
"Not assessed" state instead of made-up strengths or weaknesses.
Later profile expansion from 10 to 25 to 100 must preserve dated sources
and incomplete labels. Add validation for exact FIDE IDs, source domains,
years/categories, no duplicate achievement per player/event/year, and
separate source/skill claims; phone portrait first and desktop second.

## Implementation scope

The pre-change Anand profile on revision 76f341e was visually inspected at
390×844 CSS pixels in touch-enabled Chromium (Obsidian Jade): existing
FIDE link, collected-game insights, year/month selector, download and game
list, no horizontal overflow. This change adds one collapsed secondary
ActionButton disclosure, reuses existing optional insights card styling,
and does not create a separate tab or change the board/dock. The exact FIDE
identity selects bundled dated facts. No external data request or image
download occurs unless the user chooses an external source link. The
reader can distinguish the dated achievements from collected sample data;
playing style and strengths/weaknesses are not yet assessed. Unreviewed
players retain the official FIDE link with no selected-achievement card.
Link targets are at least 44px.

## Local release evidence (25 December 2026)

On rollover revision `34b626b`, all 282 unit tests in 68 files and
45 distinct mobile-first plus 45 distinct desktop browser checks passed.
Two pre-existing mobile tests initially reached their unchanged 120-second
timeouts and then passed in isolation (45.8 s and 52.4 s); assertions and
timeouts were not changed. The new phone test verifies 360×640, 390×844,
407×904 and 844×390, overflow, source links, unchanged date scope and
switching player without stale achievements or external requests. The
normal pinned production build reused the exact 8,700-file reviewed V6
corpus; the full tested artifact manifests match before and after
browser tests (SHA-256
`d3ef09e8f4b4e639bbfd69cddcbb6c9e3f1e235848a26b9dbd63d1405ad42f8a`).
Hosted and public verification passed below. Physical Android remains
a separate acceptance gate.

Public player data only, same synthetic December 2025 date-scope fixture
at 390×844 CSS pixels:
[before](ui-design/audits/master-achievements-2026-12-25/before-390.png),
[after, collapsed](ui-design/audits/master-achievements-2026-12-25/after-collapsed-390.png),
[after, expanded](ui-design/audits/master-achievements-2026-12-25/after-open-390.png).

## Hosted and public verification

[Pages run 51813391001](https://github.com/lifehacker1/chesslens/actions/runs/51813391001)
for commit `8fcba956cf6404059a5a923de52b811b047c4cd2` passed on 25 December
2026: 282 unit tests in 68 files, 186 mobile-first checks and 183 desktop
checks (three mobile-only skips). The reviewed 8,700-file corpus was
verified and reused; the tested production artifact remained unchanged
and deployment succeeded. Independently fetched public JavaScript
SHA-256 `2e7a1b8bfa9cf76ebfe0b72330c5b67f7a906cbf9080775e080176a78c3f8a0b`
and CSS SHA-256
`ecfcd5f3704bcedd53d971d4905c0c8cd63f2d2d035c1e26b3bec9827e48d5c1`
matched the tested artifact. All seven catalogue pointers and sampled
immutable scores and player-profile data, including retained prior
editions and Anand, Carlsen and Gukesh V6 scores, were verified.
