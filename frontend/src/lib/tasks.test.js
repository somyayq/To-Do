import { test } from "node:test";
import assert from "node:assert/strict";
import { dateKey, matchesCategory, selectTasks, toDateValue } from "./tasks.js";

const today = new Date(2026, 10, 28, 12);
const tasks = [
  {
    _id: "1",
    directive: "Write notes",
    execution_status: "INITIALIZED",
    threat_level: "LOW_THREAT",
    termination_date: new Date(2026, 10, 28, 0).toISOString(),
    initialized_at: "2026-11-27T12:00:00Z",
  },
  {
    _id: "2",
    directive: "Book tickets",
    execution_status: "INITIALIZED",
    threat_level: "CRITICAL",
    termination_date: new Date(2026, 11, 1, 12).toISOString(),
    initialized_at: "2026-11-28T12:00:00Z",
  },
  {
    _id: "3",
    directive: "Read book",
    execution_status: "TERMINATED",
    threat_level: "CRITICAL",
    termination_date: new Date(2026, 10, 28, 12).toISOString(),
  },
  {
    _id: "4",
    directive: "Plan weekend",
    execution_status: "INITIALIZED",
    threat_level: "HIGH_THREAT",
    termination_date: null,
  },
];
const ids = (items) => items.map((task) => task._id);

test("My Day uses local calendar dates and excludes archived and undated tasks", () => {
  assert.deepEqual(ids(selectTasks(tasks, { category: "My Day", today })), [
    "1",
  ]);
  assert.equal(matchesCategory(tasks[1], "My Day", today), false);
  assert.equal(dateKey(today), "2026-11-28");
  assert.equal(toDateValue(tasks[0].termination_date), "2026-11-28");
  assert.equal(toDateValue(null), "");
});
test("all active tasks remain discoverable; importance and archive do not overlap", () => {
  assert.deepEqual(
    ids(selectTasks(tasks, { category: "All Tasks", sort: "title" })),
    ["2", "4", "1"],
  );
  assert.deepEqual(ids(selectTasks(tasks, { category: "Important" })), ["2"]);
  assert.deepEqual(ids(selectTasks(tasks, { category: "Archived" })), ["3"]);
});
test("search ignores case and surrounding spaces and composes with the view", () => {
  assert.deepEqual(
    ids(selectTasks(tasks, { category: "All Tasks", search: "  BOOK  " })),
    ["2"],
  );
  assert.deepEqual(
    selectTasks(tasks, { category: "Important", search: "notes" }),
    [],
  );
});
test("sorts due dates with undated tasks last, full priority levels, and newest first", () => {
  assert.deepEqual(
    ids(selectTasks(tasks, { category: "All Tasks", sort: "due" })),
    ["1", "2", "4"],
  );
  assert.deepEqual(
    ids(selectTasks(tasks, { category: "All Tasks", sort: "priority" })),
    ["2", "4", "1"],
  );
  assert.deepEqual(
    ids(selectTasks(tasks, { category: "All Tasks", sort: "newest" })),
    ["2", "1", "4"],
  );
  assert.deepEqual(ids(tasks), ["1", "2", "3", "4"]);
});
