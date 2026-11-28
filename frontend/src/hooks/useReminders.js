import { useEffect } from "react";
import { reminderDate } from "../lib/taskFeatures";

export async function sendSystemNotification(title, body, tag, options = {}) {
  if (!("Notification" in window) || Notification.permission !== "granted")
    return;
  const registration =
    "serviceWorker" in navigator
      ? await navigator.serviceWorker.getRegistration()
      : null;
  const notification = { body, tag, icon: "/icon.svg", ...options };
  if (registration)
    await registration.showNotification(title, notification);
  else new Notification(title, notification);
}

export default function useReminders(tasks, agentId, enabled, onReminder) {
  useEffect(() => {
    async function check() {
      for (const task of tasks) {
        const due = reminderDate(task);
        if (
          !due ||
          due.getTime() > Date.now() ||
          Date.now() - due.getTime() > 86400000
        )
          continue;
        const key = `task-os.reminder.${agentId}.${task._id}.${due.getTime()}`;
        if (localStorage.getItem(key)) continue;
        try {
          localStorage.setItem(key, "shown");
          onReminder(task);
          if (enabled)
            await sendSystemNotification(
              "Task OS reminder",
              task.directive,
              key,
            );
        } catch {
          /* The in-app reminder remains available if system delivery fails. */
        }
      }
    }
    const first = setTimeout(check, 0);
    const interval = setInterval(check, 15000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
    };
  }, [tasks, agentId, enabled, onReminder]);
}
