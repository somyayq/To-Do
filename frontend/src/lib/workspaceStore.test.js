import { test } from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceStore } from "./workspaceStore.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) || null,
    setItem: (key, value) => data.set(key, value),
  };
}
const draft = { _id: "task", directive: "Offline draft", revision: 0 };

test("offline edits survive reload and sync with stable IDs on reconnection", async () => {
  const storage = memoryStorage();
  let connected = false;
  const remote = new Map();
  const calls = [];
  const client = {
    put: async (path, body) => {
      calls.push(body);
      const task = { ...body, revision: body.base_revision + 1 };
      remote.set(body._id, task);
      return { data: task };
    },
    get: async () => ({ data: [...remote.values()] }),
  };
  const first = createWorkspaceStore({
    agentId: "user",
    storage,
    client,
    online: () => connected,
  });
  first.write([draft]);
  assert.equal(first.getSnapshot().tasks[0].directive, "Offline draft");
  const reloaded = createWorkspaceStore({
    agentId: "user",
    storage,
    client,
    online: () => connected,
  });
  assert.equal(reloaded.getSnapshot().pending.task.task._id, "task");
  connected = true;
  await reloaded.sync();
  assert.equal(calls.length, 1);
  assert.equal(calls[0]._id, "task");
  assert.deepEqual(reloaded.getSnapshot().pending, {});
  assert.equal(reloaded.getSnapshot().tasks[0].revision, 1);
});
test("an edit during a request stays queued with the acknowledged server revision", async () => {
  let connected = false;
  let release;
  const remote = { ...draft, revision: 1 };
  const client = {
    put: () =>
      new Promise((resolve) => {
        release = () => resolve({ data: remote });
      }),
    get: async () => ({ data: [remote] }),
  };
  const store = createWorkspaceStore({
    agentId: "u",
    storage: memoryStorage(),
    client,
    online: () => connected,
  });
  store.write([draft]);
  connected = true;
  const sending = store.sync();
  store.write([{ ...draft, directive: "Newer edit" }]);
  release();
  await sending;
  assert.equal(store.getSnapshot().tasks[0].directive, "Newer edit");
  assert.equal(store.getSnapshot().pending.task.baseRevision, 1);
});
test("remote conflicts preserve local drafts until the user picks a version", async () => {
  let connected = false;
  const remote = { ...draft, directive: "Server version", revision: 4 };
  const client = {
    put: async () => {
      throw { response: { status: 409, data: { task: remote } } };
    },
    get: async () => ({ data: [remote] }),
  };
  const store = createWorkspaceStore({
    agentId: "u",
    storage: memoryStorage(),
    client,
    online: () => connected,
  });
  store.write([draft]);
  connected = true;
  await store.sync();
  assert.equal(store.getSnapshot().tasks[0].directive, draft.directive);
  assert.equal(store.getSnapshot().conflicts.task.revision, 4);
  connected = false;
  store.resolve("task", false);
  assert.equal(store.getSnapshot().tasks[0].directive, "Server version");
  assert.equal(store.getSnapshot().pending.task, undefined);
});
test("storage failure never reports an unsaved edit as saved", () => {
  const store = createWorkspaceStore({
    agentId: "u",
    storage: {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    },
    client: {},
    online: () => false,
  });
  assert.throws(() => store.write([draft]), /quota/);
  assert.deepEqual(store.getSnapshot().tasks, []);
});
test("a deleted task and its undo survive offline queuing without duplicate creates", () => {
  const store = createWorkspaceStore({
    agentId: "u",
    storage: memoryStorage(),
    client: {},
    online: () => false,
  });
  store.write([draft]);
  store.write([{ ...draft, deleted_at: new Date().toISOString() }]);
  store.write([{ ...draft, deleted_at: null }]);
  assert.equal(store.getSnapshot().tasks.length, 1);
  assert.equal(store.getSnapshot().tasks[0].deleted_at, null);
  assert.equal(Object.keys(store.getSnapshot().pending).length, 1);
});
