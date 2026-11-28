import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import express from "express";
import { registerPreferenceRoutes, validatePreferencePatch } from "./accountPreferences.js";

test("preference patches accept bounded settings and reject unsafe keys and invalid values", () => {
  assert.deepEqual(validatePreferencePatch({ showQuote: false, focusMinutes: 15 }), {
    "preferences.showQuote": false,
    "preferences.focusMinutes": 15,
  });
  assert.equal(validatePreferencePatch({ focusMinutes: 0 }), null);
  assert.equal(validatePreferencePatch({ pinnedSections: ["focus", "focus"] }), null);
  assert.equal(validatePreferencePatch({ "preferences.goal": "Study" }), null);
  assert.equal(validatePreferencePatch({ templates: [{ id: "one", steps: ["x"] }] }), null);
});

test("preference requests are bound to the session account and revoked sessions lose access", async () => {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const users = new Map([["one", { homeView: "My Day" }], ["two", { homeView: "Important" }]]);
  let revoked = false;
  const User = {
    findById: (id) => ({ lean: async () => ({ preferences: users.get(id) }) }),
    findByIdAndUpdate: (id, { $set }) => ({
      async lean() {
        const preferences = users.get(id);
        for (const [key, value] of Object.entries($set)) preferences[key.split(".")[1]] = value;
        return { preferences };
      },
    }),
  };
  const Sessions = {
    findOne: async (filter) => !revoked && filter.tokenHash === tokenHash
      ? { account: "one", deleteOne: async () => { revoked = true; } }
      : null,
  };
  const app = express();
  registerPreferenceRoutes(app, User, Sessions);
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
  });
  const url = `http://127.0.0.1:${server.address().port}/api/preferences`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  try {
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { Authorization: `Bearer ${randomBytes(32).toString("base64url")}` } })).status, 401);
    const response = await fetch(url, {
      method: "PATCH", headers, body: JSON.stringify({ showQuote: false }),
    });
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { homeView: "My Day", showQuote: false });
    assert.deepEqual(users.get("two"), { homeView: "Important" });
    assert.equal((await fetch(`${url}/session`, { method: "DELETE", headers })).status, 204);
    assert.equal((await fetch(url, { headers })).status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
