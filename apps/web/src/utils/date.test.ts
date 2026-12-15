import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatRelativeTime, todayLocalDay } from "./date";

const NOW = new Date(2026, 0, 5, 9, 30);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("todayLocalDay", () => {
  it("pads month and day", () => {
    expect(todayLocalDay()).toBe("2026-01-05");
  });
});

describe("formatRelativeTime", () => {
  const secondsAgo = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

  it("says just now under a minute", () => {
    expect(formatRelativeTime(secondsAgo(30))).toBe("just now");
  });

  it("uses minutes", () => {
    expect(formatRelativeTime(secondsAgo(5 * 60))).toBe(relative.format(-5, "minute"));
  });

  it("uses the largest unit that fits", () => {
    expect(formatRelativeTime(secondsAgo(3 * 24 * 60 * 60))).toBe(relative.format(-3, "day"));
  });

  it("handles future dates", () => {
    expect(formatRelativeTime(secondsAgo(-2 * 60 * 60))).toBe(relative.format(2, "hour"));
  });

  it("accepts ISO strings", () => {
    expect(formatRelativeTime(secondsAgo(14 * 24 * 60 * 60).toISOString())).toBe(relative.format(-2, "week"));
  });
});
