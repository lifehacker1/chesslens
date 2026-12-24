import { afterEach, expect, test, vi } from "vitest";
import { scrollReviewPane } from "./reviewPaneScroll";

function pane(native = true) {
  return Object.assign(new EventTarget(), native ? { onscrollend: null } : {}, {
    dataset: {} as Record<string, string>,
    scrollTo: vi.fn(),
  }) as unknown as HTMLElement;
}
afterEach(() => vi.useRealTimers());

test("programmatic marker covers late smooth scroll events and clears after settling", () => {
  vi.useFakeTimers();
  const element = pane();
  scrollReviewPane(element, { top: 500, behavior: "smooth" });
  for (let i = 0; i < 6; i++) {
    vi.advanceTimersByTime(350);
    element.dispatchEvent(new Event("scroll"));
    expect(element.dataset.programmaticScroll).toBe("1");
  }
  element.dispatchEvent(new Event("scrollend"));
  vi.advanceTimersByTime(179);
  expect(element.dataset.programmaticScroll).toBe("1");
  vi.advanceTimersByTime(1);
  expect(element.dataset.programmaticScroll).toBeUndefined();
});

test("replacement owns the marker; user gestures and no-op scroll release it", () => {
  vi.useFakeTimers();
  const element = pane();
  const old = scrollReviewPane(element, { top: 200, behavior: "smooth" });
  vi.advanceTimersByTime(100);
  const current = scrollReviewPane(element, { top: 300, behavior: "smooth" });
  old();
  expect(element.dataset.programmaticScroll).toBe("1");
  element.dispatchEvent(new Event("touchstart"));
  expect(element.dataset.programmaticScroll).toBeUndefined();
  current();
  scrollReviewPane(element, { top: 300, behavior: "instant" });
  vi.advanceTimersByTime(2000);
  expect(element.dataset.programmaticScroll).toBeUndefined();
});

test("older browser fallback restarts the quiet period on each scroll", () => {
  vi.useFakeTimers();
  const element = pane(false);
  scrollReviewPane(element, { top: 100, behavior: "smooth" });
  vi.advanceTimersByTime(400);
  element.dispatchEvent(new Event("scroll"));
  vi.advanceTimersByTime(400);
  expect(element.dataset.programmaticScroll).toBe("1");
  vi.advanceTimersByTime(200);
  expect(element.dataset.programmaticScroll).toBeUndefined();
});
