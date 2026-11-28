import mongoose from "mongoose";

const OperationSchema = new mongoose.Schema({
  // Title of the task
  directive: {
    type: String,
    required: true,
    trim: true,
  },

  // Task description/details
  intel: {
    type: String,
    default: "NO_ADDITIONAL_DATA_FOUND",
  },

  // Task status (Matches the UPPERCASE OS theme)
  execution_status: {
    type: String,
    enum: ["INITIALIZED", "IN_PROGRESS", "TERMINATED", "FAILED"],
    default: "INITIALIZED",
  },

  // Priority level (Used for the "Star/Important" logic)
  threat_level: {
    type: String,
    enum: ["LOW_THREAT", "MEDIUM_THREAT", "HIGH_THREAT", "CRITICAL"],
    default: "LOW_THREAT",
  },

  // Link to user (Identity)
  agent_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Identity", // Ensure this matches your User model name
    required: true,
  },

  notes: { type: String, default: "", maxlength: 10000 },
  category: { type: String, default: "General", trim: true, maxlength: 80 },
  subtasks: [
    {
      _id: false,
      id: { type: String, required: true },
      title: { type: String, required: true, maxlength: 200 },
      completed: { type: Boolean, default: false },
    },
  ],
  recurrence: {
    type: String,
    enum: ["none", "daily", "weekly", "monthly"],
    default: "none",
  },
  recurrence_anchor: { type: Number, min: 1, max: 31 },
  sort_order: { type: Number, default: 0 },
  completion_count: { type: Number, default: 0, min: 0 },
  last_completed_at: { type: Date, default: null },
  deleted_at: { type: Date, default: null },
  revision: { type: Number, default: 0 },
  last_operation_id: { type: String },

  // Metadata tags (e.g., "Work", "Personal")
  sector_tags: [String],

  initialized_at: {
    type: Date,
    default: Date.now,
  },

  termination_date: {
    type: Date,
    default: null,
  },

  reminder_time: {
    type: String,
    default: null,
  },
});

export const Operation = mongoose.model("Operation", OperationSchema);
