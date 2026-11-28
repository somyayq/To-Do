import { dateKey } from "./tasks.js";

export function newTaskId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

export function nextRecurringDate(
  value,
  recurrence,
  anchor,
  today = new Date(),
) {
  const date = value ? new Date(value) : new Date(today);
  date.setHours(12, 0, 0, 0);
  const day = anchor || date.getDate();
  const advance = () => {
    if (recurrence === "monthly") {
      date.setDate(1);
      date.setMonth(date.getMonth() + 1);
      date.setDate(
        Math.min(
          day,
          new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate(),
        ),
      );
    } else date.setDate(date.getDate() + (recurrence === "weekly" ? 7 : 1));
  };
  advance();
  while (dateKey(date) < dateKey(today)) advance();
  return date.toISOString();
}

export function completeTask(task, now = new Date()) {
  if (task.execution_status === "TERMINATED")
    return { ...task, execution_status: "INITIALIZED" };
  const completed = {
    ...task,
    last_completed_at: now.toISOString(),
    completion_count: (task.completion_count || 0) + 1,
  };
  if (task.recurrence && task.recurrence !== "none")
    return {
      ...completed,
      execution_status: "INITIALIZED",
      recurrence_anchor:
        task.recurrence_anchor ||
        new Date(task.termination_date || now).getDate(),
      termination_date: nextRecurringDate(
        task.termination_date,
        task.recurrence,
        task.recurrence_anchor,
        now,
      ),
      subtasks: (task.subtasks || []).map((item) => ({
        ...item,
        completed: false,
      })),
    };
  return { ...completed, execution_status: "TERMINATED" };
}

export function reminderDate(task) {
  if (
    !task.reminder_time ||
    !task.termination_date ||
    task.deleted_at ||
    task.execution_status === "TERMINATED"
  )
    return null;
  const date = new Date(task.termination_date);
  const [hours, minutes] = task.reminder_time.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function moveTask(tasks, id, targetId) {
  const ordered = [...tasks];
  const source = ordered.findIndex((task) => task._id === id);
  const target = ordered.findIndex((task) => task._id === targetId);
  if (source < 0 || target < 0 || source === target) return tasks;
  const [task] = ordered.splice(source, 1);
  ordered.splice(target, 0, task);
  return ordered.map((item, index) => ({ ...item, sort_order: index }));
}
