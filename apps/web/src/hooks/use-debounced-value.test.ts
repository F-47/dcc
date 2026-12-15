import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "./use-debounced-value";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderDebounced(initial: string, delayMs?: number) {
  return renderHook(({ value }) => useDebouncedValue(value, delayMs), { initialProps: { value: initial } });
}

describe("useDebouncedValue", () => {
  it("starts with the first value", () => {
    const { result } = renderDebounced("a");

    expect(result.current).toBe("a");
  });

  it("waits for the delay before updating", () => {
    const { result, rerender } = renderDebounced("a");

    rerender({ value: "ab" });
    act(() => vi.advanceTimersByTime(299));

    expect(result.current).toBe("a");

    act(() => vi.advanceTimersByTime(1));

    expect(result.current).toBe("ab");
  });

  it("restarts the wait on every change and keeps only the last value", () => {
    const { result, rerender } = renderDebounced("a", 100);

    rerender({ value: "ab" });
    act(() => vi.advanceTimersByTime(80));
    rerender({ value: "abc" });
    act(() => vi.advanceTimersByTime(80));

    expect(result.current).toBe("a");

    act(() => vi.advanceTimersByTime(20));

    expect(result.current).toBe("abc");
  });

  it("drops a pending update after unmount", () => {
    const { rerender, unmount } = renderDebounced("a");

    rerender({ value: "ab" });
    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
