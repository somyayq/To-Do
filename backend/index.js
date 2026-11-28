import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, ".env") }); // fixed: .env not ./env

import express from "express";
import axios from "axios";
import { PORT, MONGO_URI } from "./config.js";
import mongoose from "mongoose";
import cors from "cors";
import bcrypt from "bcryptjs";
import { User } from "./models/users.js";
import { Operation } from "./models/operations.js";
import { createTaskSyncHandler } from "./taskSync.js";
import { issuePreferenceSession, registerPreferenceRoutes } from "./accountPreferences.js";

const app = express();
app.use(cors());
registerPreferenceRoutes(app, User);
app.use(express.json());

// To keep the delopment alive and always runnnig!!
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ONLINE",
    message: "SYSTEM_OPERATIONAL",
    api_version: 2,
    features: ["task-sync", "subtasks", "recurrence", "soft-delete", "preference-sync"],
    uptime: process.uptime(),
  });
});

// SIGNUP
app.post("/api/signup", async (req, res) => {
  try {
    const { identity_handle, email, access_key_hash } = req.body;

    if (!identity_handle || !email || !access_key_hash) {
      return res.status(400).send({ message: "INSUFFICIENT_DATA" });
    }

    const existingUser = await User.findOne({ identity_handle });
    if (existingUser) {
      return res
        .status(400)
        .send({ message: "ERROR: HANDLE_ALREADY_RESERVED" });
    }

    const salt = await bcrypt.genSalt(10);
    const secureHash = await bcrypt.hash(access_key_hash, salt);

    const identity = await User.create({
      identity_handle,
      email,
      access_key_hash: secureHash,
    });

    return res.status(201).send({
      status: "IDENTITY_INITIALIZED",
      message: `NODE ACCESS GRANTED FOR ${identity.node_id}`,
      payload: { _id: identity._id, node_id: identity.node_id },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .send({ message: "IDENTITY_HANDLE or EMAIL already exists." });
    }
    res.status(500).send({ message: err.message });
  }
});

// LOGIN
app.post("/api/login", async (req, res) => {
  try {
    const { identity_handle, access_key_hash } = req.body;

    if (!identity_handle || !access_key_hash) {
      return res.status(400).send({ message: "Send all fields" });
    }

    const user = await User.findOne({ identity_handle });
    if (!user) {
      return res.status(404).send({ message: "IDENTITY_NOT_FOUND" });
    }

    const isMatch = await bcrypt.compare(access_key_hash, user.access_key_hash);
    if (!isMatch) {
      return res.status(401).send({ message: "INVALID_ACCESS_KEY" });
    }

    // Update last uplink
    user.last_uplink = Date.now();
    await user.save();

    return res.set("Cache-Control", "no-store").status(200).send({
      message: "LOGIN_SUCCESS",
      user: { _id: user._id, identity_handle: user.identity_handle, node_id: user.node_id },
      preferenceToken: await issuePreferenceSession(user._id),
    });
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
});

// GET OPERATIONS
app.get("/api/operations/:agent_id", async (req, res) => {
  // fixed: moved agent_id to params
  try {
    const operations = await Operation.find({
      agent_id: req.params.agent_id,
      ...(req.query.includeDeleted === "true" ? {} : { deleted_at: null }),
    }).sort({ initialized_at: -1 }); // fixed: toSorted -> .sort()
    res.status(200).json(operations);
  } catch (err) {
    res.status(500).json({ message: "FETCH_ERROR" });
  }
});

// Idempotent complete task writes support durable offline queues and undo.
app.put("/api/operations/:id", createTaskSyncHandler({ Operation, isValidObjectId: mongoose.isValidObjectId }));

// ADD OPERATION
app.post("/api/operations", async (req, res) => {
  try {
    const {
      directive,
      intel,
      threat_level,
      agent_id,
      termination_date,
      reminder_time,
    } = req.body;

    if (!directive || !agent_id) {
      return res.status(400).send({
        message: "VALIDATION_ERROR: directive and agent_id are required.",
      });
    }

    const operation = await Operation.create({
      directive,
      intel,
      threat_level,
      agent_id,
      termination_date,
      reminder_time,
    });

    return res.status(201).send({
      status: "OPERATION_DEPLOYED",
      message: `OPERATION ${operation._id} DEPLOYED`,
      payload: operation,
    });
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
});

// //TOGGLE OPERATION
// app.patch("/api/operations/:id/toggle", async (req, res) => {
//   try {
//     const task = await Operation.findById(req.params.id);
//     task.execution_status =
//       task.execution_status === "TERMINATED" ? "ACTIVE" : "TERMINATED"; // fixed typo: exectuion_status
//     await task.save();
//     res.status(200).json(task); // fixed: was missing response
//   } catch (err) {
//     res.status(500).json({ message: "TOGGLE_ERROR" });
//   }
// });


app.patch("/api/operations/:id", async (req, res) => {
  try {
    const { directive, termination_date, reminder_time, threat_level } = req.body;
    if (typeof directive !== "string" || !directive.trim() || directive.trim().length > 500) {
      return res.status(400).json({ message: "Task title must contain 1 to 500 characters." });
    }
    if (termination_date != null && Number.isNaN(Date.parse(termination_date))) {
      return res.status(400).json({ message: "Choose a valid due date." });
    }
    if (reminder_time != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder_time)) {
      return res.status(400).json({ message: "Choose a valid reminder time." });
    }
    const task = await Operation.findByIdAndUpdate(req.params.id, {
      directive: directive.trim(), termination_date: termination_date ?? null,
      reminder_time: reminder_time ?? null, threat_level,
    }, { returnDocument: "after", runValidators: true });
    if (!task) return res.status(404).json({ message: "Task not found. Refresh your workspace." });
    res.status(200).json(task);
  } catch (err) {
    res.status(err.name === "ValidationError" || err.name === "CastError" ? 400 : 500)
      .json({ message: "Could not save task. Check the details and try again." });
  }
});

// Example toggle route in index.js
app.patch("/api/operations/:id/toggle", async (req, res) => {
  try {
    const task = await Operation.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found. Refresh your workspace." });
    task.execution_status = task.execution_status === "TERMINATED" ? "INITIALIZED" : "TERMINATED";
    await task.save();
    res.json(task);
  } catch {
    res.status(500).json({ message: "Could not change task status. Please try again." });
  }
});

// PATCH: Toggle importance
app.patch("/api/operations/:id/star", async (req, res) => {
  try {
    const task = await Operation.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found. Refresh your workspace." });
    task.threat_level =
      task.threat_level === "CRITICAL" ? "LOW_THREAT" : "CRITICAL";
    await task.save();
    res.status(200).json(task);
  } catch (err) {
    res.status(500).json({ message: "STAR_TOGGLE_ERROR" });
  }
});

// DELETE OPERATION
app.delete("/api/operations/:id", async (req, res) => {
  try {
    await Operation.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: "OPERATION_DELETED" });
  } catch (err) {
    res.status(500).json({ message: "DELETION_ERROR" }); // fixed typo
  }
});

app.get("/api/quote", async (req, res) => {
  try {
    const response = await axios.get("https://api.api-ninjas.com/v1/quotes", {
      headers: { "X-Api-Key": "TLxK9546BEnhLZJaYiocRE9e0nSt0QPEIVLRkhwQ" },
    });
    res.json(response.data);
  } catch (err) {
    res.status(500).json({ message: "QUOTE_FETCH_FAILED" });
  }
});

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("Connected to the database");
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.log(err);
  });
