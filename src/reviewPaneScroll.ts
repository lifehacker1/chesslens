// Mark app-driven move-list centering for the existing dock auto-hide logic.
// Smooth scrolling can last several hundred milliseconds, and the duration
// varies by distance/device. A fixed timeout measured from its start can
// expose the final scroll events as a user swipe.
const active = new WeakMap<HTMLElement, () => void>();
const quietMs = 180;
const fallbackQuietMs = 600;
const nativeStallMs = 2000;
const scrollKeys = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
]);

export function scrollReviewPane(
  pane: HTMLElement,
  options: ScrollToOptions,
): () => void {
  active.get(pane)?.();
  let timer: ReturnType<typeof setTimeout>;
  const hasScrollEnd = "onscrollend" in pane;
  const clear = () => {
    if (active.get(pane) !== clear) return;
    clearTimeout(timer);
    pane.removeEventListener("scroll", onScroll);
    pane.removeEventListener("scrollend", onScrollEnd);
    pane.removeEventListener("wheel", onUserInput);
    pane.removeEventListener("touchstart", onUserInput);
    pane.removeEventListener("pointerdown", onUserInput);
    pane.removeEventListener("keydown", onUserInput);
    delete pane.dataset.programmaticScroll;
    active.delete(pane);
  };
  const onScroll = () => {
    clearTimeout(timer);
    // Modern browsers signal actual completion. A throttled slow device may
    // have long gaps between scroll events, so don't mistake those for the end.
    // Older browsers use a conservative quiet period and user input still wins.
    timer = setTimeout(clear, hasScrollEnd ? nativeStallMs : fallbackQuietMs);
  };
  const onScrollEnd = () => {
    // Include the last scroll event's animation-frame dock evaluation.
    clearTimeout(timer);
    timer = setTimeout(clear, quietMs);
  };
  const onUserInput = (event: Event) => {
    if (
      event.type === "keydown" &&
      !scrollKeys.has((event as KeyboardEvent).key)
    )
      return;
    // A new touch, wheel or scroll key takes precedence. Do not suppress real
    // scrolling while an interrupted centering animation settles.
    clear();
  };
  active.set(pane, clear);
  pane.dataset.programmaticScroll = "1";
  pane.addEventListener("scroll", onScroll, { passive: true });
  pane.addEventListener("scrollend", onScrollEnd, { passive: true });
  pane.addEventListener("wheel", onUserInput, { passive: true });
  pane.addEventListener("touchstart", onUserInput, { passive: true });
  pane.addEventListener("pointerdown", onUserInput, { passive: true });
  pane.addEventListener("keydown", onUserInput);
  // No scroll/scrollend is emitted if the requested position is already
  // visible. Keep the initial guard bounded and let user input clear it.
  timer = setTimeout(clear, hasScrollEnd ? nativeStallMs : fallbackQuietMs);
  pane.scrollTo(options);
  return clear;
}
