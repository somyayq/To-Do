import { createHash, randomBytes } from "node:crypto";
import { json } from "express";
import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  account: { type: mongoose.Schema.Types.ObjectId, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
const Session = mongoose.model("PreferenceSession", sessionSchema);
const digest = (token) => createHash("sha256").update(token).digest("hex");

export async function issuePreferenceSession(account) {
  const token = randomBytes(32).toString("base64url");
  await Session.create({
    tokenHash: digest(token),
    account,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });
  return token;
}

const views = ["My Day", "All Tasks", "Important"];
const goals = ["General", "Study", "Work", "Personal"];
const pins = ["today", "upcoming", "focus"];
const seasons = ["auto", "winter", "spring", "summer", "autumn"];
const durations = [5, 15, 25, 50];
const text = (value, limit) => typeof value === "string" && value.length <= limit;
const range = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const validTemplate = (item) =>
  item &&
  text(item.id, 50) && item.id.length > 0 &&
  text(item.name, 60) && item.name.trim().length > 0 &&
  text(item.title, 500) && item.title.trim().length > 0 &&
  text(item.category, 60) && text(item.notes, 4000) &&
  Array.isArray(item.steps) && item.steps.length <= 20 &&
  item.steps.every((step) => text(step, 200) && step.trim().length > 0);

const validators = {
  displayName: (value) => text(value, 32),
  goal: (value) => goals.includes(value),
  homeView: (value) => views.includes(value),
  pinnedSections: (value) =>
    Array.isArray(value) && value.length <= pins.length &&
    new Set(value).size === value.length && value.every((pin) => pins.includes(pin)),
  showQuote: (value) => typeof value === "boolean",
  focusMinutes: (value) => durations.includes(value),
  animations: (value) => typeof value === "boolean",
  weatherIntensity: (value) => range(value, 0, 1.5),
  glassOpacity: (value) => range(value, 0.1, 0.85),
  glassBlur: (value) => range(value, 0, 20),
  weather: (value) => seasons.includes(value),
  templates: (value) =>
    Array.isArray(value) && value.length <= 12 && value.every(validTemplate) &&
    new Set(value.map(({ id }) => id)).size === value.length,
  guideSeen: (value) => value === true,
};

export function validatePreferencePatch(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const entries = Object.entries(body);
  if (!entries.length || entries.some(([key, value]) =>
    !Object.hasOwn(validators, key) || !validators[key](value),
  )) return null;
  return Object.fromEntries(entries.map(([key, value]) => [
    `preferences.${key}`,
    key === "templates"
      ? value.map(({ id, name, title, category, notes, steps }) => ({
          id, name, title, category, notes, steps,
        }))
      : value,
  ]));
}

export function registerPreferenceRoutes(app, User, Sessions = Session) {
  app.use("/api/preferences", async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store");
      const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get("Authorization") || "");
      const session = match && await Sessions.findOne({
        tokenHash: digest(match[1]),
        expiresAt: { $gt: new Date() },
      });
      if (!session) return res.status(401).json({ message: "Sign in again to sync preferences." });
      req.preferenceSession = session;
      next();
    } catch {
      res.status(500).json({ message: "Preference sync is unavailable." });
    }
  });
  app.get("/api/preferences", async (req, res) => {
    const user = await User.findById(req.preferenceSession.account, "preferences").lean();
    if (!user) return res.sendStatus(401);
    res.json(user.preferences ?? {});
  });
  app.patch("/api/preferences", json({ limit: "512kb" }), async (req, res) => {
    const patch = validatePreferencePatch(req.body);
    if (!patch) return res.status(400).json({ message: "Invalid preferences." });
    const user = await User.findByIdAndUpdate(
      req.preferenceSession.account,
      { $set: patch },
      { returnDocument: "after", projection: "preferences" },
    ).lean();
    if (!user) return res.sendStatus(401);
    res.json(user.preferences ?? {});
  });
  app.delete("/api/preferences/session", async (req, res) => {
    await req.preferenceSession.deleteOne();
    res.sendStatus(204);
  });
}
