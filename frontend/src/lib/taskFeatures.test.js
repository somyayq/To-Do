import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completeTask,
  nextRecurringDate,
  moveTask,
  reminderDate,
} from "./taskFeatures.js";
import { dateKey } from "./tasks.js";

test("monthly repeats keep the original day across short months and leap years", () => {
  const february = nextRecurringDate(
    new Date(2026, 0, 31, 12).toISOString(),
    "monthly",
    31,
    new Date(2026, 0, 31),
  );
  assert.equal(dateKey(new Date(february)), "2026-02-28");
  assert.equal(
    dateKey(
      new Date(
        nextRecurringDate(february, "monthly", 31, new Date(2026, 1, 28)),
      ),
    ),
    "2026-03-31",
  );
  assert.equal(
    dateKey(
      new Date(
        nextRecurringDate(
          new Date(2028, 0, 31).toISOString(),
          "monthly",
          31,
          new Date(2028, 0, 31),
        ),
      ),
    ),
    "2028-02-29",
  );
});
test("completing a repeat schedules the next occurrence and resets subtasks without losing notes", () => {
  const task = {
    directive: "Weekly review",
    notes: "Keep this",
    recurrence: "weekly",
    termination_date: new Date(2026, 10, 20, 12).toISOString(),
    execution_status: "INITIALIZED",
    subtasks: [{ id: "a", title: "Review", completed: true }],
  };
  const result = completeTask(task, new Date(2026, 10, 28, 12));
  assert.equal(dateKey(new Date(result.termination_date)), "2026-12-04");
  assert.equal(result.execution_status, "INITIALIZED");
  assert.equal(result.completion_count, 1);
  assert.equal(result.subtasks[0].completed, false);
  assert.equal(result.notes, "Keep this");
  assert.equal(task.subtasks[0].completed, true);
});
test("manual reordering preserves task identity, notes and hidden tasks", () => {
  const tasks = [{ _id: "a", notes: "A" }, { _id: "b" }, { _id: "c" }];
  const ordered = moveTask(tasks, "c", "a");
  assert.deepEqual(
    ordered.map((t) => t._id),
    ["c", "a", "b"],
  );
  assert.deepEqual(
    ordered.map((t) => t.sort_order),
    [0, 1, 2],
  );
  assert.equal(ordered[1].notes, "A");
  assert.equal(tasks[0]._id, "a");
});
test("reminder timestamps use local time and exclude completed or deleted tasks", () => {
  const task = {
    termination_date: new Date(2026, 10, 28, 12).toISOString(),
    reminder_time: "09:30",
  };
  const due = reminderDate(task);
  assert.equal(due.getHours(), 9);
  assert.equal(due.getMinutes(), 30);
  assert.equal(reminderDate({ ...task, deleted_at: "2026-11-28" }), null);
  assert.equal(reminderDate({ ...task, execution_status: "TERMINATED" }), null);
});
