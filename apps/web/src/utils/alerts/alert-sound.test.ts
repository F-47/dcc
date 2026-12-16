import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function stubAudioContext() {
  const frequencies: number[] = [];
  const contexts: FakeAudioContext[] = [];

  class FakeAudioContext {
    currentTime = 0;
    destination = {};
    resume = vi.fn(() => Promise.resolve());
    suspend = vi.fn(() => Promise.resolve());

    constructor() {
      contexts.push(this);
    }

    createOscillator() {
      const oscillator = {
        frequency: {
          set value(hz: number) {
            frequencies.push(hz);
          },
        },
        connect: (node: unknown) => node,
        start: vi.fn(),
        stop: vi.fn(),
      };

      return oscillator;
    }

    createGain() {
      return {
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: (node: unknown) => node,
      };
    }
  }

  vi.stubGlobal("AudioContext", FakeAudioContext);

  return { frequencies, contexts };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function loadSound() {
  const { playAlertSound } = await import("./alert-sound");

  return playAlertSound;
}

describe("playAlertSound", () => {
  it("plays a rising two-note chime", async () => {
    const { frequencies } = stubAudioContext();
    const playAlertSound = await loadSound();

    playAlertSound();

    expect(frequencies).toEqual([660, 880]);
  });

  it("suspends the audio shortly after, so the browser can rest", async () => {
    const { contexts } = stubAudioContext();
    const playAlertSound = await loadSound();

    playAlertSound();
    const [audio] = contexts;

    expect(audio.resume).toHaveBeenCalled();
    vi.advanceTimersByTime(599);
    expect(audio.suspend).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(audio.suspend).toHaveBeenCalledOnce();
  });

  it("reuses one audio context and waits for the last chime before suspending", async () => {
    const { contexts } = stubAudioContext();
    const playAlertSound = await loadSound();

    playAlertSound();
    vi.advanceTimersByTime(500);
    playAlertSound();
    vi.advanceTimersByTime(500);

    expect(contexts).toHaveLength(1);
    expect(contexts[0].suspend).not.toHaveBeenCalled();
  });
});
