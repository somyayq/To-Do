import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { focusDurations } from "../../lib/profilePreferences";
import { sendSystemNotification } from "../../hooks/useReminders";
import Modal from "../ui/Modal";
import GlassSelect from "../ui/GlassSelect";

const idle = (duration) => ({ duration, remaining: duration * 60, endAt: null, taskId: null });
const durationOptions = focusDurations.map((minutes) => ({ value: String(minutes), label: `${minutes} minutes` }));

const completionTitle = "Focus session complete";
const completionMessage = "Take a short break.";

export default function FocusMode({
  tasks,
  agentId,
  requestedTaskId,
  open,
  onClose,
  onOpen,
  onComplete,
  guide,
  onStart,
  defaultMinutes = 25,
  systemNotifications = false,
}) {
  const key = `task-os.focus.${agentId}`;
  const [draft, setSession] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && (saved.taskId || saved.endAt || saved.remaining !== saved.duration * 60)) return saved;
    } catch {
      // Use the preferred duration without a stored session.
    }
    return null;
  });
  const session = draft ?? idle(defaultMinutes);
  const [now, setNow] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  const task =
    tasks.find((item) => item._id === (requestedTaskId || session.taskId)) ||
    tasks[0];
  const seconds = session.endAt
    ? Math.max(0, Math.ceil((session.endAt - now) / 1000))
    : session.remaining;
  useEffect(() => {
    if (!session.endAt) return;
    function tick() {
      const time = Date.now();
      setNow(time);
      if (time < session.endAt) return;
      clearTimeout(first);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
      setFinished(true);
      setSession((s) => ({ ...s, endAt: null, remaining: 0 }));
      if (systemNotifications)
        void sendSystemNotification(
          completionTitle,
          completionMessage,
          `task-os.focus-complete.${agentId}.${session.endAt}`,
          { silent: true },
        ).catch(() => {});
    }
    const interval = setInterval(tick, 1000);
    const first = setTimeout(tick, 0);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [session.endAt, agentId, systemNotifications]);
  useEffect(() => {
    try {
      if (draft) localStorage.setItem(key, JSON.stringify(draft));
      else localStorage.removeItem(key);
    } catch {
      /* The current timer can still run without storage. */
    }
  }, [draft, key]);
  function toggle() {
    setNow(Date.now());
    setFinished(false);
    setSession({
      ...session,
      taskId: task?._id,
      endAt: session.endAt ? null : Date.now() + seconds * 1000,
      remaining: seconds,
    });
    if (!session.endAt) onStart?.();
  }
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const completionNotice = finished && (
    <div className={`focus-completion ${open ? "focus-completion-inline" : "toast success"}`}>
      <span role="status">
        <Check size={17} aria-hidden="true" />
        <span><strong>{completionTitle}.</strong> {completionMessage}</span>
      </span>
      <button type="button" className="icon-button" aria-label="Dismiss focus notification" onClick={() => setFinished(false)}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
  if (!open)
    return session.endAt ? (
      <button className="focus-mini secondary-button" onClick={onOpen}>
        Focus {clock} · Open
      </button>
    ) : completionNotice;
  return (
    <Modal title="Focus mode" onClose={onClose}>
      {guide}
      {completionNotice}
      <div className="focus-content">
        {task ? (
          <>
            <p className="eyebrow">ONE THING AT A TIME</p>
            <h3>{task.directive}</h3>
            {task.notes && <p className="focus-notes">{task.notes}</p>}
            <div
              className="focus-clock"
              role="timer"
              aria-label="Time remaining"
            >
              {clock}
            </div>
            <label>
              Session length
              <GlassSelect
                aria-label="Focus duration"
                value={String(session.duration)}
                disabled={Boolean(session.endAt)}
                onValueChange={(value) => {
                  const duration = Number(value);
                  setSession(idle(duration));
                  setFinished(false);
                }}
                options={durationOptions}
              />
            </label>
            <div className="focus-actions">
              <button
                className="primary-button"
                data-guide-target={guide && seconds > 0 ? "" : undefined}
                onClick={toggle}
                disabled={seconds === 0}
              >
                {session.endAt ? "Pause timer" : "Start timer"}
              </button>
              <button
                className="secondary-button"
                data-guide-target={guide && seconds === 0 ? "" : undefined}
                onClick={() => {
                  setSession(finished || !seconds || session.duration === defaultMinutes ? null : idle(session.duration));
                  setFinished(false);
                }}
              >
                Reset timer
              </button>
            </div>
            <button
              className="text-button"
              onClick={() => {
                onComplete(task._id);
                setSession(null);
                onClose();
              }}
            >
              Complete this task
            </button>
          </>
        ) : (
          <p>No open tasks. Add a task to start a focus session.</p>
        )}
      </div>
    </Modal>
  );
}
