import { test } from "node:test";
import assert from "node:assert/strict";
import { createTaskSyncHandler } from "./taskSync.js";
import { taskPayload } from "./taskValidation.js";
import { Operation } from "./models/operations.js";

const id = "123456789012345678901234";
const agent = "abcdefabcdefabcdefabcdef";
const body = {
  directive: "Offline task",
  agent_id: agent,
  base_revision: 0,
  operation_id: "operation-a",
  notes: "Notes",
  category: "Work",
  subtasks: [{ id: "a", title: "Read", completed: false }],
};
function harness() {
  let stored = null;
  let writes = 0;
  const model = {
    findById: async () => stored,
    create: async (data) => {
      writes++;
      stored = structuredClone(data);
      return stored;
    },
    findOneAndUpdate: async (query, update, options) => {
      assert.equal(options.runValidators, true);
      assert.equal(query.agent_id, agent);
      writes++;
      stored = {
        ...stored,
        ...update.$set,
        revision: stored.revision + update.$inc.revision,
      };
      return stored;
    },
  };
  const handler = createTaskSyncHandler({
    Operation: model,
    isValidObjectId: (value) => /^[a-f\d]{24}$/i.test(value),
  });
  return {
    get stored() {
      return stored;
    },
    get writes() {
      return writes;
    },
    async request(data) {
      let status = 200;
      let result;
      await handler(
        { params: { id }, body: data },
        {
          status(code) {
            status = code;
            return this;
          },
          json(value) {
            result = structuredClone(value);
            return this;
          },
        },
      );
      return { status, result };
    },
  };
}
test("stable IDs and operation IDs make a dropped-response retry idempotent", async () => {
  const h = harness();
  const created = await h.request(body);
  assert.equal(created.status, 201);
  assert.equal(created.result.revision, 1);
  const retry = await h.request(body);
  assert.equal(retry.status, 200);
  assert.equal(h.writes, 1);
});
test("revision conflicts do not overwrite remote edits; deleted tasks can be restored", async () => {
  const h = harness();
  await h.request(body);
  const conflict = await h.request({
    ...body,
    operation_id: "operation-b",
    directive: "Stale change",
  });
  assert.equal(conflict.status, 409);
  assert.equal(h.stored.directive, body.directive);
  const deleted = await h.request({
    ...body,
    base_revision: 1,
    operation_id: "delete",
    deleted_at: new Date().toISOString(),
  });
  assert.equal(deleted.result.revision, 2);
  assert.ok(deleted.result.deleted_at);
  const restored = await h.request({
    ...body,
    base_revision: 2,
    operation_id: "undo",
    deleted_at: null,
  });
  assert.equal(restored.result.deleted_at, null);
  assert.equal(restored.result.revision, 3);
});
test("task ownership and validation reject invalid writes before persistence", async () => {
  const h = harness();
  await h.request(body);
  assert.equal(
    (
      await h.request({
        ...body,
        agent_id: "999999999999999999999999",
        operation_id: "other",
      })
    ).status,
    403,
  );
  assert.equal(
    (await h.request({ ...body, directive: " ", operation_id: "invalid" }))
      .status,
    400,
  );
  assert.equal(h.writes, 1);
  assert.throws(
    () => taskPayload({ ...body, recurrence: "daily" }),
    /due date/,
  );
  assert.throws(
    () => taskPayload({ ...body, reminder_time: "25:00" }),
    /reminder time/,
  );
  assert.throws(
    () =>
      taskPayload({
        ...body,
        subtasks: [
          { id: "a", title: "a" },
          { id: "a", title: "b" },
        ],
      }),
    /unique/,
  );
});
test("the schema accepts new fields and rejects unsupported recurrence without a database", async () => {
  const operation = new Operation({
    ...taskPayload(body),
    agent_id: agent,
    recurrence: "monthly",
    recurrence_anchor: 31,
    termination_date: new Date(),
  });
  await operation.validate();
  assert.equal(operation.notes, "Notes");
  assert.equal(operation.subtasks[0].title, "Read");
  operation.recurrence = "yearly";
  await assert.rejects(operation.validate(), /recurrence/);
});
