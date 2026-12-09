import { describe, expect, it, vi } from "vitest";
import { createHistoryBackController } from "./appHistory";

function mockWindow() {
  let state: unknown = null;
  let index = 0;
  const entries: unknown[] = [null];
  const listeners = new Set<() => void>();

  return {
    get state() {
      return state;
    },
    get depthInHistory() {
      return index;
    },
    history: {
      get state() {
        return state;
      },
      replaceState(next: unknown) {
        state = next;
        entries[index] = next;
      },
      pushState(next: unknown) {
        entries.splice(index + 1);
        entries.push(next);
        index = entries.length - 1;
        state = next;
      },
      back() {
        if (index > 0) {
          index--;
          state = entries[index];
          for (const fn of listeners) fn();
        }
      },
    } as unknown as History,
    addEventListener(type: string, fn: EventListenerOrEventListenerObject) {
      if (type === "popstate" && typeof fn === "function")
        listeners.add(fn as () => void);
    },
    removeEventListener(type: string, fn: EventListenerOrEventListenerObject) {
      if (type === "popstate" && typeof fn === "function")
        listeners.delete(fn as () => void);
    },
  };
}

describe("createHistoryBackController", () => {
  it("pushes one sentinel for nested layers, pops top-down on back, and exits only at root", async () => {
    const win = mockWindow();
    const ctrl = createHistoryBackController(win);
    const cleanup = ctrl.init();

    const first = Symbol("learn");
    const second = Symbol("openings");
    const firstBack = vi.fn(() => ctrl.remove(first));
    const secondBack = vi.fn(() => ctrl.remove(second));

    ctrl.push(first, firstBack);
    ctrl.push(second, secondBack);
    await Promise.resolve();

    expect(win.depthInHistory).toBe(1);
    expect(ctrl.depth()).toBe(2);

    // First system back gesture pops second layer and keeps sentinel for the remaining layer.
    win.history.back();
    expect(secondBack).toHaveBeenCalledTimes(1);
    expect(firstBack).not.toHaveBeenCalled();
    expect(ctrl.depth()).toBe(1);
    expect(win.depthInHistory).toBe(1);

    // Second system back gesture pops the last layer and stays at root without sentinel.
    win.history.back();
    await Promise.resolve();
    expect(firstBack).toHaveBeenCalledTimes(1);
    expect(ctrl.depth()).toBe(0);
    expect(win.depthInHistory).toBe(0);

    cleanup();
  });

  it("re-pushes sentinel when a back handler blocks leaving", async () => {
    const win = mockWindow();
    const ctrl = createHistoryBackController(win);
    ctrl.init();

    const play = Symbol("play");
    ctrl.push(play, () => false);
    await Promise.resolve();

    expect(win.depthInHistory).toBe(1);
    win.history.back();
    expect(win.depthInHistory).toBe(1);
    expect(ctrl.depth()).toBe(1);
  });

  it("pops the sentinel cleanly when all handlers close programmatically", async () => {
    const win = mockWindow();
    const ctrl = createHistoryBackController(win);
    ctrl.init();

    const tab = Symbol("games");
    const handler = vi.fn();
    ctrl.push(tab, handler);
    await Promise.resolve();
    expect(win.depthInHistory).toBe(1);

    ctrl.remove(tab);
    await Promise.resolve();
    expect(win.depthInHistory).toBe(0);
    expect(handler).not.toHaveBeenCalled();
  });

  it("pops highest-priority child layer even if parent registered later", async () => {
    const win = mockWindow();
    const ctrl = createHistoryBackController(win);
    ctrl.init();

    const child = Symbol("opening-lesson");
    const subTab = Symbol("openings");
    const rootTab = Symbol("learn");
    const order: string[] = [];

    // React mounts children before parents: child pushes first, parent pushes last.
    ctrl.push(child, () => {
      order.push("child");
      ctrl.remove(child);
    }, 3);
    ctrl.push(subTab, () => {
      order.push("subTab");
      ctrl.remove(subTab);
    }, 2);
    ctrl.push(rootTab, () => {
      order.push("rootTab");
      ctrl.remove(rootTab);
    }, 1);
    await Promise.resolve();

    win.history.back();
    win.history.back();
    win.history.back();
    expect(order).toEqual(["child", "subTab", "rootTab"]);
  });
});
