# Review and Games consistency audit · 22 December 2026

Baseline: main `35f60d9170a429898eaa4ed1e1efacdd4e592d6d`, production
build matching the published asset names from Pages run 51047880710. This is
a targeted styling repair, not a redesign of the user's preferred Review screen.
The existing portrait layout, vertical move list, board menu options, dock
design, navigation destinations and auto-hide behavior remain unchanged.

## Findings and repair

| ID | Baseline evidence | Repair and acceptance |
| --- | --- | --- |
| RG-01 | At 740 × 360 CSS pixels in Obsidian Jade, the Review board measured 0 × 0; the wrap was 18 × 20. Both mobile theme formulas subtracted more than the viewport height. The existing 844 × 390 check selected the desktop layout and missed this. The board's generic 44px button minimum also clipped the ranks when its available size was small. | Reuse the desktop side-by-side arrangement only in short mobile landscape (up to 800px width and 446px height). Fit all 64 equal cells inside the actual board, preserve selected move across rotation, reserve a distinct stop-analysis control below the board instead of obscuring the bottom rank, and keep the dock unchanged. |
| RG-02 | The Review sticky move heading resolved to transparent, and the move button minimum was overridden to 40px (sample occupied 47px). Underlying moves could show through the heading. | Opaque semantic surface; restore shared minimum 44px. Preserve move classifications and navigation. |
| RG-03 | At 390 × 844, Games' New game and Import PGN both computed to accent rgb(89,212,157), with the progress count squeezed between the two actions. | Use the existing Import PGN primary class only; keep New game secondary and put status above the action group on narrow phones. Both actions retained. |
| RG-04 | Individual saved/recent game rows were included in glass backdrop blur rules, violating the component guide. Higher-specificity card skin overrode the active review border and shadow. | Solid rows; restore the semantic accent inset marker for the current review. Keep macro navigation blur/solid preference unchanged. |
| RG-05 | Chess.com Recent used a separate action cluster and ungrouped filter fields/footer, while saved games used `library-card-actions`, `library-filter-fields` and `library-filter-footer`. Source-level evidence. | Reuse the saved-game layout wrappers and matching-game count/primary footer. Preserve existing buttons, exact actions, filter data and accessible names. No new archive queries or storage changes. |

Scope: existing routes, Review and Games CSS, recent game presentation and
focused browser assertions. No engine, scoring, clock or database schema changes.
The two new feature requests (GL-01 date grouping and GL-02 activity calendar)
are not part of this repair.

## Browser evidence

Synthetic/default Opera Game and fictional PGN/Chess.com fixtures only. Browser
emulation (not physical Android). Observed baseline portrait board 339 × 339;
the landscape board measured 0 × 0. The initial repair measured 199 × 199
in short landscape. The final version reserves room for Stop analysis: 166 × 166, all eight ranks visible, while the portrait board stays 339 × 339. Final checks additionally assert every square's geometry.
Baseline and after captures compare the same theme and viewport; background
analysis progress may differ because the engine continues running.

[Matched before/after captures](before-after.jpg) use the same viewport and theme, laid out at CSS-pixel scale for comparison.

## Verification

Local validation uses the pinned lockfile (the large Stockfish package could
not be downloaded locally; the same pinned Lite JS/WASM was fetched from the
existing release and SHA-256 checked against its published checksums). No
package or lockfile changes are included. The production TypeScript/Vite build
passed. 167 of 168 unit tests passed in a concurrent run; the unchanged opening
legality test timed out under load, then all ten learning tests passed in
isolation. All 168 distinct unit assertions are now verified.

The exact final product build passed eight desktop/mobile focused Review and
Games tests plus the desktop all-destination matrix. The earlier candidate
also passed Review move scrolling, alternative navigation and mobile-only dock
auto-hide. The broad mobile matrix hit its existing 120-second budget late in
the third theme; no failed layout assertion. Parameterize the unchanged matrix
by theme, retaining all three themes, four viewports and eight destinations
with no assertions removed, retries increased or timeout changed. This gives
a separate failure location and execution budget for each independent theme;
state-preservation tests remain separate. All three mobile theme-matrix cases then passed (25.3s Current, 44.6s Jade, 38.9s Obsidian Jade). No reported regression remains in this targeted local gate. The full CI release gate still must pass before Pages can publish.

Local validation and the hosted deployment are separate. Physical Android,
haptics, rotation/reload and default-theme approval remain open. No claim of
Android device acceptance. Further audit of other destinations is separate.
