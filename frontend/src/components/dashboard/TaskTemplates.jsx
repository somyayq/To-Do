import { useId, useState } from "react";
import GlassSelect from "../ui/GlassSelect";
import Modal from "../ui/Modal";

const presets = [
  { id: "study", name: "Review notes", title: "Review class notes", category: "Study", notes: "", steps: ["Read the notes", "List questions", "Summarize the main ideas"] },
  { id: "work", name: "Weekly planning", title: "Plan the work week", category: "Work", notes: "", steps: ["Review deadlines", "Choose three priorities", "Block time for focused work"] },
  { id: "personal", name: "Errands", title: "Run weekly errands", category: "Personal", notes: "", steps: ["Make a shopping list", "Plan the route"] },
];
const blank = { id: "new", name: "", title: "", category: "General", notes: "", steps: [] };
const asDraft = (item) => ({ ...item, steps: item.steps.join("\n") });

export default function TaskTemplates({ goal, templates, onSave, onApply, onClose }) {
  const id = useId();
  const [draft, setDraft] = useState(() =>
    asDraft(presets.find(({ category }) => category === goal) ?? presets[0]),
  );
  const [message, setMessage] = useState("");
  const editingSaved = templates.some((item) => item.id === draft.id);
  const options = [...presets, ...templates, blank];

  function change(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
    setMessage("");
  }

  function prepare() {
    const title = draft.title.trim();
    const steps = draft.steps.split("\n").map((line) => line.trim()).filter(Boolean);
    if (!title) {
      setMessage("Enter a task title.");
      return null;
    }
    if (steps.length > 20 || steps.some((step) => step.length > 200)) {
      setMessage("Use up to 20 subtasks with at most 200 characters each.");
      return null;
    }
    return {
      ...draft, title, steps, name: draft.name.trim(),
      category: draft.category.trim() || "General",
    };
  }

  function saveTemplate() {
    const item = prepare();
    if (!item) return;
    if (!item.name) {
      setMessage("Give your template a name.");
      return;
    }
    if (!editingSaved && templates.length >= 12) {
      setMessage("Delete a saved template to make room for another one.");
      return;
    }
    item.id = editingSaved ? item.id : crypto.randomUUID();
    onSave(editingSaved
      ? templates.map((template) => template.id === item.id ? item : template)
      : [...templates, item]);
    setDraft(asDraft(item));
    setMessage("Template saved.");
  }

  return (
    <Modal title="Task templates" onClose={onClose}>
      <form className="profile-form" onSubmit={(event) => {
        event.preventDefault();
        const item = prepare();
        if (item) onApply(item);
      }}>
        <div className="profile-field">
          <span>Choose a template</span>
          <GlassSelect
            aria-label="Choose a template"
            value={draft.id}
            options={options.map((item) => ({
              value: item.id,
              label: item.id === "new"
                ? "Start from scratch"
                : presets.includes(item) ? item.name : `Saved: ${item.name}`,
            }))}
            onValueChange={(value) => {
              setDraft(asDraft(options.find((item) => item.id === value)));
              setMessage("");
            }}
          />
        </div>
        {[
          ["name", "Template name", 60],
          ["title", "Task title", 500],
          ["category", "Category", 60],
        ].map(([field, label, limit]) => (
          <div className="profile-field" key={field}>
            <label htmlFor={`${id}-${field}`}>{label}</label>
            <input id={`${id}-${field}`} maxLength={limit} value={draft[field]} onChange={(event) => change(field, event.target.value)} />
          </div>
        ))}
        <div className="profile-field">
          <label htmlFor={`${id}-notes`}>Notes</label>
          <textarea id={`${id}-notes`} rows={2} maxLength={4000} value={draft.notes} onChange={(event) => change("notes", event.target.value)} />
        </div>
        <div className="profile-field">
          <label htmlFor={`${id}-steps`}>Subtasks, one per line</label>
          <textarea id={`${id}-steps`} rows={3} maxLength={4020} value={draft.steps} onChange={(event) => change("steps", event.target.value)} />
        </div>
        <p className="muted">Using a template fills the task form. You can review it before adding the task.</p>
        <div className="profile-actions">
          <button type="button" className="secondary-button" onClick={saveTemplate}>
            {editingSaved ? "Save changes" : "Save as template"}
          </button>
          {editingSaved && (
            <button type="button" className="text-button" onClick={() => {
              onSave(templates.filter((item) => item.id !== draft.id));
              setDraft(asDraft(blank));
              setMessage("Template deleted.");
            }}>
              Delete template
            </button>
          )}
          <button type="submit" className="primary-button">Use template</button>
        </div>
        {message && <p role="status">{message}</p>}
      </form>
    </Modal>
  );
}
