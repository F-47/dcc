import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearToken, getToken, setToken } from "./token-storage";

describe("token storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns null before a token is saved", () => {
    expect(getToken()).toBeNull();
  });

  it("saves and reads the token", () => {
    setToken("abc");

    expect(getToken()).toBe("abc");
  });

  it("clears the token", () => {
    setToken("abc");
    clearToken();

    expect(getToken()).toBeNull();
  });
});

describe("token storage when the browser blocks it", () => {
  beforeEach(() => {
    const blocked = () => {
      throw new DOMException("Access denied", "SecurityError");
    };

    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("never throws", () => {
    expect(() => setToken("abc")).not.toThrow();
    expect(() => clearToken()).not.toThrow();
    expect(getToken()).toBeNull();
  });
});
