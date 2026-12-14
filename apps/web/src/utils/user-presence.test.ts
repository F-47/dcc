import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const MINUTE = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => {
  vi.useRealTimers();
});

async function loadPresence() {
  const { isUserAway } = await import("./user-presence");

  return isUserAway;
}

describe("isUserAway", () => {
  it("is false right away", async () => {
    const isUserAway = await loadPresence();

    expect(isUserAway()).toBe(false);
  });

  it("is true after three quiet minutes", async () => {
    const isUserAway = await loadPresence();

    vi.advanceTimersByTime(3 * MINUTE);
    expect(isUserAway()).toBe(false);

    vi.advanceTimersByTime(1);
    expect(isUserAway()).toBe(true);
  });

  it.each(["keydown", "pointerdown", "pointermove", "wheel"])("counts %s as activity", async (type) => {
    const isUserAway = await loadPresence();

    vi.advanceTimersByTime(5 * MINUTE);
    window.dispatchEvent(new Event(type));

    expect(isUserAway()).toBe(false);
  });
});
