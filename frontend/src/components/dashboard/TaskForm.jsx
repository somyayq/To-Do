import { useId, useImperativeHandle, useState } from "react";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { dateKey, toDateValue } from "../../lib/tasks";
import GlassSelect from "../ui/GlassSelect";

export default function TaskForm({
  initial,
  onSave,
  onCancel,
  defaultToday,
  inputRef,
  templatesRef,
  categories = [],
  suggestedCategory = "General",
  guideStep,
  onOpenDetails,
}) {
  const id = useId();
  const [title, setTitle] = useState(initial?.directive || "");
  const [dueDraft, setDue] = useState(initial ? toDateValue(initial.termination_date) : null);
  const due = dueDraft ?? (defaultToday ? dateKey(new Date()) : "");
  const [time, setTime] = useState(initial?.reminder_time || "");
  const [priority, setPriority] = useState(
    initial?.threat_level || "LOW_THREAT",
  );
  const [notes, setNotes] = useState(initial?.notes || "");
  const [categoryDraft, setCategory] = useState(initial?.category ?? null);
  const category = categoryDraft ?? suggestedCategory;
  const [recurrence, setRecurrence] = useState(initial?.recurrence || "none");
  const [subtasks, setSubtasks] = useState(initial?.subtasks || []);
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  useImperativeHandle(templatesRef, () => ({
    applyTemplate(template) {
      setTitle(template.title);
      setNotes(template.notes);
      setCategory(template.category);
      setSubtasks(template.steps.map((title) => ({
        id: crypto.randomUUID(), title, completed: false,
      })));
      setSubtaskTitle("");
      setSaveError("");
    },
  }), []);
  async function submit(event) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    if (subtasks.some((item) => !item.title.trim())) {
      setSaveError("Give every subtask a title or remove the empty step.");
      return;
    }
    if ((recurrence !== "none" || time) && !due) {
      setSaveError("Choose a due date for repeats or reminders.");
      return;
    }
    setSaving(true);
    setSaveError("");
    const saved = await onSave({
      directive: title.trim(),
      termination_date: due ? new Date(`${due}T12:00:00`).toISOString() : null,
      reminder_time: time || null,
      threat_level: priority,
      notes,
      category: category.trim() || "General",
      recurrence,
      recurrence_anchor:
        recurrence === "monthly"
          ? initial?.recurrence === recurrence &&
            toDateValue(initial.termination_date) === due
            ? initial.recurrence_anchor
            : new Date(`${due}T12:00:00`).getDate()
          : undefined,
      subtasks,
    });
    if (saved && !initial) {
      setTitle("");
      setTime("");
      setPriority("LOW_THREAT");
      setDue(null);
      setNotes("");
      setSubtasks([]);
      setRecurrence("none");
      inputRef?.current?.focus();
    }
    if (!saved)
      setSaveError(
        "Your task could not be saved on this device. Your draft is still here.",
      );
    setSaving(false);
  }
  function addSubtask() {
    if (!subtaskTitle.trim() || subtasks.length >= 100) return;
    setSubtasks((items) => [
      ...items,
      { id: crypto.randomUUID(), title: subtaskTitle.trim(), completed: false },
    ]);
    setSubtaskTitle("");
  }
  return (
    <form
      className={`task-form ${initial ? "edit-form" : "composer"}`}
      onSubmit={submit}
    >
      <label className="section-label" htmlFor={`${id}-title`}>
        {initial ? "TASK DETAILS" : "ADD A NEW TASK"}
      </label>
      <div
        className="composer-title"
        data-guide-target={guideStep === "task" && !title.trim() ? "" : undefined}
      >
        <Plus size={20} />
        <input
          ref={inputRef}
          id={`${id}-title`}
          aria-label="Task title"
          aria-describedby={guideStep === "task" ? "workspace-guide-instruction" : undefined}
          placeholder="What would you like to get done?"
          required
          maxLength={500}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={saving}
        />
      </div>
      <details
        className="task-details"
        open={initial ? true : undefined}
        onToggle={(event) => {
          if (event.currentTarget.open) onOpenDetails?.();
        }}
      >
        <summary
          data-guide-target={guideStep === "details" ? "" : undefined}
          aria-describedby={guideStep === "details" ? "workspace-guide-instruction" : undefined}
        >
          Schedule &amp; task details
        </summary>
        <div className="details-fields">
          <div className="composer-options">
            <label>
              Due date
              <input
                aria-label="Due date"
                type="date"
                value={due}
                required={recurrence !== "none" || Boolean(time)}
                onChange={(e) => setDue(e.target.value)}
                disabled={saving}
              />
            </label>
            <label>
              Reminder time
              <input
                aria-label="Reminder time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                disabled={saving}
              />
            </label>
            <label>
              Priority
              <GlassSelect
                aria-label="Task priority"
                value={priority}
                onValueChange={setPriority}
                disabled={saving}
                options={[
                  { value: "LOW_THREAT", label: "Normal" },
                  { value: "MEDIUM_THREAT", label: "Medium" },
                  { value: "HIGH_THREAT", label: "High" },
                  { value: "CRITICAL", label: "Important" },
                ]}
              />
            </label>
          </div>

          <label>
            Notes
            <textarea
              aria-label="Task notes"
              rows={3}
              maxLength={10000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={saving}
              placeholder="Useful details, links, or the next step…"
            />
          </label>
          <div className="details-grid">
            <label>
              Category
              <input
                aria-label="Task category"
                list={`${id}-categories`}
                maxLength={80}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={saving}
              />
              <datalist id={`${id}-categories`}>
                {[
                  ...new Set(["General", "Work", "Personal", ...categories]),
                ].map((label) => (
                  <option key={label} value={label} />
                ))}
              </datalist>
            </label>
            <label>
              Repeat
              <GlassSelect
                aria-label="Repeat task"
                value={recurrence}
                onValueChange={setRecurrence}
                disabled={saving}
                options={[
                  { value: "none", label: "Does not repeat" },
                  { value: "daily", label: "Daily" },
                  { value: "weekly", label: "Weekly" },
                  { value: "monthly", label: "Monthly" },
                ]}
              />
            </label>
          </div>
          <div className="subtask-editor">
            <span>Subtasks</span>
            {subtasks.map((item) => (
              <div key={item.id}>
                <input
                  aria-label={`Complete subtask: ${item.title}`}
                  type="checkbox"
                  checked={item.completed}
                  onChange={() =>
                    setSubtasks((items) =>
                      items.map((s) =>
                        s.id === item.id
                          ? { ...s, completed: !s.completed }
                          : s,
                      ),
                    )
                  }
                />
                <input
                  aria-label="Subtask title"
                  maxLength={200}
                  required
                  value={item.title}
                  onChange={(e) =>
                    setSubtasks((items) =>
                      items.map((s) =>
                        s.id === item.id ? { ...s, title: e.target.value } : s,
                      ),
                    )
                  }
                />
                <button
                  className="icon-button danger"
                  type="button"
                  aria-label={`Remove subtask: ${item.title}`}
                  onClick={() =>
                    setSubtasks((items) =>
                      items.filter((s) => s.id !== item.id),
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <div>
              <input
                aria-label="New subtask"
                maxLength={200}
                placeholder="Break it into a smaller step"
                value={subtaskTitle}
                onChange={(e) => setSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
              />
              <button
                className="secondary-button"
                type="button"
                disabled={!subtaskTitle.trim() || subtasks.length >= 100}
                onClick={addSubtask}
              >
                Add subtask
              </button>
            </div>
          </div>
          {initial?.completion_count > 0 && (
            <p className="field-hint">
              Completed {initial.completion_count} times
              {initial.last_completed_at
                ? ` · Last completed ${new Date(initial.last_completed_at).toLocaleDateString()}`
                : ""}
              .
            </p>
          )}
        </div>
      </details>
      <div className="form-actions task-save-actions">
        {onCancel && (
          <button
            className="secondary-button"
            type="button"
            disabled={saving}
            onClick={onCancel}
          >
            Cancel
          </button>
        )}
        <button
          className="primary-button"
          data-guide-target={guideStep === "task" && title.trim() ? "" : undefined}
          disabled={saving || !title.trim()}
          type="submit"
        >
          {saving ? (
            <Loader2 size={16} className="spin" />
          ) : initial ? (
            <Check size={16} />
          ) : (
            <Plus size={16} />
          )}
          {saving ? "Saving…" : initial ? "Save changes" : "Add task"}
        </button>
      </div>
      {saveError && (
        <p className="field-error" role="alert">
          {saveError}
        </p>
      )}
      {time && (
        <p className="field-hint">
          You will receive an in-app reminder while Task OS is open. Enable
          desktop notifications in Appearance and reminders.
        </p>
      )}
    </form>
  );
}
