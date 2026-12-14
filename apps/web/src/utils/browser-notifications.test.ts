import { afterEach, describe, expect, it, vi } from "vitest";
import { askNotificationPermission, showBrowserNotification } from "./browser-notifications";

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

describe("showBrowserNotification", () => {
  it("shows the notification, and a click focuses the app and closes it", () => {
    const { created } = stubNotification("granted");
    const focus = vi.spyOn(window, "focus").mockImplementation(() => {});
    const onClick = vi.fn();

    showBrowserNotification("Claude is done", "dcc", onClick);

    const [notification] = created;
    expect(notification).toMatchObject({ title: "Claude is done", options: { body: "dcc" } });

    notification.onclick?.();

    expect(focus).toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledOnce();
    expect(notification.close).toHaveBeenCalled();
  });

  it("shows nothing without permission", () => {
    const { created } = stubNotification("default");

    showBrowserNotification("Claude is done", "dcc", vi.fn());

    expect(created).toEqual([]);
  });
});
