import type { TDesktopAlert } from "@deveye/shared";
import { api } from "@/services/api/axios";
import type { TApiEnvelope } from "@/services/api/types";

// The desktop app sends this after a click on an alert, with the terminal's id.
export const OPEN_TERMINAL_EVENT = "deveye:open-terminal";

export function askNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
}

export async function notifyTerminal(alert: TDesktopAlert) {
  if (!(await showInDesktop(alert))) showInBrowser(alert);
}

// The desktop app's web view never passes the page's own notifications on to Windows.
async function showInDesktop(alert: TDesktopAlert) {
  try {
    const response = await api.post<TApiEnvelope<{ isShown: boolean }>>("/desktop/alerts", alert);
    return response.data.data.isShown;
  } catch {
    return false;
  }
}

function showInBrowser({ title, body, sessionId }: TDesktopAlert) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const notification = new Notification(title, { body });
  notification.onclick = () => {
    window.focus();
    window.dispatchEvent(new CustomEvent(OPEN_TERMINAL_EVENT, { detail: sessionId }));
    notification.close();
  };
}
