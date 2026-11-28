import { useEffect, useState } from "react";
import Modal from "../ui/Modal";
import GlassSelect from "../ui/GlassSelect";

export default function FocusMode({
  tasks,
  agentId,
  requestedTaskId,
  open,
  onClose,
  onOpen,
  onComplete,
}) {
  const key = `task-os.focus.${agentId}`;
  const [session, setSession] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem(key)) || {
          duration: 25,
          remaining: 1500,
          endAt: null,
          taskId: null,
        }
      );
    } catch {
      return { duration: 25, remaining: 1500, endAt: null, taskId: null };
    }
  });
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
    const interval = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= session.endAt) {
        setFinished(true);
        setSession((s) => ({ ...s, endAt: null, remaining: 0 }));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [session.endAt]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(session));
    } catch {
      /* The current timer can still run without storage. */
    }
  }, [session, key]);
  function toggle() {
    setNow(Date.now());
    setFinished(false);
    setSession((s) => ({
      ...s,
      taskId: task?._id,
      endAt: s.endAt ? null : Date.now() + seconds * 1000,
      remaining: seconds,
    }));
  }
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  if (!open)
    return session.endAt ? (
      <button className="focus-mini secondary-button" onClick={onOpen}>
        Focus {clock} · Open
      </button>
    ) : null;
  return (
    <Modal title="Focus mode" onClose={onClose}>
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
                  setSession((s) => ({
                    ...s,
                    duration,
                    remaining: duration * 60,
                    endAt: null,
                  }));
                  setFinished(false);
                }}
                options={[
                  { value: "5", label: "5 minutes" },
                  { value: "15", label: "15 minutes" },
                  { value: "25", label: "25 minutes" },
                  { value: "50", label: "50 minutes" },
                ]}
              />
            </label>
            <div className="focus-actions">
              <button
                className="primary-button"
                onClick={toggle}
                disabled={seconds === 0}
              >
                {session.endAt ? "Pause timer" : "Start timer"}
              </button>
              <button
                className="secondary-button"
                onClick={() => {
                  setSession((s) => ({
                    ...s,
                    endAt: null,
                    remaining: s.duration * 60,
                  }));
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
                setSession((s) => ({
                  ...s,
                  endAt: null,
                  remaining: s.duration * 60,
                }));
                onClose();
              }}
            >
              Complete this task
            </button>
            {finished && (
              <p role="status">Session complete. Take a short break.</p>
            )}
          </>
        ) : (
          <p>No open tasks. Add a task to start a focus session.</p>
        )}
      </div>
    </Modal>
  );
}
