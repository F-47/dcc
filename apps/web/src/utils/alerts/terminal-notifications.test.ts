import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/services/api/axios";
import { askNotificationPermission, notifyTerminal, OPEN_TERMINAL_EVENT } from "./terminal-notifications";

const alert = { title: "Claude is done", body: "deveye", sessionId: "terminal-1" };

function stubDesktop(isShown: boolean) {
  return vi.spyOn(api, "post").mockResolvedValue({ data: { data: { isShown } } });
}

function stubNotification(permission: NotificationPermission) {
  const created: Array<{
    title: string;
    options: NotificationOptions;
    onclick: (() => void) | null;
    close: () => void;
  }> = [];

  class FakeNotification {
    static permission = permission;
    static requestPermission = vi.fn();
    title: string;
    options: NotificationOptions;
    onclick: (() => void) | null = null;
    close = vi.fn();

    constructor(title: string, options: NotificationOptions) {
      this.title = title;
      this.options = options;
      created.push(this);
    }
  }

  vi.stubGlobal("Notification", FakeNotification);

  return { created, requestPermission: FakeNotification.requestPermission };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("askNotificationPermission", () => {
  it("asks when the user has not decided yet", () => {
    const { requestPermission } = stubNotification("default");

    askNotificationPermission();

    expect(requestPermission).toHaveBeenCalledOnce();
  });

  it("does not ask again once the user decided", () => {
    const { requestPermission } = stubNotification("denied");

    askNotificationPermission();

    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("does nothing in a browser without notifications", () => {
    expect(() => askNotificationPermission()).not.toThrow();
  });
});

describe("notifyTerminal", () => {
  it("leaves the alert to the desktop app when it shows it", async () => {
    const { created } = stubNotification("granted");
    const post = stubDesktop(true);

    await notifyTerminal(alert);

    expect(post).toHaveBeenCalledWith("/desktop/alerts", alert);
    expect(created).toEqual([]);
  });

  it("shows a browser notification that opens the terminal when clicked", async () => {
    const { created } = stubNotification("granted");
    stubDesktop(false);
    const focus = vi.spyOn(window, "focus").mockImplementation(() => {});
    const opened = vi.fn();
    window.addEventListener(OPEN_TERMINAL_EVENT, (event) => opened((event as CustomEvent<string>).detail), {
      once: true,
    });

    await notifyTerminal(alert);
    const [notification] = created;
    expect(notification).toMatchObject({ title: "Claude is done", options: { body: "deveye" } });
    notification.onclick?.();

    expect(focus).toHaveBeenCalled();
    expect(opened).toHaveBeenCalledWith("terminal-1");
    expect(notification.close).toHaveBeenCalled();
  });

  it("shows nothing without permission", async () => {
    const { created } = stubNotification("default");
    stubDesktop(false);

    await notifyTerminal(alert);

    expect(created).toEqual([]);
  });
});
