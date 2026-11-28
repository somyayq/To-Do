export function taskPayload(body) {
  if (
    typeof body.directive !== "string" ||
    !body.directive.trim() ||
    body.directive.trim().length > 500
  )
    throw new Error("Task title must contain 1 to 500 characters.");
  if (
    body.notes != null &&
    (typeof body.notes !== "string" || body.notes.length > 10000)
  )
    throw new Error("Notes must be under 10,000 characters.");
  if (
    body.category != null &&
    (typeof body.category !== "string" || body.category.length > 80)
  )
    throw new Error("Category must be under 80 characters.");
  if (
    body.reminder_time != null &&
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.reminder_time)
  )
    throw new Error("Choose a valid reminder time.");
  const recurrence = body.recurrence || "none";
  if (!["none", "daily", "weekly", "monthly"].includes(recurrence))
    throw new Error("Choose a valid recurrence.");
  if ((recurrence !== "none" || body.reminder_time) && !body.termination_date)
    throw new Error("Recurring tasks and reminders need a due date.");
  if (
    body.subtasks &&
    (!Array.isArray(body.subtasks) ||
      body.subtasks.length > 100 ||
      body.subtasks.some(
        (s) =>
          !s ||
          typeof s.id !== "string" ||
          s.id.length > 80 ||
          typeof s.title !== "string" ||
          !s.title.trim() ||
          s.title.length > 200,
      ))
  )
    throw new Error("Use up to 100 subtasks, each under 200 characters.");
  if (
    body.subtasks &&
    new Set(body.subtasks.map((s) => s.id)).size !== body.subtasks.length
  )
    throw new Error("Subtask IDs must be unique.");
  if (body.sort_order != null && !Number.isFinite(body.sort_order))
    throw new Error("Invalid task order.");
  const result = {
    directive: body.directive.trim(),
    notes: body.notes || "",
    category: body.category?.trim() || "General",
    subtasks: (body.subtasks || []).map((s) => ({
      id: s.id,
      title: s.title.trim(),
      completed: Boolean(s.completed),
    })),
    threat_level: body.threat_level || "LOW_THREAT",
    execution_status: body.execution_status || "INITIALIZED",
    recurrence,
    recurrence_anchor: body.recurrence_anchor,
    sort_order: body.sort_order ?? 0,
    reminder_time: body.reminder_time || null,
    completion_count: body.completion_count || 0,
  };
  for (const field of [
    "termination_date",
    "initialized_at",
    "last_completed_at",
    "deleted_at",
  ]) {
    if (body[field] != null && Number.isNaN(Date.parse(body[field])))
      throw new Error(`Invalid ${field.replaceAll("_", " ")}.`);
    if (field !== "initialized_at" || body[field])
      result[field] = body[field] || null;
  }
  return result;
}
