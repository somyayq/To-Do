import test from "node:test";
import assert from "node:assert/strict";
import { createAccountPreferenceStore } from "./accountPreferenceStore.js";

function storage() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
}

test("two devices sync preferences without overwriting unrelated settings", async () => {
  let remote = { showQuote: true };
  const client = {
    get: async () => ({ data: remote }),
    patch: async (_url, change) => ({ data: (remote = { ...remote, ...change }) }),
  };
  const tablet = storage();
  tablet.setItem("task-os.account-preferences.user", JSON.stringify({
    pending: { focusSound: true },
  }));
  const laptop = storage();
  let online = false;
  const create = (device, id = "user") => createAccountPreferenceStore({
    accountId: id, storage: device, client, token: "mock-token", online: () => online,
  });

  create(tablet).update({ focusMinutes: 15 });
  const restarted = create(tablet);
  assert.equal(restarted.getSnapshot().values.focusMinutes, 15);
  remote = { ...remote, homeView: "Important", guideSeen: true };
  online = true;
  await restarted.sync();
  const second = create(laptop);
  await second.sync();
  assert.deepEqual(second.getSnapshot().values, remote);
  assert.deepEqual(remote, { showQuote: true, homeView: "Important", guideSeen: true, focusMinutes: 15 });
  assert.deepEqual(create(tablet, "other-user").getSnapshot().values, {});
});

test("local profile migration fills missing server fields and preserves existing preferences", async () => {
  const device = storage();
  device.setItem("task-os.profile.user", JSON.stringify({ displayName: "Local", goal: "Study", homeView: "My Day" }));
  let data = { displayName: "Synced", homeView: "All Tasks" };
  const client = {
    get: async () => ({ data }),
    patch: async (_url, fields) => ({ data: (data = { ...data, ...fields }) }),
  };
  const store = createAccountPreferenceStore({
    accountId: "user", storage: device, client, token: "mock-token", online: () => true,
  });
  await store.sync();
  assert.deepEqual(store.getSnapshot().values, {
    displayName: "Synced", homeView: "All Tasks", goal: "Study", guideSeen: true,
  });
});
