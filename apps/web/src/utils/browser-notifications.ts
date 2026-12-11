export function askNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
}

export function showBrowserNotification(title: string, body: string, onClick: () => void) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const notification = new Notification(title, { body });
  notification.onclick = () => {
    window.focus();
    onClick();
    notification.close();
  };
}
