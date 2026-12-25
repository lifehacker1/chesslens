# Coordinate training

[Learn register](MASTER-TODO.md#learn) · [Trainer](../src/CoordinateTrainer.tsx) · [Scoring and storage](../src/coordinateTraining.ts) · [Styles](../src/coordinates.css)

## Player flow

Learn → Coordinates → choose Find or Name → choose a side and duration → Start. The two-second countdown precedes scoring. The first Mixed round starts with White on a fresh device. Later Mixed rounds face the opposite side of the most recently finished round. The board stays still during a round.

- **Find** — Tap the target. Use the settings icon for all square labels, edge coordinates or no labels. Edge labels are the default. A beginner can combine all labels, White and unlimited practice. For a harder round choose hidden labels and Mixed.
- **Name** — Identify the marked square with the file and rank buttons or a physical keyboard. Either order works. Choosing a second file replaces the first file. The board hides coordinates. The player can use keyboard focus and square names in Find and inspect the marked row and column in Name.
- **Feedback** — A check or cross appears on the board, with the correct answer after a miss. A correct answer holds for 180 ms and a correction for 540 ms before the next target. Feedback uses existing sound, haptic and reduced-motion preferences. Each prompt accepts one answer. A miss resets the streak. Every fifth correct answer in a row gets a short acknowledgement.
- **Navigation** — During play the portrait dock hides. Pause exposes Resume and Finish or Discard. Back from play saves a paused round and returns to Learn. Back from results or the map returns to setup. Reloading does not force a new destination. Reopen Learn → Coordinates to resume. A review and an active game stay separate.
- **Clock** — 30 and 60 seconds use a monotonic clock including feedback time. Unlimited shows elapsed seconds and has a Finish control. Hiding the document, navigating away or reloading pauses practice. Interrupted timed rounds and unlimited practice cannot set a personal best. A hard close recovers the most recently saved prompt and elapsed time. No background timer is required.
- **Scoring** — One point for each correct answer. Accuracy is correct answers divided by submitted answers. Average response is measured from prompt availability to submission, excluding feedback and countdown time. Records are separated by mode, side selection, assistance and duration. Name always uses the hidden-label record. The next target is uniformly sampled from the 63 remaining squares.

## Reading the map

Results show that round alone. The chart icon on setup shows the selected exercise across the latest 50 completed rounds, filtered by actual board side. Training aids and time controls are pooled in this practice view. Select a square for hits, attempts and mean response time. A dash means untried. Neutral squares stay ungraded below three attempts. Rounded accuracy bands are red below 50%, orange from 50%, yellow from 75% and green from 90%. Numeric labels remain visible independently of colour.

## Recovery and compatibility

- The trainer uses the shared colour parity helper, board palette, theme tokens, Learn heading, segmented choices and Back handler. It needs neither a FEN nor an engine worker. No network request or additional download is needed for a round.
- Local storage under `chesslens-coordinates-v1` keeps bests and the latest 50 rounds. Each round stores per-square hits, attempts and response milliseconds. The `-draft` suffix holds one unfinished round. The `-settings` suffix holds the chosen configuration. Unavailable storage displays a warning. Use one active trainer per browser profile because tabs share the same draft.
- [Backup](../src/backup.ts) accepts older files without the optional coordinates field. Restores merge unique round IDs in descending start time, retain the local copy of duplicate IDs and take the higher record for each configuration. Preferences require the existing restore-settings checkbox. Drafts stay on the original device.

## Follow-up work

- **CT09** — Offer a separate weak-square session from results. Try 50% low accuracy, 30% slow recognition and 20% uniform coverage with fallbacks for small samples. Keep ranked rounds uniform.
- **CT10** — Add dated scorecard trends, streaks, per-side sample counts, common confusions and a calendar. Add confusion-pair data and longer-lived summaries before promising lifetime statistics.
- **CT11** — Add memory sequences, legal piece reach, diagonals and square-colour exercises. Preserve the current review and game.
- **CT12** — Explore spoken prompts and blindfold exercises with visual equivalents and an offline capability check.

## Verification

[Unit tests](../src/coordinateTraining.test.ts) cover geometry, sampling, scoring, separation of records, bounded history and restore validation. [Browser checks](../e2e/coordinates.spec.ts) cover small portrait setup, repeated taps, Mixed orientation, keyboard and touch naming, countdown, pause, reload, personal bests and heatmap bands. [Backup checks](../e2e/backup.spec.ts) use a second browser context. Physical Android vibration and system Back still need an installed-device check.

### Short-phone release regression · 25 December 2026

Pages [run 51825977688](https://github.com/lifehacker1/chesslens/actions/runs/51825977688) passed 288 unit tests and 191 mobile checks but stopped before deployment: at 360 × 640, the Start button bottom was 559 CSS pixels, overlapping the dock starting at 558.3125. The same failure was reproduced locally on the identical production bundle. The short portrait setup board now reserves 12 additional CSS pixels, and the original test requires at least 8 pixels of clearance above the floating dock. The shared dock, active-round geometry and taller-phone/desktop styling are unchanged. The production build passed all 9 focused mobile checks followed by 6 desktop checks (3 mobile-only skips). A separate phone-rotation geometry smoke passed at 360 × 640, 390 × 844, 407 × 904 and 844 × 390. The tested artifact manifest was unchanged before and after tests. The follow-up release is verified below.

## Portrait captures

The first two captures use the same 390 × 844 Learn screen and default theme. The heatmap uses synthetic counts to show all four bands.

[Before](ui-design/audits/coordinates/before.png) · [After](ui-design/audits/coordinates/after.png) · [Setup at 360 × 640](ui-design/audits/coordinates/setup-mobile.png) · [Find at 407 × 904](ui-design/audits/coordinates/find-mobile.png) · [Name](ui-design/audits/coordinates/name-mobile.png) · [Heatmap](ui-design/audits/coordinates/samples-mobile.png)

## Published verification

The initial trainer passed 287 unit tests and 60 production-preview checks across Coordinates, Learn, Master Openings, themes and backup. Both offline cases preserved the reviewed move. The production build verified all 10,729 master games and warned about large chunks. Initial local results predate the calendar merge and short-phone correction.

[Pages at 9460e41](https://github.com/lifehacker1/chesslens/actions/runs/51830314985) deployed successfully with 192 mobile and 189 desktop passes and three desktop skips. In a fresh 360 × 640 mobile Edge emulation, the [published setup](ui-design/audits/coordinates/hosted-setup.png) showed 30.4 CSS pixels between Start and the dock. The chart opened all 64 squares. CT01–08 and CT13 are complete for the browser scope. CT09–12 remain pending.
